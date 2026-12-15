import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PDFDocument, PDFName } from "pdf-lib"
import { localCatalog } from "../web/lib/catalog"
import { toProfile } from "../web/lib/planner"
import { newProject } from "../web/lib/projects"
import {
  prepareDebrief,
  checkReport,
  compareTrials,
  emptyReport,
  fieldLimits,
  reportFields,
  reportSchema,
  type Pair,
} from "../web/lib/debrief"
import { debriefPdf } from "../web/lib/pdf"
import { editNotebook, reportFor, removalFor, trialsFor, type Notebook } from "../web/lib/notebook"

const font = readFile("web/public/fonts/discussion.ttf")
const valid = {
  change: "把同一座位的申请时间提前一分钟",
  before: "开始时间为十点的申请可以提交",
  after: "开始时间为九点五十九分的申请被拒绝",
  limit: "还没有测试两个同时到来的请求",
  next: "只改座位再测试一次",
  ask: "是否还需要测试跨日预约？",
}
const d = localCatalog.directions.find((i) => i.id === "study-room-01")!
const p = newProject(d, toProfile(), {
  focus: 0,
  subject: "自习区",
  aim: "不应导出的想法",
  criterion: "内部标准",
})
p.record.result = "私人笔记🌿"
const pair: Pair = [1, 2]
test("复盘草稿按对照组合保存。删记录同时清理相关草稿，另一组不受影响", () => {
  let book: Notebook | undefined
  for (let i = 0; i < 2; i++)
    book = editNotebook(p, book, { kind: "append", id: crypto.randomUUID() })!.book
  const [first, second, third] = trialsFor(p, book)
  assert.deepEqual(compareTrials(second, first).pair, pair)
  assert.throws(() => compareTrials(second, second))
  const pairs: Pair[] = [pair, [1, 3], [2, 3]]
  for (const ids of pairs)
    book = editNotebook(p, book, {
      kind: "report",
      pair: ids,
      field: "ask",
      value: "问题" + ids.join("-"),
    })!.book
  assert.equal(reportFor(book, pair)?.ask, "问题1-2")
  assert.equal(
    editNotebook(p, book, { kind: "eraseReport", pair, before: emptyReport() }),
    undefined,
  )
  const snapshot = removalFor(book, second)
  const later = editNotebook(p, book, {
    kind: "report",
    pair,
    field: "next",
    value: "刚修改过的草稿",
  })!.book
  assert.equal(editNotebook(p, later, snapshot), undefined)
  assert.equal(editNotebook(p, book, { kind: "remove", before: second }), undefined)
  book = editNotebook(p, book, snapshot)!.book
  assert.equal(reportFor(book, pair), undefined)
  assert.equal(reportFor(book, [1, 3])?.ask, "问题1-3")
  assert.equal(reportFor(book, [2, 3]), undefined)
  assert.deepEqual(trialsFor(p, book), [first, third])
  assert.equal(
    editNotebook(p, book, { kind: "report", pair, field: "ask", value: "过期" }),
    undefined,
  )
  book = editNotebook(p, book, {
    kind: "eraseReport",
    pair: [1, 3],
    before: reportFor(book, [1, 3])!,
  })!.book
  assert.equal(book.reports.length, 0)
})
test("只准备用户主动写入的摘要，拦截缺项、敏感内容和私自添加的字段", async () => {
  const publicData = prepareDebrief(p, pair, valid)
  assert.doesNotMatch(JSON.stringify(publicData), /私人|不应导出|内部标准|record|conditions|key/)
  assert.throws(() => reportSchema.parse({ ...valid, feedback: "老师的私下意见" }))
  assert.throws(() => prepareDebrief(p, [2, 1], valid))
  for (const k of reportFields) {
    assert.ok(checkReport(pair, { ...valid, [k]: "   " }))
    assert.ok(checkReport(pair, { ...valid, [k]: "手机号 13912345678" }))
    assert.ok(checkReport(pair, { ...valid, [k]: "x".repeat(fieldLimits[k] + 1) }))
  }
  const changed = structuredClone(localCatalog)
  const bytes = await font
  await debriefPdf(bytes, localCatalog, publicData)
  changed.works.find((w) => w.id === d.workIds[0])!.status = "paused"
  await assert.rejects(debriefPdf(bytes, changed, publicData), /变更/)
  await assert.rejects(
    debriefPdf(bytes, localCatalog, { ...publicData, report: { ...valid, ask: "" } }),
    /请补充/,
  )
  await assert.rejects(
    debriefPdf(bytes, localCatalog, { ...publicData, target: { ...publicData.target, focus: 1 } }),
    /变更/,
  )
})

test("全部题目使用最长中文摘要排入单页，保留服务标记与原作链接", async () => {
  const report = reportSchema.parse(
    Object.fromEntries(reportFields.map((k) => [k, "复".repeat(fieldLimits[k])])),
  )
  const bytes = await font
  for (const direction of localCatalog.directions) {
    for (const focus of [0, 1] as const) {
      const project = newProject(
        direction,
        toProfile({
          excluded: [],
          budget: direction.cost,
          weeks: direction.weeks[1],
          teamSize: direction.teamSize,
        }),
        { focus, subject: "甲".repeat(18), aim: "" },
        "OpenAI",
      )
      const publicData = prepareDebrief(project, [10, 12], report)
      const pdf = await PDFDocument.load(await debriefPdf(bytes, localCatalog, publicData, true))
      assert.equal(pdf.getPageCount(), 1, direction.id)
      assert.match(pdf.getSubject()!, /OpenAI/)
      assert.ok(pdf.getPage(0).node.has(PDFName.of("Annots")))
    }
  }
})
