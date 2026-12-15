import test from "node:test"
import assert from "node:assert/strict"
import { catalogRevision, localCatalog } from "../web/lib/catalog"
import { published } from "../web/lib/model"
import { verifyRevision } from "../web/lib/revision"
import { GET } from "../web/app/api/catalog/route"

test("版本号随发布内容变化，接口只返回摘要且禁止缓存", async () => {
  const current = catalogRevision(published(localCatalog))
  assert.match(current, /^[0-9a-f]{64}$/)
  const edit = structuredClone(localCatalog)
  edit.works[0].status = "paused"
  assert.notEqual(catalogRevision(published(edit)), current)
  const response = await GET()
  assert.equal(response.status, 200)
  assert.match(response.headers.get("Cache-Control") ?? "", /no-store/)
  assert.deepEqual(await response.json(), { version: current })
})
test("版本检查不传递学生资料，数据库不可用时暂停引用，本地离线保留内置目录", async () => {
  let calls = 0
  const ask: typeof fetch = async (url, init) => {
    calls++
    assert.equal(url, "/api/catalog")
    assert.equal(init?.body, undefined)
    assert.equal(init?.cache, "no-store")
    return Response.json({ version: "b".repeat(64) })
  }
  assert.equal(await verifyRevision("b".repeat(64), true, ask), "ok")
  assert.equal(await verifyRevision("a".repeat(64), false, ask), "changed")
  assert.equal(calls, 2)
  const offline: typeof fetch = async () => {
    throw Error("offline")
  }
  assert.equal(await verifyRevision("a".repeat(64), true, offline), "unknown")
  assert.equal(await verifyRevision("a".repeat(64), false, offline), "ok")
  assert.equal(
    await verifyRevision("a".repeat(64), true, async () => Response.json({ version: "" })),
    "unknown",
  )
})
