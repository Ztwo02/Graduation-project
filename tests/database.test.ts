import test from "node:test"
import assert from "node:assert/strict"
import { PGlite } from "@electric-sql/pglite"
import { localCatalog, pool } from "../web/lib/catalog"
import { applyCatalog, getActive, restoreCatalog, history, type Query } from "../database/store"
test("PostgreSQL 内核验证初次导入、幂等、暂停、空导入保护、事务失败和指定版本恢复", async () => {
  const db = new PGlite()
  const sql: Query = (q, values) => db.query(q, values)
  try {
    const first = await applyCatalog(sql, localCatalog)
    assert.equal((await getActive(sql)).works.length, 36)
    assert.equal((await applyCatalog(sql, localCatalog)).hash, first.hash)
    assert.equal((await history(sql)).length, 1)
    const paused = structuredClone(localCatalog)
    paused.works.find((w) => w.id === "campus-map")!.status = "paused"
    const second = await applyCatalog(sql, paused)
    assert.notEqual(first.hash, second.hash)
    const view = await getActive(sql)
    assert.equal(view.works.length, 35)
    assert.ok(view.directions.every((d) => !d.workIds.includes("campus-map")))
    assert.equal((await applyCatalog(sql, localCatalog, true)).hash, second.hash)
    assert.equal((await getActive(sql)).works.length, 35)
    await assert.rejects(applyCatalog(sql, { works: [], industries: [], directions: [] }), /空/)
    await assert.rejects(
      restoreCatalog(sql, "0000000000000000000000000000000000000000000000000000000000000000"),
      /版本/,
    )
    const fail: Query = (q, args) =>
      q.includes("INSERT INTO grad_catalog (")
        ? Promise.reject(Error("模拟切换失败"))
        : sql(q, args)
    const next = structuredClone(paused)
    next.works[0].title = "尚未发布"
    await assert.rejects(applyCatalog(fail, next), /模拟切换失败/)
    assert.equal((await history(sql)).length, 2)
    assert.equal((await getActive(sql)).works.length, 35)
    assert.equal((await restoreCatalog(sql, first.hash)).hash, first.hash)
    assert.equal((await getActive(sql)).works.length, 36)
  } finally {
    await db.close()
  }
})

test("旧目录可按需升级和回退，从 18 件、27 件逐步升级到 36 件时保留方向编号", async () => {
  // Recreate the pre-spotlight shape without requiring a Git checkout or a second copy of the catalogue.
  const middle = structuredClone(localCatalog)
  const additions = new Set(
    "travelee faculty mall ceramic meal portal agency stylist adoption".split(" "),
  )
  middle.works = middle.works.filter((w) => !additions.has(w.id))
  middle.directions = middle.directions.filter(
    (d) => d.id.endsWith("-01") && !additions.has(d.workIds[0]),
  )
  for (const work of middle.works) delete work.guide
  for (const d of middle.directions) delete d.route
  const legacy = structuredClone(middle)
  const original = new Set(
    "pear view-campus virtual-museum tiger travel campus-map camera reviews herbal exhibits tour-3d packaging contest union ar lunch market xiangbo".split(
      " ",
    ),
  )
  legacy.works = legacy.works.filter((w) => original.has(w.id))
  legacy.directions = legacy.directions.filter((d) => d.workIds.every((id) => original.has(id)))
  for (const industry of legacy.industries) delete industry.spotlight
  const db = new PGlite()
  const sql: Query = (q, values) => db.query(q, values)
  try {
    const prior = await applyCatalog(sql, legacy)
    assert.equal((await applyCatalog(sql, localCatalog, true)).hash, prior.hash)
    const before = await getActive(sql)
    assert.equal(before.works.length, 18)
    assert.equal(before.directions.length, 18)
    assert.ok(before.industries.every((i) => !i.spotlight))
    assert.equal((await history(sql)).length, 1)

    const mid = await applyCatalog(sql, middle)
    assert.equal((await applyCatalog(sql, localCatalog, true)).hash, mid.hash)
    const v02 = await getActive(sql)
    assert.equal(v02.works.length, 27)
    assert.equal(v02.directions.length, 27)
    assert.deepEqual(v02, middle)
    const next = await applyCatalog(sql, localCatalog)
    const after = await getActive(sql)
    assert.equal(after.works.length, 36)
    assert.ok(after.industries.every((i) => i.spotlight))
    assert.equal(after.directions.length, 72)
    for (const old of v02.directions) {
      const upgraded = after.directions.find((d) => d.id === old.id)
      assert.ok(upgraded?.route)
      assert.deepEqual({ ...upgraded, route: undefined }, { ...old, route: undefined })
    }

    await restoreCatalog(sql, mid.hash)
    assert.deepEqual(await getActive(sql), v02)
    await restoreCatalog(sql, prior.hash)
    assert.deepEqual(await getActive(sql), before)
    await restoreCatalog(sql, next.hash)
    assert.deepEqual(await getActive(sql), after)
    assert.equal((await history(sql)).length, 3)
  } finally {
    await db.close()
  }
})

test("数据库重启造成空闲连接出错时，不抛出进程异常、不打印连接细节", async (t) => {
  const url = process.env.DATABASE_URL
  process.env.DATABASE_URL = "postgresql://127.0.0.1:1/unused"
  const db = pool()
  const warn = t.mock.method(console, "warn", () => {})
  try {
    assert.doesNotThrow(() => db.emit("error", new Error("private-connection-info")))
    assert.equal(warn.mock.calls.length, 1)
    const log = String(warn.mock.calls[0].arguments)
    assert.match(log, /作品库连接/)
    assert.doesNotMatch(log, /private-connection-info/)
  } finally {
    await db.end()
    if (url === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = url
  }
})
