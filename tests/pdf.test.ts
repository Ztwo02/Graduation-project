import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PDFDocument, PDFName, PDFArray } from "pdf-lib"
import { localCatalog } from "../web/lib/catalog"
import { draftFor, emptyShelf, formFields } from "../web/lib/shelf"
import { briefPdf, listPdf, checkDraft, ExportError } from "../web/lib/pdf"

const font = readFile("web/public/fonts/discussion.ttf")
const refCount = (doc: PDFDocument) =>
  doc
    .getPages()
    .reduce((n, p) => n + (p.node.lookupMaybe(PDFName.of("Annots"), PDFArray)?.size() ?? 0), 0)
test("字形起点须为偶数偏移，避免短 loca 子集内文字可提取却显示空白", async () => {
  const ttf = await font
  const tables = new Map<string, { offset: number; length: number }>()
  for (let n = 0; n < ttf.readUInt16BE(4); n++) {
    const start = 12 + 16 * n
    tables.set(ttf.toString("ascii", start, start + 4), {
      offset: ttf.readUInt32BE(start + 8),
      length: ttf.readUInt32BE(start + 12),
    })
  }
  const loca = tables.get("loca")!
  if (ttf.readInt16BE(tables.get("head")!.offset + 50) === 1)
    for (let k = 0; k < loca.length; k += 4)
      assert.equal(ttf.readUInt32BE(loca.offset + k) % 2, 0, "字体字形未对齐")
})
test("中文讨论单可点击两篇原作，有千问辅助标识，且严格为一页 A4", async () => {
  const d = localCatalog.directions.find((d) => d.id === "packaging-01")!
  const bytes = await briefPdf(
    await font,
    localCatalog,
    d,
    { ...draftFor(d, true), title: "包装信息研究 · 拟议方案（第一版）" },
    true,
  )
  const pdf = await PDFDocument.load(bytes)
  assert.equal(pdf.getPageCount(), 1)
  assert.ok(Math.abs(pdf.getPage(0).getHeight() - 841.89) < 1)
  assert.equal(refCount(pdf), 2)
  assert.match(pdf.getTitle()!, /包装信息研究/)
  assert.match(pdf.getSubject()!, /千问/)
})
test("长内容和不支持字符提示调整，不静默截断或挤出第二页", async () => {
  const d = localCatalog.directions[0]
  const sample = draftFor(d)
  assert.deepEqual(checkDraft(sample), [])
  const tooLong = { ...sample, title: "题".repeat(formFields[0].limit + 1) }
  assert.match(checkDraft(tooLong)[0], /暂定题目/)
  await assert.rejects(briefPdf(await font, localCatalog, d, tooLong, false), ExportError)
  await assert.rejects(
    briefPdf(await font, localCatalog, d, { ...sample, ask: "换行\n".repeat(25) }, false),
    /换行|一页/,
  )
  await assert.rejects(
    briefPdf(await font, localCatalog, d, { ...sample, ask: "测试🚀" }, false),
    /字体|字符/,
  )
})
test("18 件收藏含长笔记时自动分页，链接完整，空清单和撤下作品不能导出", async () => {
  const shelf = emptyShelf()
  shelf.saved = localCatalog.works.map((w) => w.id)
  shelf.notes = Object.fromEntries(
    shelf.saved.map((id) => [id, "先参考方法，再判断自己的素材是否足够。".repeat(8)]),
  )
  const pdf = await PDFDocument.load(await listPdf(await font, localCatalog, shelf))
  assert.match(pdf.getTitle()!, /灵感清单/)
  assert.ok(pdf.getPageCount() >= 4)
  assert.equal(refCount(pdf), 18)
  await assert.rejects(listPdf(await font, localCatalog, emptyShelf()), /收藏/)
  const gone = structuredClone(localCatalog)
  gone.works[0].status = "paused"
  shelf.saved = [gone.works[0].id]
  await assert.rejects(listPdf(await font, gone, shelf), /暂停/)
  await assert.rejects(
    briefPdf(await font, gone, gone.directions[0], draftFor(gone.directions[0]), false),
    /暂停/,
  )
})
