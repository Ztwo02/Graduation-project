import assert from "node:assert/strict"
import { test } from "node:test"
import { localCatalog } from "../web/lib/catalog"
import { extractLocal } from "../web/lib/coach"
import {
  candidateDirections,
  gapReport,
  conflicts,
  soloConstraints,
  matchExplanation,
} from "../web/lib/match"
import type { Constraints } from "../web/lib/model"

const originalsOnly = (...ids: string[]) => {
  const catalog = structuredClone(localCatalog)
  for (const w of catalog.works) if (!ids.includes(w.id)) w.status = "paused"
  catalog.directions = catalog.directions.filter((d) => d.id.endsWith("-01"))
  return catalog
}
test("一周离最小验证还差三周，试算只改变周数，匹配数可复现", () => {
  const c: Constraints = {
    ...soloConstraints(),
    field: "software",
    industry: "campus",
    level: 1,
    weeks: 1,
    interest: "小工具",
  }
  const before = structuredClone(c)
  const result = gapReport(localCatalog, c)
  assert.match(result.message, /最短预计周期.*4 周.*差 3 周/)
  assert.deepEqual(result.revision, { key: "weeks", value: 4, count: 3 })
  assert.deepEqual(c, before)
  assert.equal(candidateDirections(localCatalog, c).length, 0)
  assert.deepEqual(
    candidateDirections(localCatalog, { ...c, weeks: 4 }).map((d) => d.id),
    ["study-room-01", "view-campus-02", "faculty-02"],
  )
  assert.equal(gapReport(localCatalog, { ...c, weeks: 4 }).revision, undefined)
})
test("时间与资源交叉冲突时，不能拿需要到场的短题当成可行下限", () => {
  const catalog = originalsOnly("campus-map", "tour-3d")
  const c: Constraints = { field: "design", industry: "campus", weeks: 3, excluded: ["venue"] }
  const res = gapReport(catalog, c)
  assert.deepEqual(res.revision, { key: "weeks", value: 8, count: 1 })
  assert.match(res.message, /8 周.*差 5 周/)
  const none = gapReport(catalog, { ...c, excluded: ["venue", "device"] })
  assert.equal(none.revision, undefined)
  assert.match(none.message, /现场调研/)
  assert.match(none.message, /专用设备/)
  assert.doesNotMatch(none.message, /月历/)
})
test("只有预算不足时能算出最小差额，候选下架后不承诺虚假调整", () => {
  const c: Constraints = { industry: "retail", field: "design", budget: 10, weeks: 8 }
  const res = gapReport(originalsOnly("pear", "herbal"), c)
  assert.deepEqual(res.revision, { key: "budget", value: 35, count: 1 })
  assert.match(res.message, /35 元.*差 25 元/)
  const closed = gapReport(originalsOnly("enrollment"), c)
  assert.equal(closed.revision, undefined)
  assert.match(closed.message, /没有.*公开/)
})
test("条件差异精确到元、人、周、难度与资源，不建议擅自扩大团队", () => {
  const catalog = originalsOnly("pear")
  const d = catalog.directions[0]
  Object.assign(d, { teamSize: 3, level: 2, resources: ["company", "people"] })
  const c: Constraints = { weeks: 2, teamSize: 1, level: 1, budget: 30, excluded: ["company"] }
  assert.equal(gapReport(catalog, c).revision, undefined)
  const missing = conflicts(catalog, d, c).join("，")
  for (const txt of ["差 2 周", "差 5 元", "进阶", "差 2 人", "企业数据"])
    assert.ok(missing.includes(txt), missing)
  assert.doesNotMatch(missing, /受访者/)
})
test("新增场景的口语能识别专业、行业、预算以及限制，兴趣参与同组排序", () => {
  const cases = [
    ["我学设计，想做咖啡菜单，一个人四周，不想花钱", "retail", "coffee"],
    ["计科，自习室预约，只有四周", "campus", "study-room"],
    ["经管，关注退货运费", "retail", "returns"],
    ["计算机，想做景区客流预测", "culture", "flow"],
    ["经管，想研究城市漫游", "culture", "city-walk"],
    ["商科，关注招生信息", "campus", "enrollment"],
    ["视觉传达，想画夏布工艺图", "culture", "weave"],
    ["软工，想做满减", "retail", "eshop"],
    ["视传，想做校园月历", "campus", "campus-print"],
  ]
  for (const [text, industry, id] of cases) {
    const c = extractLocal(text)
    assert.equal(c.industry, industry, text)
    assert.equal(candidateDirections(localCatalog, c)[0]?.workIds[0], id, text)
  }
  const c = extractLocal(cases[0][0])
  assert.deepEqual([c.weeks, c.teamSize, c.budget], [4, 1, 0])
  assert.match(matchExplanation(candidateDirections(localCatalog, c)[0], c), /4 周.*最小范围/)
})
