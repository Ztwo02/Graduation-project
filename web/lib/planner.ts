import { z } from "zod"
import terms from "../../content/interests.json"
import {
  constraintsSchema,
  primary,
  published,
  resourceLabels,
  skillLabels,
  skillSchema,
  type Catalog,
  type Direction,
  type Constraints,
  type Studio,
  type Skill,
  type Resource,
  type Field,
} from "./model"
import { extractLocal, refusal, sensitive } from "./coach"
import { conflicts, matchExplanation } from "./match"
import type { Draft } from "./shelf"
import { creditFor, type Assistance } from "./services"

const id = z.string().regex(/^[a-z0-9-]{2,60}$/)
export const profileSchema = z.strictObject({
  conditions: constraintsSchema.extend({
    weeks: z.int().min(1).max(104),
    budget: z.int().min(0).max(1000000),
    teamSize: z.int().min(1).max(50),
  }),
  skills: z
    .array(skillSchema)
    .max(12)
    .refine((s) => new Set(s).size === s.length),
  pin: id.optional(),
})
export type Profile = z.infer<typeof profileSchema>
export const plain = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(
      (t) =>
        !/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(t) &&
        !sensitive(t) &&
        !refusal(t),
    )
export const decisionSchema = z.strictObject({
  focus: z.union([z.literal(0), z.literal(1)]),
  subject: plain(18).refine((t) => t.length >= 2),
  aim: plain(42),
  criterion: plain(42).optional(),
})
export type Decision = z.infer<typeof decisionSchema>
export type GuidedDirection = Direction & { studio: Studio }
export function hasStudio(item: Direction): item is GuidedDirection {
  return !!item.studio && !!item.route
}
export const skills = Object.keys(skillLabels) as Skill[]
export const resources = Object.keys(resourceLabels) as Resource[]
const skillMap: Record<Skill, [RegExp, string]> = {
  web: [
    /前端|网页|vue|react|小程序|javascript|\bjs\b|html|css/i,
    "用熟悉的前端工具做一张静态页面，先用固定样例走通一步。",
  ],
  logic: [
    /后端|数据库|java(?!script)|sql|单元测试|编程|算法|逻辑|软件测试/i,
    "先写一条输入和预期结果，再把判断写成可以单独运行的函数。",
  ],
  data: [
    /python|pandas|数据(分析|清洗|处理)|统计分析|时间序列/i,
    "在表格或脚本中保留原始列，另开一列计算，选一行手算核对。",
  ],
  spatial: [
    /三维|3d|unity|增强现实|\bar\b/i,
    "先用方块、坐标和截图验证一个位置，暂时不做完整场景。",
  ],
  draw: [
    /插画|手绘|绘画|画画|图形|线描|分镜|图标|矢量|角色设计|画一/,
    "用纸笔或绘图软件先画黑白小稿，在副本上只改一个细节。",
  ],
  layout: [
    /折页|排版|版式|信息设计|平面设计|indesign/i,
    "先在纸上画阅读顺序，再用同一套图文排一个对照版。",
  ],
  craft: [
    /纸艺|打样|手工|纸模|结构设计|实物模型/,
    "先用废纸做等比例小样，为每个部件编号，保留折前与折后照片。",
  ],
  prototype: [
    /figma|原型|交互|界面|\bui\b|axure/i,
    "在原型工具中先做一个状态，复制一份，只改要验证的那个操作。",
  ],
  table: [
    /表格|excel|wps|数据透视表/i,
    "用 Excel 或同类表格，每个对象占一行，分别保留依据和判断，缺少的信息单列。",
  ],
  reading: [
    /文本分析|资料|内容分析|编码分析|文献|公开信息/,
    "做一张资料摘录表，把短摘录、出处与自己的分类分成三列。",
  ],
  survey: [
    /问卷|量表|调查|实验设计|情境实验|spss/i,
    "先写一道不暗示答案的问题，用虚构回答试填。正式招募前确认许可和同意。",
  ],
  interview: [
    /访谈|实地|现场|观察法|走查/,
    "先模拟一次流程，在每个停顿处写下看到的动作，把推测另列。",
  ],
}
function positive(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(
      /(?:不会|不想|不做|不考虑|不打算|无法|没法|不能|不懂|不要|别做|不擅长|没有|不方便|无需)[^,。!?、;\n]{0,15}?(?=但|只会|希望|喜欢|擅长|[,。!?、;\n]|$)/g,
      " ",
    )
}
export function skillHits(text: string) {
  // Interest is a search signal. Only preselect a skill when the student
  // describes an existing ability, never just a topic they want to learn.
  const clean = positive(text).split(/[,。;!\n]|但是?|不过|而且/)
  const abilities = clean.flatMap((phrase) => {
    const marker =
      /(?:(?<!社|协|机|班|开|展)会(?!不会|计|议|员|场|展)|擅长|熟悉|掌握|学过|做过|用过|能独立|技能(?:是|有)?|能用|学了|熟练)/.exec(
        phrase,
      )
    if (!marker) return []
    if (
      /想学|希望学|计划学|还没|不会|没有|不太|不熟|并不|没学|要学|不怎么|不怎么会/.test(
        phrase.slice(0, marker.index + 1),
      )
    )
      return []
    return [
      phrase
        .slice(marker.index + marker[0].length)
        .split(/想|喜欢|感兴趣|希望|打算|没学|不太|准备/)[0],
    ]
  })
  return skills.filter((key) => abilities.some((s) => skillMap[key][0].test(s)))
}
export function toProfile(c: Constraints = {}, pin?: string): Profile {
  return profileSchema.parse({
    conditions: {
      ...c,
      weeks: c.weeks ?? 6,
      budget: c.budget ?? 0,
      teamSize: c.teamSize ?? 1,
      excluded: c.excluded ?? resources,
    },
    skills: skillHits(c.interest ?? ""),
    pin,
  })
}
export function fromMessage(message: string, pin?: string) {
  const c = extractLocal(message)
  const access: Record<Resource, RegExp> = {
    people:
      /(?:可以?|能)(?:做)?(?:访谈|问卷|招募)(?!设计|大纲|提纲|方案|练习|模拟)|有受访者|能找到同学|(?:同学|人)愿意(?:参加|参与|测试|接受|受访|访谈|填写|试用|做问卷)/,
    venue:
      /能去现场|可以到场|有场地|可(?:以)?实地|能实地|能到场|能借到(?:学校的)?(?:教室|场馆|场地|实验室)/,
    company: /有企业数据|可(?:以)?用企业数据/,
    device:
      /有(?:专用)?设备|有硬件|有开发板|能借到(?:专用)?(?:设备|硬件|头显|相机|开发板|显卡|投影仪)/,
  }
  // Plans, hypotheses and questions do not establish resource access.
  const yes = positive(message)
    .replace(/[ \t]/g, "")
    .replace(/[^,。!;?\n]*\?/g, " ")
    .split(/[,。!;\n]|但是?|不过/)
    .filter(
      (part) =>
        !/不确定|不知道|未必|不一定|可能|也许|如果|假设|希望|打算|计划|想要|能否|是否|能不能|吗/.test(
          part,
        ),
    )
    .join(",")
  const excluded = resources.filter((r) => c.excluded?.includes(r) || !access[r].test(yes))
  return toProfile({ ...c, excluded, interest: message.trim().slice(0, 180) }, pin)
}

