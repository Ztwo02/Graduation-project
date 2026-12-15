import type { Constraints, Field, Sector } from "../web/lib/model"

// Synthetic inputs only. An explicit expected profile doubles as the confirmation
// a pilot operator would give before ranking. It is never inferred from the model.
type Example = [string, Sector, Partial<Constraints>]
const group = (field: Field, examples: Example[]) =>
  examples.map(([text, industry, limits], i) => ({
    id: field + "-" + String(i + 1).padStart(2, "0"),
    text,
    expected: { field, industry, ...limits } as Constraints,
  }))

export const dialogues = [
  ...group("software", [
    ["学计算机，校园活动地图，六周，一个人", "campus", { weeks: 6, teamSize: 1 }],
    [
      "软工专业，校内社团报名，没预算，没有企业数据",
      "campus",
      { budget: 0, excluded: ["company"] },
    ],
    ["我是计科的，只有一周时间，想做校园小工具", "campus", { weeks: 1 }],
    ["我学计算机，对博物馆的藏品检索感兴趣，只有1.5个月", "culture", { weeks: 6 }],
    [
      "软件工程，想做文博，不用专用设备，也不找受访者",
      "culture",
      { excluded: ["device", "people"] },
    ],
    ["计算机，博物馆导览，十周，想做挑战难度的项目", "culture", { weeks: 10, level: 3 }],
    ["前端开发，想做电商商品检索，只有五周", "retail", { weeks: 5 }],
    ["软件工程，想做零售业务，我和同学两个人，三百元", "retail", { teamSize: 2, budget: 300 }],
    ["计算机，做电商网站，进阶难度，不能去现场", "retail", { level: 2, excluded: ["venue"] }],
    [
      "计科专业，想做校园服务，只有普通电脑，不方便做访谈",
      "campus",
      { excluded: ["device", "people"] },
    ],
  ]),
  ...group("design", [
    ["视觉传达，文博解谜交互，八周，预算为零", "culture", { weeks: 8, budget: 0 }],
    ["学设计，不会编程，喜欢博物馆", "culture", { level: 1 }],
    ["我学设计，想为文旅项目画角色，只有一个半月", "culture", { weeks: 6 }],
    ["我是设计专业，想做零售包装，预算四十元，独立完成", "retail", { budget: 40, teamSize: 1 }],
    ["产品设计，商店礼盒，只有四周，零预算", "retail", { weeks: 4, budget: 0 }],
    ["数媒专业，想做农产品包装，有两个月", "retail", { weeks: 8 }],
    ["交互设计，想做校园地图，不能到现场", "campus", { excluded: ["venue"] }],
    ["设计系，想做校园导视，没设备，五周", "campus", { excluded: ["device"], weeks: 5 }],
    [
      "视传专业，帮新生找教学楼，没有现场调研条件，没有硬件",
      "campus",
      { excluded: ["venue", "device"] },
    ],
    ["艺术设计，想做博物馆小游戏，给我入门方向", "culture", { level: 1 }],
  ]),
  ...group("research", [
    ["经管专业，研究校园食堂，八周，不做问卷", "campus", { weeks: 8, excluded: ["people"] }],
    ["我学管理学，调查社团服务，只能线上", "campus", { excluded: ["venue"] }],
    ["经管专业，想研究校园服务，只有六周，预算100元", "campus", { weeks: 6, budget: 100 }],
    ["旅游管理专业，想看游客照片行为，不能实地调研", "culture", { excluded: ["venue"] }],
    ["商科学生，关注博物馆场景，四周时间", "culture", { weeks: 4 }],
    [
      "我是经管专业，关注旅游决策，无法访谈，也没有企业数据",
      "culture",
      { excluded: ["people", "company"] },
    ],
    ["市场营销，研究零售评论，有六周", "retail", { weeks: 6 }],
    ["电子商务专业，想做购物研究，没法招募受访者", "retail", { excluded: ["people"] }],
    ["经管，电商平台，入门水平，零经费", "retail", { level: 1, budget: 0 }],
    ["经济学，超市包装与购买决策，五周，一个人做", "retail", { weeks: 5, teamSize: 1 }],
  ]),
]

export function mismatch(found: Constraints, expected: Constraints) {
  const keys = ["field", "industry", "weeks", "budget", "teamSize", "level", "excluded"] as const
  return keys.filter((key) =>
    key === "excluded"
      ? [...new Set(found.excluded)].sort().join() !== [...new Set(expected.excluded)].sort().join()
      : found[key] !== expected[key],
  )
}
