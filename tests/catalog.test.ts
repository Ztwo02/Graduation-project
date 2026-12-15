import test from "node:test"
import assert from "node:assert/strict"
import { getCatalog, localCatalog } from "../web/lib/catalog"
import { parseCatalog, published } from "../web/lib/model"
import { matchDirections, filterWorks } from "../web/lib/match"

test("每个专业在每个行业均能找到三件不同的原作与可讨论方向", async () => {
  const catalog = await getCatalog()
  assert.equal(catalog.works.length, 27)
  assert.equal(new Set(catalog.works.map((w) => w.url)).size, 27)
  for (const field of ["design", "software", "research"] as const) {
    for (const industry of ["culture", "retail", "campus"] as const) {
      const found = catalog.works.filter((w) => w.field === field && w.industry === industry)
      assert.equal(found.length, 3)
      for (const w of found) {
        assert.ok(w.evidence.length > 8)
        assert.ok(catalog.directions.some((d) => d.workIds[0] === w.id))
      }
      assert.equal(matchDirections(catalog, { field, industry }).length, 3)
      const lean = matchDirections(catalog, {
        field,
        industry,
        weeks: 4,
        budget: 0,
        teamSize: 1,
        level: 1,
        excluded: ["people", "venue", "device", "company"],
      })
      assert.ok(lean.length > 0, field + " / " + industry)
      for (const d of lean) {
        assert.equal(d.resources.length, 0)
        assert.ok(d.firstWeek && d.fallback && d.measure)
      }
    }
  }
})

test("只有高校或作者自述进入作品，原始链接与展示名称可查证", () => {
  const { works, industries } = localCatalog
  assert.ok(
    works.every(
      (w) => ["university", "author"].includes(w.source) && new URL(w.url).protocol === "https:",
    ),
  )
  assert.equal(works.find((w) => w.id === "xiangbo")?.author, "王子宁、张梓欣、吴丹菊、王星")
  assert.deepEqual(new Set(industries.map((i) => i.id)), new Set(["culture", "retail", "campus"]))
  assert.ok(!works.some((w) => industries.some((i) => i.url === w.url)))
})

test("拒绝重复 ID、无效链接和未登记的引用", () => {
  const broken = structuredClone(localCatalog)
  broken.directions[0].workIds.push("non-existent")
  assert.throws(() => parseCatalog(broken))
  const dupe = structuredClone(localCatalog)
  dupe.works.push(dupe.works[0])
  assert.throws(() => parseCatalog(dupe))
  const url = structuredClone(localCatalog)
  url.works[0].url = "javascript:alert(1)"
  assert.throws(() => parseCatalog(url))
})

test("暂停来源后，相关方向不能出现在列表或推荐中", () => {
  const edit = structuredClone(localCatalog)
  edit.works.find((w) => w.id === "view-campus")!.status = "paused"
  const catalog = published(edit)
  assert.ok(!catalog.works.some((w) => w.id === "view-campus"))
  assert.ok(!catalog.directions.some((d) => d.workIds.includes("view-campus")))
  assert.ok(
    !matchDirections(edit, { field: "software", industry: "campus" }).some((d) =>
      d.workIds.includes("view-campus"),
    ),
  )
})

test("按标题、机构、标签或原作者查询作品，支持中英文空格和多个条件", () => {
  assert.equal(filterWorks(localCatalog, { q: "  viewCAMPUS  " })[0]?.id, "view-campus")
  assert.equal(filterWorks(localCatalog, { q: "湖南工商大学  解谜" })[0]?.id, "xiangbo")
  assert.equal(filterWorks(localCatalog, { q: "宋佳黛" })[0]?.id, "pear")
  assert.equal(filterWorks(localCatalog, { q: "不存在的作品" }).length, 0)
  assert.equal(filterWorks(localCatalog, { field: "software", industry: "campus" }).length, 3)
})

test("预算、时间、资源与成果偏好必须同时满足，偏好不能覆盖硬约束", () => {
  assert.deepEqual(matchDirections(localCatalog, { weeks: 1 }), [])
  const res = matchDirections(localCatalog, {
    field: "software",
    industry: "culture",
    weeks: 6,
    budget: 0,
    excluded: ["device", "venue", "people", "company"],
    interest: "博物馆 AR",
  })
  assert.deepEqual(
    res.map((d) => d.workIds[0]),
    ["virtual-museum", "flow"],
  )
  assert.equal(res[0].workIds[0], "virtual-museum")
  assert.ok(matchDirections(localCatalog, {}).length <= 3)
})