export type Picked = {
  item: GuidedDirection
  why: string
  gap: string
  tool: string
  focus: 0 | 1
  topic?: string
}

// Restrict before scoring. Common words in subject names should not drown out
// specific interests, and a model may only choose from the resulting pool.
function keywords(s: string) {
  const all = new Set<string>()
  for (const word of s.toLowerCase().match(/[a-z]{2,}|[\u4e00-\u9fff]{2,}/g) ?? []) {
    if (/^[a-z]/.test(word)) all.add(word)
    else
      for (let i = 0; i < word.length - 1; i++) {
        const token = word.slice(i, i + 2)
        if (
          !/^(专业|设计|校园|软件|计算|算机|想做|喜欢|研究|想用|旅游|电商|经管|开发|进行|分析|数据|项目|可以|学生|自己|问题|毕设|工作|系统|公开|资料|比较|一个|信息|多个|管理|时间|没有|应用|我的|技术|用过|明白|四周|需要|模拟|页面)$/.test(
            token,
          )
        )
          all.add(token)
      }
  }
  return all
}
function skillMatches(d: GuidedDirection, skill: Skill) {
  return d.studio.skill === skill || skillMap[skill][0].test(d.skills.join(" "))
}
const interestTerms = new Map(Object.entries(terms))
function firstFocus(studio: Studio, tokens: Set<string>, topic?: string): 0 | 1 {
  const scores = [0, 0]
  for (const token of tokens) {
    if (topic?.includes(token)) continue
    const match = studio.choices.map((x) =>
      x.title.includes(token)
        ? 4
        : x.question.includes(token)
          ? 2
          : (x.action + " " + (x.proof ?? "")).includes(token)
            ? 1
            : 0,
    )
    // Shared words say which direction fits, not which of its two questions.
    if (match[0] && match[1]) continue
    scores[0] += match[0]
    scores[1] += match[1]
  }
  return scores[1] > scores[0] ? 1 : 0
}
export function rankPaths(catalog: Catalog, params: Profile): Picked[] {
  const p = profileSchema.parse(params)
  const c = p.conditions
  const active = published(catalog)
  const text = positive(c.interest ?? "")
  const tokens = keywords(text)
  const compact = text.replace(/\s+/g, "")
  const blocked = Array.from(
    (c.interest ?? "").matchAll(
      /(?:不想|不考虑|不要|别做|排除|不做|避免)(?:做|用)?(问卷|实验|访谈|调查|实地|现场|编程|写代码|硬件|三维|插画|推荐排序)/g,
    ),
    (m) => m[1],
  )
  return active.directions
    .filter(hasStudio)
    .filter((d) => !conflicts(active, d, c).length)
    .map((d) => {
      const w = primary(active, d)
      const title = d.title + " " + w.title + " " + w.tags.join(" ")
      const body = [
        d.question,
        d.method,
        ...d.skills,
        d.studio.subject,
        ...d.studio.choices.map((q) => q.title),
      ].join(" ")
      const explicit = blocked.some((t) =>
        t === "编程" || t === "写代码"
          ? w.field === "software"
          : t === "硬件"
            ? d.resources.includes("device")
            : t === "现场" || t === "实地"
              ? d.resources.includes("venue")
              : (d.title + body).includes(t),
      )
      const matching = p.skills.filter((s) => skillMatches(d, s))
      const full = matching.includes(d.studio.skill)
      const overlap = Array.from(tokens).filter((token) =>
        (title + " " + body).toLowerCase().includes(token),
      )
      const topic = interestTerms
        .get(w.id)
        ?.filter((key) => compact.includes(key))
        .sort((a, b) => b.length - a.length)[0]
      const score =
        (topic ? 14 + Math.min(8, topic.length) : 0) +
        overlap.reduce(
          (n, t) =>
            n + (d.title.toLowerCase().includes(t) ? 9 : title.toLowerCase().includes(t) ? 5 : 2),
          0,
        ) +
        (full ? 17 : matching.length ? 10 : 0) +
        matching.length +
        (d.level === 1 ? 2 : 0) +
        (d.weeks[1] <= c.weeks ? 1 : 0)
      const rank = score + (p.pin === d.id ? 2000 : c.focus === w.id ? 1000 : 0)
      const style = skillLabels[d.studio.skill]
      const fit = matching.length
        ? "能用上你选的" + matching.map((s) => skillLabels[s]).join("、") + "。"
        : "可以从" + style + "开始。"
      const same = c.focus === w.id ? "沿用你选的《" + w.title + "》。" : ""
      const entry =
        same ||
        (topic
          ? "你提到「" + topic + "」。"
          : text.trim()
            ? "主要按技能和可用条件筛选，请先核对场景是否合适。"
            : "")
      const why = entry + fit + matchExplanation(d, c)
      const gap = matching.length
        ? "先确认你能独立处理" + d.skills.join("、") + "中的关键一步。"
        : (p.skills.length ? "需要补做一次" + style + "练习。" : "先试试" + style + "。") +
          "可先从" +
          d.skills[0] +
          "开始。"
      const focus = firstFocus(d.studio, tokens, topic)
      const tool = skillMap[full ? d.studio.skill : (matching[0] ?? d.studio.skill)][1]
      return { picked: { item: d, why, gap, tool, focus, topic }, explicit, rank }
    })
    .filter((x) => !x.explicit)
    .sort((a, b) => b.rank - a.rank)
    .map((x) => x.picked)
}

