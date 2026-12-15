import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PDFDocument, PDFName, PDFArray, PDFDict, PDFString } from "pdf-lib"
import { draftWithPlan, planFor } from "../web/lib/brief-plan"
import { sourceEntry, resourceLabels, type Resource } from "../web/lib/model"
import { localCatalog } from "../web/lib/catalog"
import { draftFor, emptyShelf, formFields } from "../web/lib/shelf"
import { practicePdf, briefPdf, listPdf, checkDraft, ExportError } from "../web/lib/pdf"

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
test("36 件收藏含长笔记时自动分页，链接完整，空清单和撤下作品不能导出", async () => {
  const shelf = emptyShelf()
  shelf.saved = localCatalog.works.map((w) => w.id)
  shelf.notes = Object.fromEntries(
    shelf.saved.map((id) => [id, "先参考方法，再判断自己的素材是否足够。".repeat(8)]),
  )
  const pdf = await PDFDocument.load(await listPdf(await font, localCatalog, shelf))
  assert.match(pdf.getTitle()!, /灵感清单/)
  assert.ok(pdf.getPageCount() >= 4)
  assert.equal(refCount(pdf), 36)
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

test("全目录每个方向均能带上已确认的计划、问题与可点击原作排入一页", async () => {
  for (const d of localCatalog.directions) {
    const c = {
      weeks: d.weeks[0],
      budget: d.cost,
      teamSize: d.teamSize,
      excluded: (Object.keys(resourceLabels) as Resource[]).filter((k) => !d.resources.includes(k)),
    }
    const plan = planFor(localCatalog, d, c)
    const draft = {
      ...draftWithPlan(d, plan, true),
      difference: "先换一组测试材料，对照记录结果，再决定是否扩大范围。",
    }
    const doc = await PDFDocument.load(await briefPdf(await font, localCatalog, d, draft, true))
    assert.equal(doc.getPageCount(), 1, d.id)
    assert.equal(refCount(doc), d.workIds.length, d.id)
    const links = doc.getPage(0).node.lookup(PDFName.of("Annots"), PDFArray)
    for (const [index, id] of d.workIds.entries()) {
      const action = links.lookup(index, PDFDict).lookup(PDFName.of("A"), PDFDict)
      assert.equal(
        action.lookup(PDFName.of("URI"), PDFString).decodeText(),
        localCatalog.works.find((w) => w.id === id)?.url,
        d.id,
      )
    }
    assert.ok(doc.getTitle()?.includes(d.title))
  }
})

test("灵感清单保留来自第二个方向的辅助标注，只按当前收藏核对", async () => {
  const shelf = emptyShelf()
  shelf.saved = ["xiangbo"]
  shelf.aiAssisted = ["xiangbo-02"]
  const pdf = await PDFDocument.load(await listPdf(await font, localCatalog, shelf))
  assert.match(pdf.getSubject()!, /千问/)
  assert.equal(refCount(pdf), 1)
  shelf.saved = ["pear"]
  const independent = await PDFDocument.load(await listPdf(await font, localCatalog, shelf))
  assert.doesNotMatch(independent.getSubject()!, /千问/)
})

test("72 个首周练习均为单页，原作及定位均可点击，缺失依据时阻止生成", async () => {
  const ttf = await font
  for (const d of localCatalog.directions) {
    const pdf = await PDFDocument.load(await practicePdf(ttf, localCatalog, d.id, true))
    assert.equal(pdf.getPageCount(), 1, d.id)
    assert.match(pdf.getSubject()!, /千问/)
    assert.ok(pdf.getTitle()?.includes(d.title))
    const page = pdf.getPage(0)
    assert.equal(Math.round(page.getHeight()), 842)
    const links = page.node.lookup(PDFName.of("Annots"), PDFArray)
    const sources = d.workIds.map((id) => localCatalog.works.find((w) => w.id === id)!)
    const entry = sourceEntry(sources[0])
    const expected = [...sources.map((w) => w.url), ...(entry ? [entry.href] : [])]
    const actual = links.asArray().map((_, i) => {
      const annot = links.lookup(i, PDFDict)
      const target = annot.lookup(PDFName.of("A"), PDFDict).lookup(PDFName.of("URI"), PDFString)
      return target.decodeText()
    })
    assert.deepEqual(actual.sort(), expected.sort(), d.id)
  }
  const gone = structuredClone(localCatalog)
  gone.works.find((w) => w.id === "campus-map")!.status = "paused"
  await assert.rejects(practicePdf(ttf, gone, "view-campus-01", false), /暂停/)
  await assert.doesNotReject(practicePdf(ttf, gone, "view-campus-02", false))
  const old = structuredClone(localCatalog)
  delete old.directions[0].route
  await assert.rejects(practicePdf(ttf, old, old.directions[0].id, false), /练习/)
  const huge = structuredClone(localCatalog)
  huge.directions[0].route!.sample[0] = "见原作".repeat(600)
  await assert.rejects(practicePdf(ttf, huge, huge.directions[0].id, false), /一页/)
})
