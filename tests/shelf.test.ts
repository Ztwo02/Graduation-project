import test from "node:test"
import assert from "node:assert/strict"
import {
  emptyShelf,
  changeShelf,
  readShelf,
  draftFor,
  formFields,
  pendingSchema,
} from "../web/lib/shelf"
import { localCatalog } from "../web/lib/catalog"
test("未知数据不能覆盖已有收藏和讨论单", () => {
  assert.throws(() => readShelf({ saved: ["bad"] }))
  assert.deepEqual(readShelf(undefined), emptyShelf())
})
test("同一作品去重，对比最多三项，移除后可重新加入", () => {
  let s = emptyShelf()
  for (const w of localCatalog.works.slice(0, 4)) {
    s = changeShelf(s, { type: "save", id: w.id, on: true })
    s = changeShelf(s, { type: "save", id: w.id, on: true })
    s = changeShelf(s, { type: "compare", id: w.id + "-01", on: true })
  }
  assert.equal(s.saved.length, 4)
  assert.equal(s.compared.length, 3)
  s = changeShelf(s, { type: "compare", id: s.compared[0], on: false })
  assert.equal(s.compared.length, 2)
})
test("讨论单按方向独立，默认内容与我的修改不混写", () => {
  const [a, b] = localCatalog.directions
  const s = changeShelf(emptyShelf(), {
    type: "draft",
    id: a.id,
    value: { ...draftFor(a), title: "讨论题目" },
  })
  assert.equal(s.drafts[a.id].title, "讨论题目")
  assert.equal(s.drafts[b.id], undefined)
  assert.equal(draftFor(a).title, a.title)
  assert.ok(formFields.every((f) => f.limit >= Array.from(draftFor(a)[f.key]).length))
  assert.deepEqual(changeShelf(s, { type: "discard", id: a.id }), emptyShelf())
})
test("只合并实际改动的字段，拒绝非法待写操作", () => {
  const item = localCatalog.directions[0]
  const first = draftFor(item)
  const saved = changeShelf(emptyShelf(), {
    type: "draft",
    id: item.id,
    value: { ...first, title: "新的范围" },
  })
  const edit = changeShelf(saved, {
    type: "draft",
    id: item.id,
    field: "ask",
    value: { ...first, ask: "能这样测吗？" },
  })
  assert.equal(edit.drafts[item.id].title, "新的范围")
  assert.equal(edit.drafts[item.id].ask, "能这样测吗？")
  assert.throws(() =>
    pendingSchema.parse([{ type: "draft", id: item.id, field: "invalid", value: first }]),
  )
  assert.throws(() => pendingSchema.parse([{ type: "save", id: "__proto__", on: true }]))
})