export interface Week {
  task: string
  proof: string
}
function schedule(
  d: GuidedDirection,
  firstWeek: Week,
  weeks: number,
  field: Field,
  verification: string,
  followUp?: Week,
): Week[] {
  const phase: Record<Field, [string, string][]> = {
    software: [
      ["从前两周挑一条最容易出错的输入，画出处理路径，逐步核对返回值。", "输入、期望与实际对照表"],
      ["只实现最短的成功路径，固定一组可重复使用的样例。", "能重复运行的第一版"],
      ["改变一个边界值，重跑原来通过的样例，查出受影响的分支。", "失败样例与复测结果"],
      ["把样例移入自动化检查，记录运行环境和重现步骤。", "一条可复现的测试命令"],
      ["改变输入顺序或重复输入，检查结果是否仍符合约定。", "次序对照表"],
      ["去掉临时调试数据，用全新环境跑一遍说明。", "环境清单与运行截图"],
      ["挑一个未覆盖的反例，修订约束并保留前后版本。", "反例与修订说明"],
      ["邀请导师核对测试边界，记录仍未验证的假设。", "测试覆盖说明"],
    ],
    design: [
      ["针对复查时最影响辨认的一处，固定尺寸和素材，只改这一个细节。", "同尺寸的两份小稿"],
      ["用最接近实际的展示尺寸检查一次，给出错的位置编号。", "标注过的预览图"],
      ["保留上一版，只调整最影响理解的一个位置并重新走查。", "修改前后对照图"],
      ["检查最小尺寸与极端情况，记录无法直接判断的细节。", "限制条件清单"],
      ["按准备展示的先后次序，模拟第一次接触作品的完整过程。", "步骤与中断点记录"],
      ["整理制作尺寸、色彩和文件版本，回查素材的许可与出处。", "制作与素材清单"],
      ["把仍有争议的选择放在同一画面上，写出取舍。", "方案取舍说明"],
      ["核对最终输出尺寸和操作顺序，保留一份可回退的版本。", "可复查的交付文件"],
    ],
    research: [
      [
        "从试填表里找出一处容易有两种解释的记录，写出判定规则，再试一条反例。",
        "一页判定规则与反例",
      ],
      [
        "核对许可和收录标准。按同一规则补充合适的材料，逐条记录时间与编号。",
        "不含身份信息的记录表",
      ],
      ["给缺失、模糊及不适用的记录分别做标记，不用零代替。", "缺项与排除原因清单"],
      ["遮住首次判断，再处理少量记录，列出前后不一致的地方。", "复核分歧表"],
      ["按组汇总，核对数量与分母。样本太少时保留个案描述。", "带分母的汇总图表"],
      ["挑一个不符合预期的例子，核对是记录问题还是规则太窄。", "反例与解释边界"],
      ["换一种缺项处理办法重新整理，标注结论会不会变化。", "两次处理的差异"],
      ["分开写观察到的情况与可能的解释，逐条核对证据。", "证据对应表"],
    ],
  }
  const extra = phase[field]
    .slice(0, Math.max(0, weeks - 4))
    .map(([task, proof]) => ({ task, proof }))
  return [
    firstWeek,
    followUp ?? {
      task: d.scope + "先用自己的对象走通一次。",
      proof:
        field === "software"
          ? "第一组输入与预期输出"
          : field === "design"
            ? "一份可对照的草图"
            : "写清收录条件的试填表",
    },
    ...extra,
    {
      task: verification,
      proof:
        field === "software"
          ? "逐例验证与错误清单"
          : field === "design"
            ? "有标记的对照与取舍"
            : "带来源的核对表和局限",
    },
    {
      task: "整理" + d.deliverable + "。附原作出处和自己的变化，把无法验证的部分单列。",
      proof: "成果初稿和导师问题",
    },
  ]
}

