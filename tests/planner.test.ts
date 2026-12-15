import assert from "node:assert/strict"
import test from "node:test"
import { localCatalog } from "../web/lib/catalog"
import { conflicts } from "../web/lib/match"
import { primary, published, type Skill } from "../web/lib/model"
import {
  fromMessage,
  rankPaths,
  toProfile,
  planLesson,
  skillHits,
  type Profile,
} from "../web/lib/planner"
import { checkDraft } from "../web/lib/pdf-validate"

test("同样的作品和条件，插画排版与交互原型给出不同的首选及指导", () => {
  const pick = (skill: Skill) =>
    rankPaths(localCatalog, {
      conditions: {
        field: "design",
        industry: "culture",
        focus: "xiangbo",
        weeks: 6,
        budget: 0,
        teamSize: 1,
      },
      skills: [skill],
    })[0]
  const a = pick("layout"),
    b = pick("prototype")
  assert.equal(a.item.id, "xiangbo-02")
  assert.equal(b.item.id, "xiangbo-01")
  assert.match(a.why, /版式/)
  assert.match(b.why, /原型/)
  assert.notEqual(a.tool, b.tool)
})
test("自然语言中不会的技能不能变成熟练项，不能推荐明确排除的方式", () => {
  assert.deepEqual(skillHits("不会写前端，熟悉 Excel，不想做问卷"), ["table"])
  const profile = fromMessage("经管，校园主题，会 Excel，只有四周，不能访谈，想做午餐菜单价格")
  assert.equal(profile.conditions.weeks, 4)
  const picks = rankPaths(localCatalog, profile)
  assert.equal(picks[0].item.id, "lunch-02")
  assert.ok(picks.every((p) => !p.item.resources.includes("people")))
  assert.deepEqual(rankPaths(localCatalog, fromMessage("软件工程，只剩两周，做校园选座")), [])
})
test("明确指定的方向不可行时要保留限制，可行时允许继续", () => {
  const c: Profile = {
    conditions: {
      weeks: 4,
      budget: 0,
      teamSize: 1,
      focus: "xiangbo",
      industry: "culture",
      field: "design",
    },
    skills: ["prototype"],
    pin: "xiangbo-01",
  }
  const list = rankPaths(localCatalog, c)
  assert.equal(list[0].item.id, "xiangbo-02")
  assert.ok(list.every((v) => !conflicts(localCatalog, v.item, c.conditions).length))
  assert.equal(
    rankPaths(localCatalog, { ...c, conditions: { ...c.conditions, weeks: 8 } })[0].item.id,
    "xiangbo-01",
  )
  const pause = structuredClone(localCatalog)
  pause.works.find((w) => w.id === "xiangbo")!.status = "paused"
  assert.ok(!rankPaths(pause, c).some((v) => v.item.id.startsWith("xiangbo-")))
})
test("三专业的真实用例保持对象、意图、条件和备选的一致性", () => {
  const cases = [
    ["计算机，校园自习室预约，我会编程测试，只有四周，别做推荐排序", "study-room-01"],
    ["设计专业，想用 Figma 改咖啡菜单，四周个人完成，零预算", "coffee-01"],
    ["经管电商，想用 Excel 比较退货运费，无法访谈", "returns-01"],
    ["计算机，Python，景区客流预测，四周只能模拟", "flow-01"],
    ["学设计，博物馆文物解谜，做交互原型，不用设备", "xiangbo-01"],
    ["零基础，设计专业，想画一张藏品折页，四周", "xiangbo-02"],
    ["计算机，网店购物车跨页，我会前端状态，六周", "mall-01"],
    ["经济管理专业，想研究旅游费用披露，渠道比较，没法访谈", "agency-01"],
  ] as const
  for (const [text, expected] of cases) {
    const p = fromMessage(text)
    assert.equal(rankPaths(localCatalog, p)[0]?.item.id, expected, text)
  }
})
test("全量路线的两个决定产生不同计划。每周可检查、进度受约束、不会写入原始对话", () => {
  const active = published(localCatalog)
  for (const d of active.directions) {
    const work = primary(active, d)
    const p = toProfile(
      {
        field: work.field,
        industry: work.industry,
        focus: work.id,
        weeks: d.weeks[1] + 1,
        budget: d.cost,
        teamSize: d.teamSize,
        interest: "未获准保存的原话",
        excluded: [],
      },
      d.id,
    )
    const plans = ([0, 1] as const).map((focus) =>
      planLesson(active, d.id, p, {
        focus,
        subject: d.studio!.examples[0],
        aim: "比较两种做法的差异",
      }),
    )
    const [a, b] = plans
    assert.notEqual(a.today, b.today)
    assert.notEqual(a.timeline[1].task, b.timeline[1].task)
    assert.notEqual(a.timeline[1].proof, b.timeline[1].proof)
    assert.notEqual(a.draft.scope, b.draft.scope)
    assert.notEqual(a.draft.method, b.draft.method)
    assert.equal(a.timeline[1].task, d.studio!.choices[0].followUp!.task)
    assert.ok(b.draft.method.includes(b.timeline[1].task))
    assert.ok(b.timeline.at(-2)?.task.includes(d.studio!.choices[1].question))
    assert.notEqual(a.draft.title, b.draft.title)
    for (const plan of plans) {
      assert.ok(plan.draft.title.includes(d.studio!.examples[0]))
      assert.equal(plan.timeline.length, d.weeks[1])
      assert.equal(plan.reserve, 1)
      assert.equal(new Set(plan.timeline.map((f) => f.task)).size, d.weeks[1])
      assert.ok(plan.timeline.every((s) => s.task.length > 8 && s.proof.length > 1))
      assert.doesNotMatch(JSON.stringify(plan), /未获准保存的原话/)
      assert.deepEqual(checkDraft(plan.draft), [], d.id)
    }
  }
})
test("不能用伪造参数绕过限制、失效来源和个人资料保护", () => {
  const profile = toProfile({ field: "design", weeks: 4, teamSize: 1, budget: 0 })
  const choices = { focus: 0 as const, subject: "青花瓷碗", aim: "" }
  assert.throws(() => planLesson(localCatalog, "xiangbo-01", profile, choices))
  for (const subject of ["", "姓名测试", "13612345678", "https://example.test", "帮我写论文"])
    assert.throws(() => planLesson(localCatalog, "xiangbo-02", profile, { ...choices, subject }))
  const c = structuredClone(localCatalog)
  c.works.find((w) => w.id === "xiangbo")!.status = "paused"
  assert.throws(() => planLesson(c, "xiangbo-02", profile, choices))
})

