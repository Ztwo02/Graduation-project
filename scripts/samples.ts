/** Same PDF generator as the browser. The example contains no real student data. */
import { mkdir, writeFile, readFile } from "node:fs/promises"
import { draftWithPlan, planFor } from "../web/lib/brief-plan"
import { soloConstraints } from "../web/lib/match"
import { localCatalog } from "../web/lib/catalog"
import { draftFor, emptyShelf } from "../web/lib/shelf"
import { newProject } from "../web/lib/projects"
import { fromMessage, rankPaths } from "../web/lib/planner"
import { blankSheet } from "../web/lib/rehearsals"
import { briefPdf, listPdf, practicePdf, projectPdf } from "../web/lib/pdf"
async function actions(font: Uint8Array) {
  const cases = [
    [
      "action-plan",
      "study-room-01",
      "我学计算机，会一点编程，想做校园自习室预约，只有四周，零预算。",
      "图书馆三楼",
      "前一场刚好结束时，下一场能不能选？",
      "比较重叠半小时和刚好接上的预约能否分别处理",
    ],
    [
      "fold-action",
      "xiangbo-02",
      "我学设计，喜欢博物馆和插画，会排版，想做一张文物折页。",
      "手绘瓷碗纹样",
      "我担心折起来会挡住图。",
      "每次只露出相邻两面，问题和需要观察的局部应同时出现",
    ],
    [
      "returns-action",
      "returns-01",
      "我学经管，会用 Excel，想比较网店的退货运费，没法访谈。",
      "两家文具网店",
      "下单包邮能否说明退货也包邮？",
      "承担方必须有明确的寄回条款，没有依据就记为未说明",
    ],
  ] as const
  await mkdir("output/templates", { recursive: true })
  for (const [name, id, interest, subject, aim, criterion] of cases) {
    const profile = fromMessage(interest)
    const top = rankPaths(localCatalog, profile)[0]
    if (top.item.id !== id || top.focus !== 0) throw Error("请复核首选方向 " + id)
    const project = newProject(top.item, profile, { subject, aim, criterion, focus: top.focus })
    const csv = blankSheet(project.choice)
    if (!csv) throw Error("缺少试做记录表 " + id)
    await writeFile(
      "output/pdf/" + name + ".pdf",
      await projectPdf(font, localCatalog, project, true),
    )
    await writeFile("output/templates/" + id + ".csv", csv.replace(/\r\n$/, "\n"))
  }
}
async function writeExamples() {
  const dir = "output/pdf"
  await mkdir(dir, { recursive: true })
  const font = await readFile("web/public/fonts/discussion.ttf")
  if (!process.argv.includes("--four-week-only")) await actions(font)
  if (process.argv.includes("--actions-only")) return
  const menu = localCatalog.directions.find((d) => d.id === "coffee-01")!
  const plan = planFor(localCatalog, menu, {
    ...soloConstraints(true),
    field: "design",
    industry: "retail",
  })
  const menuDraft = {
    ...draftWithPlan(menu, plan, false),
    difference: "保留产地插画，改做手机菜单。只比较规格与加价信息是否清楚，不评价品牌偏好。",
    aiUse: "使用本地条件筛选，未启用在线模型。主题配图不作为原作证据。",
  }
  await writeFile(
    dir + "/four-week-brief.pdf",
    await briefPdf(font, localCatalog, menu, menuDraft, false, true),
  )
  if (process.argv.includes("--four-week-only")) return
  const fold = localCatalog.directions.find((d) => d.id === "xiangbo-02")!
  await writeFile(
    dir + "/first-week.pdf",
    await practicePdf(font, localCatalog, fold.id, false, true),
  )
  const foldDraft = {
    ...draftFor(fold),
    title: "从碗沿到碗心的观察折页设计",
    difference:
      "改用一件有公开出处的陶碗，自绘碗沿和碗心细节。用展开顺序替代游戏提示，比较从整体到局部和反向阅读两种方案。",
    question: "先给一处局部线索再展示整碗，能否让读者在同一跨页找到需要对照的位置？",
    ask: fold.route!.mentor,
    aiUse: "AI 协助整理练习示例。尚未实际测试，正式提交时需按校方要求填写。",
  }
  await writeFile(
    dir + "/fold-brief.pdf",
    await briefPdf(font, localCatalog, fold, foldDraft, false, true),
  )
  if (process.argv.includes("--study-only")) return
  const shelf = emptyShelf()
  shelf.notes = {
    "view-campus":
      "我想保留地图上的活动分布，把问题缩小到新生今晚能否赶上报名。先画出时间筛选和活动详情两步。",
    "campus-map":
      "实地标识和地图的楼名可能不一致。每个地点同时保留正式名称和一个常用简称，看看能否减少搜错楼的情况。",
    contest:
      "报名表里的截止时间和必填条件可以拆成两次校验。先试一场活动，手工列出临界时间前后的预期结果。",
    union: "把“没有兴趣”和“不知道有活动”分开问。只有征得同意，才会做简短的访谈来补充技术测试。",
    "tour-3d":
      "平面地图能否讲清入口位置？先用两种方向提示做一个对照样例，等确认有必要时再考虑 3D。",
    lunch: "食堂排队也涉及时间选择。参考它的服务场景，记录用户决定出发之前最想确认的三条信息。",
  }
  shelf.saved = Object.keys(shelf.notes)
  const direction = localCatalog.directions.find((d) => d.id === "view-campus-01")!
  const draft = {
    ...draftFor(direction),
    title: "面向新生的校园活动地图与截止时间筛选",
    question: "新生只知道空闲时间和教学楼简称，如何找到步行可达、仍能报名的活动？",
    difference:
      "只研究报名前的筛选。增加楼名别称和临近截止的边界情况，比较普通列表和地图筛选的结果。",
    scope: "先做一个校区、三栋楼、二十条自编活动。只展示搜索、地图和活动详情，不接入真实报名系统。",
    deliverable: "可操作的网页原型、测试样例、结果对照表和设计说明。",
    method:
      "固定数据集和查询条件，逐条标出预期结果。分别运行纯列表和地图筛选两种方式，记录漏检、误检与操作步数。只报告样例表现。",
    schedule:
      "六周，个人完成。第一周画查询流程并建样例，第二到四周开发，第五周测试，最后一周整理。使用已有电脑和自绘底图。",
    risk: "若路线数据不可靠，先改为按教学楼分区筛选。没有真实用户测试时，不声称改善了新生体验。",
    ask: "自编活动能否作为开题阶段的验证数据？如果后续引入志愿者，需要哪些审批与告知材料？",
    aiUse: "本演示由 AI 协助整理选题和表述，未开展实际调研。实际提交请按本校要求如实说明。",
  }
  await writeFile(
    dir + "/mentor-brief.pdf",
    await briefPdf(font, localCatalog, direction, draft, false, true),
  )
  await writeFile(dir + "/inspiration-list.pdf", await listPdf(font, localCatalog, shelf, true))
}
writeExamples().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