export function planLesson(
  catalog: Catalog,
  id: string,
  input: Profile,
  raw: Decision,
  aid: Assistance = false,
) {
  const profile = profileSchema.parse(input)
  const active = published(catalog)
  const choice = rankPaths(active, profile).find((r) => r.item.id === id)
  if (!choice) throw Error("来源或条件有变化。请重新确认选题。")
  const { item: d } = choice
  const { subject, aim, focus, criterion } = decisionSchema.parse(raw)
  const lens = d.studio.choices[focus]
  const { conditions: c } = profile
  const weeks = Math.min(c.weeks, d.weeks[1])
  const today = lens.action
  const shortLimits =
    weeks + " 周 · " + c.teamSize + " 人 · " + (c.budget ? "上限 " + c.budget + " 元" : "零预算")
  const reminders: Record<Resource, string> = {
    people: "先确认校内许可和参与者同意，没获准前只做自拟样例，不招募。",
    venue: "先确认现场开放和观察许可。",
    device: "先确认设备能借到并且兼容。",
    company: "先确认数据授权和可用范围，未获准前只用自拟数据。",
  }
  const confirmation =
    d.resources.map((r) => reminders[r]).join("") ||
    "用自拟样例或有权使用的公开材料，把出处记下来。"
  const proof = lens.proof ?? "针对" + subject + "的一条试做记录"
  const draft: Draft = {
    title: subject + " · " + lens.title,
    question: "以" + subject + "为例，" + lens.question,
    difference:
      "改用" + subject + "，重点验证" + lens.title + "。" + (aim ? "我在意「" + aim + "」" : ""),
    scope: lens.followUp
      ? "先以「" + subject + "」试做，留下" + proof + "。扩大范围前与导师确认。"
      : d.scope,
    deliverable: d.deliverable,
    method:
      (lens.followUp?.task ?? d.method + d.measure) +
      (criterion ? "我打算这样判断「" + criterion + "」" : ""),
    schedule: shortLimits + "。首周" + today,
    risk: d.risk + d.fallback,
    ask: d.route?.mentor ?? "这一范围适合本专业的开题要求吗？",
    aiUse: aid ? "使用" + creditFor(aid) + "辅助梳理选题与行动建议，具体方案由本人选择。" : "",
  }
  return {
    draft,
    today,
    confirmation,
    tool: choice.tool,
    shortLimits,
    reserve: c.weeks - weeks,
    timeline: schedule(
      d,
      { task: today, proof },
      weeks,
      primary(active, d).field,
      criterion
        ? "按自己的标准「" + criterion + "」逐条复核。分开列出不符合和缺少依据的情况。"
        : lens.followUp
          ? "回到「" + lens.question + "」逐条核对两次试做的记录，写明能回答和证据不足的部分。"
          : d.method + d.measure,
      lens.followUp,
    ),
    requires: d.resources.map((r) => resourceLabels[r]),
  }
}