test("兴趣不擅自算成能力，兴趣和技能可以分别影响解释", () => {
  assert.deepEqual(skillHits("我想学插画、排版、Python，没学过前端。我不太会访谈"), [])
  assert.deepEqual(skillHits("会排版和手绘，喜欢博物馆，打算学三维。"), ["draw", "layout"])
  assert.deepEqual(skillHits("我只会用 Excel，想做问卷，还没学过访谈"), ["table"])
  const path = rankPaths(localCatalog, fromMessage("经管，比较退货运费，我会用 Excel，不做问卷"))[0]
  assert.match(path.why, /退货|运费/)
  assert.match(path.why, /表格/)
})
test("个人验证依据只进入自己的计划和讨论单，最长组合也可导出", () => {
  for (const d of localCatalog.directions) {
    const p = toProfile({ weeks: 104, budget: 1000000, teamSize: 50, excluded: [] }, d.id)
    for (const focus of [0, 1] as const) {
      const chosen = {
        subject: "展".repeat(18),
        aim: "查".repeat(42),
        criterion: "验".repeat(42),
        focus,
      }
      const { draft } = planLesson(localCatalog, d.id, p, chosen, "千问和 OpenAI")
      assert.ok(draft.method.includes(chosen.criterion))
      assert.deepEqual(checkDraft(draft), [], d.id)
      assert.throws(() =>
        planLesson(localCatalog, d.id, p, { ...chosen, criterion: "手机号13812345678" }),
      )
    }
  }
})

