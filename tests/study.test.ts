import test from "node:test"
import { readFile } from "node:fs/promises"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import {
  published,
  parseCatalog,
  directionsFor,
  pathHref,
  sourceEntry,
  type Catalog,
} from "../web/lib/model"
import { explore, filterWorks, candidateDirections, soloConstraints } from "../web/lib/match"

test("36 件作品都有原文阅读位置和依据边界，两个方向各自提供一个可复查的小样", () => {
  assert.equal(localCatalog.works.length, 36)
  assert.equal(localCatalog.directions.length, 72)
  for (const work of localCatalog.works) {
    assert.ok(work.guide?.look && work.guide.boundary && work.guide.insight, work.id)
    const options = directionsFor(localCatalog, work)
    assert.deepEqual(
      options.map((d) => d.id),
      [work.id + "-01", work.id + "-02"],
    )
    assert.notEqual(options[0].title, options[1].title)
    for (const d of options) {
      assert.ok(d.route?.pivot && d.route.fit && d.route.mentor.endsWith("？"), d.id)
      assert.equal(new Set(d.route.sample).size, 3)
      assert.ok(
        d.route.sample.every((s) => s.length > 12),
        d.id,
      )
    }
  }
  for (const field of ["design", "research", "software"] as const) {
    for (const industry of ["campus", "retail", "culture"] as const) {
      const works = filterWorks(localCatalog, { field, industry })
      assert.equal(works.length, 4)
      assert.ok(works.some((w) => ["repository", "fulltext", "showcase"].includes(w.record)))
    }
  }
})

test("搜索与筛选必须由同一条方向同时满足，按作品去重并保留准确入口", () => {
  const pair = explore(localCatalog, { q: "折页 观察", field: "design", plan: "month" })
  assert.equal(pair.find((p) => p.work.id === "xiangbo")?.direction?.id, "xiangbo-02")
  assert.equal(explore(localCatalog, { q: "湘博寻宝记", level: 1 })[0]?.direction?.id, "xiangbo-02")
  assert.ok(
    !explore(localCatalog, { q: "解谜交互", level: 1 }).some((p) => p.work.id === "xiangbo"),
  )
  assert.equal(explore(localCatalog, { q: "湘博寻宝记" }).length, 1)
  assert.equal(
    explore(localCatalog, { q: "湘博寻宝记", order: "short" })[0]?.direction?.id,
    "xiangbo-02",
  )
  const hits = explore(localCatalog, { record: "fulltext" })
  assert.equal(hits.length, 10)
  assert.ok(hits.every((h) => h.work.record === "fulltext"))
  assert.equal(explore(localCatalog, { record: "repository", source: "university" }).length, 0)
  for (const w of localCatalog.works) {
    const selected = explore(localCatalog, { q: w.title })
    assert.ok(
      selected.some((p) => p.work.id === w.id),
      w.id,
    )
  }
})

test("补充来源暂停时仍能走另一条独立路线，主来源暂停后两个方向都退出", () => {
  const raw = structuredClone(localCatalog)
  const pause = (id: string) => {
    raw.works.find((w) => w.id === id)!.status = "paused"
  }
  pause("campus-map")
  const view = published(raw)
  const campus = view.works.find((w) => w.id === "view-campus")!
  assert.deepEqual(
    directionsFor(view, campus).map((d) => d.id),
    ["view-campus-02"],
  )
  assert.ok(!candidateDirections(raw, {}).some((d) => d.id === "view-campus-01"))
  pause("view-campus")
  assert.ok(!filterWorks(raw, {}).some((w) => w.id === "view-campus"))
  assert.ok(
    !candidateDirections(raw, { focus: "view-campus" }).some((d) =>
      d.workIds.includes("view-campus"),
    ),
  )
})

test("确认条件后优先保留关注作品的可用路线，其他方向兼顾作品多样性", () => {
  const selected = candidateDirections(localCatalog, { ...soloConstraints(true), focus: "xiangbo" })
  assert.equal(selected[0].id, "xiangbo-02")
  const all = candidateDirections(localCatalog, { field: "design", industry: "culture" })
  assert.equal(new Set(all.slice(0, 3).map((d) => d.workIds[0])).size, 3)
  assert.equal(all.length, 8)
  assert.equal(new Set(all.map((d) => d.id)).size, 8)
})

test("旧记录能缺省阅读指引，损坏的样例和重复路线不能发布", () => {
  const old: Catalog = structuredClone(localCatalog)
  for (const w of old.works) delete w.guide
  for (const d of old.directions) delete d.route
  assert.doesNotThrow(() => parseCatalog(old))
  const bad = structuredClone(localCatalog)
  bad.directions[0].route!.sample.pop()
  assert.throws(() => parseCatalog(bad))
  const dupe = structuredClone(localCatalog)
  dupe.directions.push(dupe.directions[0])
  assert.throws(() => parseCatalog(dupe))
})

test("论文定位只改原文件页码，仓库入口限定在原作者项目，题名公示不冒充原型", () => {
  let total = 0
  for (const w of localCatalog.works) {
    const entry = sourceEntry(w)
    if (w.record === "fulltext" || w.record === "repository") {
      assert.ok(entry?.label && entry.href, w.id)
      const link = new URL(entry.href)
      const root = new URL(w.url)
      assert.equal(root.origin, link.origin)
      if (w.record === "fulltext") {
        assert.equal(root.pathname, link.pathname)
        assert.match(link.hash, /^#page=\d+$/)
      } else {
        assert.ok(link.pathname.startsWith(root.pathname + "/"))
        assert.ok(link.pathname.includes("/tree/") || link.pathname.includes("/blob/"))
      }
      total++
    } else assert.equal(entry, undefined)
  }
  assert.equal(total, 21)
  for (const [id, entry] of [
    ["portal", { page: 0 }],
    ["exhibits", { page: 3 }],
    ["mall", { page: 7 }],
    ["mall", { location: "tree/main/../..", label: "任意文件" }],
    ["mall", { location: "https://example.com", label: "外链" }],
    ["portal", { location: "tree/main/docs", label: "文件" }],
  ] as const) {
    const invalid = structuredClone(localCatalog)
    Object.assign(invalid.works.find((w) => w.id === id)!.guide!, { entry })
    assert.throws(() => parseCatalog(invalid), id)
  }
})

test("每个复核入口都定位到当前方向，涵盖全部必要原作和资源", async () => {
  const text = await readFile("pilot/faculty-review.md", "utf8")
  const rows = text
    .split("\n")
    .filter((line) => line.startsWith("| [") && line.includes("?direction="))
  assert.equal(rows.length, localCatalog.directions.length)
  for (const d of localCatalog.directions) {
    const target = "[" + d.title + "](http://127.0.0.1:3338" + pathHref(d) + ")"
    const match = rows.filter((line) => line.includes(target))
    assert.equal(match.length, 1, d.id)
    assert.ok(
      match[0].includes(d.weeks.join("–") + " 周") && match[0].includes(d.cost + " 元"),
      d.id,
    )
    for (const id of d.workIds)
      assert.ok(match[0].includes(localCatalog.works.find((w) => w.id === id)!.url), id)
  }
})
