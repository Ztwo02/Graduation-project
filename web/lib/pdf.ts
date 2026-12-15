import {
  published,
  sourceLabels,
  recordLabels,
  originalLabel,
  directionsFor,
  period,
  type Catalog,
  type Work,
  type Direction,
} from "./model"
import { type Shelf, type Draft, formFields } from "./shelf"
import { paper, margin, width, inner, muted, ink, green } from "./paper"
import { checkDraft, ExportError } from "./pdf-validate"
export { checkDraft, ExportError }

const credit = (w: Work) =>
  [w.author, w.school, w.year, sourceLabels[w.source], recordLabels[w.record]]
    .filter(Boolean)
    .join("  ·  ")
export async function briefPdf(
  font: Uint8Array,
  catalog: Catalog,
  direction: Direction,
  draft: Draft,
  assisted: boolean,
  sample = false,
) {
  const errors = checkDraft(draft)
  if (errors.length) throw new ExportError(errors.join(" "))
  const active = published(catalog)
  const d = active.directions.find((v) => v.id === direction.id)
  if (!d) throw new ExportError("该方向的原作已暂停收录。请选其他方向或保留草稿。")
  const refs = d.workIds.map((id) => active.works.find((w) => w.id === id)!)
  const title = draft.title.trim() || "题目待定"
  const pdf = await paper(font, { title: "导师讨论单 · " + title, assisted, sample })
  const page = pdf.page("导师讨论单")
  const heading = pdf.wrap(title, 22, inner)
  const headingEnd = 93 + 31 * (heading.length - 1)
  heading.forEach((s, i) => pdf.text(page, s, margin, 93 + i * 31, 22))
  const sources = refs.map((w, i) => ({
    w,
    lines: pdf.wrap(i + 1 + ". " + w.original + "   /   " + credit(w), 9.3, inner - 58),
  }))
  const refHeight = sources.reduce((total, row) => total + row.lines.length * 13.4 + 7, 0) + 30
  const top = headingEnd + 21
  const available = 775 - top - refHeight - 10
  const labels = formFields.filter((f) => f.key !== "title")
  const col = 107
  const layout = (size: number) => {
    const rows = labels.map((f) => ({
      ...f,
      lines: pdf.wrap(draft[f.key].trim() || "待本人补充", size, inner - col),
    }))
    const lineH = size * 1.57
    const padding =
      (available - rows.reduce((h, row) => h + row.lines.length * lineH, 0)) / rows.length
    return { size, lineH, padding, rows }
  }
  const choice = [12.2, 11.75, 11.25, 10.8, 10.4, 10].map(layout).find((x) => x.padding >= 8.2)
  if (!choice)
    throw new ExportError("这份讨论单无法排入一页。请合并换行或缩短最长的段落，草稿已保留。")
  const { lineH, padding, size, rows } = choice
  let y = top
  for (const f of rows) {
    pdf.rule(page, y)
    const baseline = y + padding / 2 + size * 1.04
    pdf.text(page, f.label, margin, baseline, 10.2, muted)
    f.lines.forEach((s, i) =>
      pdf.text(
        page,
        s,
        margin + col,
        baseline + i * lineH,
        size,
        draft[f.key].trim() ? ink : muted,
      ),
    )
    y += lineH * f.lines.length + padding
  }
  pdf.rule(page, y, 1, ink)
  y += 23
  pdf.text(page, "参考原作", margin, y, 11.1)
  pdf.right(page, "点击右侧链接查阅公开记录", width - margin, y, 8.8)
  y += 19
  for (const { w, lines } of sources) {
    lines.forEach((s, i) => pdf.text(page, s, margin, y + i * 13.4, 9.3, muted))
    pdf.right(page, originalLabel(w) + " ↗", width - margin, y, 9.1, green)
    pdf.link(page, w.url, margin, y - 11, inner, lines.length * 13.4 + 3)
    y += lines.length * 13.4 + 7
  }
  return pdf.save()
}
export async function listPdf(font: Uint8Array, catalog: Catalog, shelf: Shelf, sample = false) {
  if (!shelf.saved.length) throw new ExportError("请先收藏至少一件作品。")
  const active = published(catalog)
  const works = shelf.saved.map((id) => active.works.find((w) => w.id === id))
  if (works.some((w) => !w))
    throw new ExportError("清单中有暂停收录的作品。请移除后导出，笔记会保留在本机。")
  const ai = (w: Work) => directionsFor(active, w).some((d) => shelf.aiAssisted.includes(d.id))
  const pdf = await paper(font, {
    title: "毕业设计 · 灵感清单",
    assisted: works.some((w) => ai(w!)),
    sample,
  })
  function nextPage() {
    const p = pdf.page("灵感清单")
    pdf.text(p, "我的灵感清单", margin, 95, 22)
    pdf.right(
      p,
      "共 " + works.length + " 件作品    /    点击原文链接核对来源",
      width - margin,
      95,
      9.5,
    )
    return p
  }
  let page = nextPage(),
    y = 120
  for (const [index, w] of (works as Work[]).entries()) {
    const note = shelf.notes[w.id]?.trim()
    const choices = directionsFor(active, w)
    const blocks = [
      { value: credit(w) + (ai(w) ? "  ·  千问辅助筛选" : ""), size: 9.8, color: muted },
      { value: "原题    " + w.original, size: 10, color: muted },
      ...choices.map((d, index) => ({
        value: (index === 0 ? "延伸方向    " : "另一方向    ") + d.title + "（" + period(d) + "）",
        size: 10.6,
        color: ink,
      })),
      {
        value: note
          ? "我的笔记    " + note
          : "借鉴角度    " + (w.guide?.insight ?? choices[0]?.question ?? w.teaser),
        size: 11,
        color: ink,
      },
      { value: w.url, size: 8.2, color: green, link: true },
    ]
    const column = margin + 34,
      body = inner - 34
    const paragraphs = blocks.map((block) => ({
      ...block,
      lines: pdf.wrap(block.value, block.size, body),
    }))
    const rowHeight = 41 + paragraphs.reduce((h, b) => h + b.lines.length * b.size * 1.55 + 5, 0)
    if (rowHeight > 654)
      throw new ExportError("《" + w.title + "》的笔记换行太多，请合并段落后导出。")
    if (y + rowHeight > 776) {
      page = nextPage()
      y = 120
    }
    pdf.rule(page, y)
    pdf.text(page, String(index + 1).padStart(2, "0"), margin, y + 23, 12, green)
    pdf.text(page, w.title, column, y + 23, 15.1)
    y += 41
    for (const block of paragraphs) {
      const start = y
      for (const s of block.lines) {
        pdf.text(page, s, column, y, block.size, block.color)
        y += block.size * 1.55
      }
      if ("link" in block && block.link)
        pdf.link(page, w.url, column, start - 10, body, y - start + 3)
      y += 5
    }
  }
  return pdf.save()
}