test("直接说出想研究的具体问题时，保留题意。没有同题作品时说明匹配的限制", () => {
  const other = rankPaths(localCatalog, fromMessage("我擅长手绘，想做宠物寄养护理，没预算"))[0]
  assert.equal(other.topic, undefined)
  assert.match(other.why, /核对场景/)
  for (const d of localCatalog.directions) {
    const p = toProfile({ weeks: 12, budget: 1000, teamSize: 5, excluded: [] }, d.id)
    for (const i of [0, 1] as const) {
      p.conditions.interest = d.studio!.choices[i].title
      const top = rankPaths(localCatalog, p)[0]
      assert.equal(top.item.id, d.id)
      assert.equal(top.focus, i, p.conditions.interest)
    }
  }
})

test("资源只有在明确能使用时才预选，不把方法、假设或借到的场地算成设备", () => {
  const available = (message: string) => {
    const { excluded } = fromMessage(message).conditions
    return ["people", "venue", "device", "company"].filter((r) => !excluded?.some((e) => e === r))
  }
  assert.deepEqual(available("能借到学校的教室"), ["venue"])
  assert.deepEqual(available("我们有 20 人愿意接受访谈"), ["people"])
  assert.deepEqual(available("团队三人，能借到投影仪，可以访谈8人"), ["people", "device"])
  assert.deepEqual(available("没设备，能实地走访，可以用企业数据"), ["venue", "company"])
  for (const text of [
    "不一定能做问卷",
    "可以做问卷设计",
    "我想做访谈，有样本代码",
    "可以做访谈提纲",
    "想知道能借到开发板吗？",
    "不确定是否有企业数据",
    "希望可以访谈同学",
    "有问卷设计能力，没有受访者",
    "我可以做问卷设计，没法招募",
    "如果能去现场就好了",
    "能借到同学的书",
  ]) {
    assert.deepEqual(available(text), [], text)
  }
  assert.deepEqual(skillHits("会计专业关注问卷，参加过社会调查"), [])
  assert.deepEqual(skillHits("我是会计专业，学过 Excel，也会做问卷"), ["table", "survey"])
})

test("试做范围、第二周复核和可选扩展可区分，个人判断依据会用于后续核验", () => {
  const profile = fromMessage("经管，四周，会 Excel，想研究网店退货运费")
  const decision = {
    focus: 0 as const,
    subject: "两家文具网店",
    aim: "退货也包邮吗？",
    criterion: "区分垫付和最终承担",
  }
  const plan = planLesson(localCatalog, "returns-01", profile, decision)
  assert.match(plan.draft.scope, /两家文具网店/)
  assert.doesNotMatch(plan.draft.scope, /六家店/)
  assert.match(plan.timeline[1].task, /垫付/)
  assert.ok(plan.timeline.at(-2)?.task.includes(decision.criterion))
  const previous = structuredClone(localCatalog)
  delete previous.directions.find((d) => d.id === "returns-01")!.studio!.choices[0].followUp
  assert.ok(planLesson(previous, "returns-01", profile, decision).timeline[1].task)
})
test("既要场馆又要参与者时，两项许可都要提醒", () => {
  const p = toProfile({ weeks: 12, budget: 1000, teamSize: 4, excluded: [] })
  const plan = planLesson(localCatalog, "exhibits-01", p, {
    subject: "翻页互动展",
    aim: "",
    focus: 0,
  })
  assert.match(plan.confirmation, /现场/)
  assert.match(plan.confirmation, /参与者/)
})
