import {
  published,
  sourceLabels,
  recordLabels,
  originalLabel,
  sourceEntry,
  directionsFor,
  period,
  type Catalog,
  type Work,
  type Direction,
} from "./model"
import { combined, creditFor, type Assistance } from "./services"
import { assistance, type Shelf, type Draft, formFields } from "./shelf"
import { paper, margin, width, inner, muted, ink, green } from "./paper"
import {
  checkReport,
  cleanLine,
  pairSchema,
  reportFields,
  reportLabels,
  reportSchema,
  type Debrief,
} from "./debrief"
import { guideFor } from "./review"
import { rehearsalFor } from "./rehearsals"
import { planLesson } from "./planner"
import { type Project, asProfile, unchanged } from "./projects"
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
  assisted: Assistance,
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
  const ai = (w: Work) =>
    directionsFor(active, w).reduce<Assistance>(
      (acc, d) => combined(acc, assistance(shelf, d.id)),
      false,
    )
  const pdf = await paper(font, {
    title: "毕业设计 · 灵感清单",
    assisted: works.reduce<Assistance>((acc, w) => combined(acc, ai(w!)), false),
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
      {
        value: credit(w) + (ai(w) ? "  ·  " + creditFor(ai(w)) + " 辅助" : ""),
        size: 9.8,
        color: muted,
      },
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

// A blank worksheet for the first rehearsal. Resolve every line against the
// current catalogue. A personal draft, chat or search query is never an input.
export async function practicePdf(
  font: Uint8Array,
  catalog: Catalog,
  id: string,
  assisted: Assistance,
  sample = false,
) {
  const active = published(catalog)
  const d = active.directions.find((item) => item.id === id)
  if (!d) throw new ExportError("该方向的参考资料已暂停收录。请重新选择。")
  const refs = d.workIds.map((id) => active.works.find((w) => w.id === id)!)
  const guide = refs[0].guide
  const route = d.route
  if (!guide || !route) throw new ExportError("这个方向尚未提供首周练习。")
  const pdf = await paper(font, { title: "首周练习单 · " + d.title, assisted, sample })
  const page = pdf.page("首周练习单")
  const right = width - margin
  const shortcut = sourceEntry(refs[0])
  const headings = pdf.wrap(d.title, 21, inner)
  const lines = pdf.wrap(d.question, 12, inner)
  let y = 92
  for (const [i, line] of headings.entries()) {
    if (i) y += 28
    pdf.text(page, line, margin, y, 21)
  }
  y += 5
  for (const line of lines) pdf.text(page, line, margin, (y += 18), 12, muted)

  pdf.rule(page, (y += 17), 0.9, ink)
  pdf.text(page, "从原作找线索", margin, (y += 24), 14)
  if (shortcut) {
    const link = shortcut.label + " ↗"
    pdf.right(page, link, right, y, 10, green)
    const w = pdf.measure(link, 10)
    pdf.link(page, shortcut.href, right - w, y - 12, w, 16)
  }
  y += 6
  for (const work of refs) {
    const text = pdf.wrap(work.original + "  /  " + credit(work), 9.5, inner - 60)
    const top = y
    for (const row of text) pdf.text(page, row, margin, (y += 14), 9.5, muted)
    pdf.right(page, originalLabel(work) + " ↗", right, top + 14, 9.5, green)
    pdf.link(page, work.url, margin, top + 3, inner, y - top + 2)
    y += 4
  }
  const row = (label: string, value: string, tone = ink, size = 11.2) => {
    const offset = 57
    y += 6
    const rows = pdf.wrap(value, size, inner - offset)
    for (const [i, line] of rows.entries()) {
      y += size * 1.53
      if (i === 0) pdf.text(page, label, margin, y, 10.4, green)
      pdf.text(page, line, margin + offset, y, size, tone)
    }
  }
  row("先看哪里", guide.look)
  row("资料边界", guide.boundary, muted, 10)
  pdf.rule(page, (y += 18), 0.9, ink)
  pdf.text(page, "第一周小样", margin, (y += 24), 14)
  pdf.right(page, "编辑拟定的练习，请自行验证并记录。", right, y, 9.5)
  y += 4
  for (const line of pdf.wrap(d.firstWeek, 12, inner)) pdf.text(page, line, margin, (y += 18), 12)
  row("准备", route.sample[0])
  row("操作", route.sample[1])
  row("记录", route.sample[2])
  row("如何判断", d.measure)
  pdf.rule(page, (y += 18), 0.9, ink)
  pdf.text(page, "我的记录", margin, (y += 24), 14)
  pdf.text(page, "日期  __________________", right - 104, y, 9.5, muted)

  const question = pdf.wrap(route.mentor, 11.2, inner - 78)
  const bottom = 775 - question.length * 17
  const lineHeight = (bottom - y - 17) / 4
  if (lineHeight < 22) throw new ExportError("练习内容无法排入一页，请先在作品页查看步骤。")
  for (const label of ["我换了什么材料或做法", "发现了什么，还要改哪里"]) {
    pdf.text(page, label, margin, y + lineHeight - 5, 9.7, muted)
    for (let i = 0; i < 2; i++) {
      y += lineHeight
      pdf.rule(page, y)
    }
  }
  pdf.text(page, "和导师确认", margin, bottom + 17, 11, green)
  question.forEach((line, i) => pdf.text(page, line, margin + 78, bottom + (i + 1) * 17, 11.2))
  return pdf.save()
}

export async function projectPdf(
  font: Uint8Array,
  catalog: Catalog,
  project: Project,
  sample = false,
) {
  const active = published(catalog)
  const d = active.directions.find((d) => d.id === project.direction)
  if (!d || !unchanged(project, d) || !d.route)
    throw new ExportError("原作或方向已变更，请重新确认。")
  const lesson = planLesson(active, d.id, asProfile(project), project.decision, project.aided)
  const { draft, timeline } = lesson
  const pdf = await paper(font, {
    title: "行动方案 · " + draft.title,
    assisted: project.aided,
    sample,
  })
  const refs = d.workIds.map((id) => active.works.find((w) => w.id === id)!)
  let page = pdf.page("我的行动方案"),
    y = 67
  function block(text: string, size: number, color = ink, offset = 0, gap = 4) {
    y += gap
    for (const line of pdf.wrap(text, size, inner - offset)) {
      y += size * 1.48
      if (y > 775) throw new ExportError("方案内容过长，请缩短研究对象或个人回答。")
      pdf.text(page, line, margin + offset, y, size, color)
    }
  }
  function heading(title: string) {
    pdf.rule(page, (y += 16))
    block(title, 13.7, green, 0, 6)
  }
  function writingSpace(title: string, labels: string[]) {
    // Keep the writing area together, without creating a nearly blank page.
    const space = 774 - y
    const lineCount = Math.min(2, Math.floor((space - 45) / (labels.length * 26)))
    if (lineCount < 1) return
    heading(title)
    const step = Math.min(32, (774 - y) / (labels.length * lineCount))
    for (const label of labels) {
      pdf.text(page, label, margin, y + step - 6, 9.8, muted)
      for (let line = 0; line < lineCount; line++) pdf.rule(page, (y += step))
    }
  }
  block(draft.title, 19)
  block(draft.question, 12)
  block(
    lesson.shortLimits + (lesson.reserve ? " · 另留 " + lesson.reserve + " 周机动" : ""),
    10.6,
    muted,
  )
  if (project.decision.aim) block("我的考虑　" + project.decision.aim, 10.5)
  if (project.decision.criterion) block("我的判断依据　" + project.decision.criterion, 10.5)
  heading("今天先做这一件事")
  block(lesson.today, 12)
  block(lesson.tool, 10.5, muted)
  block("完成标志　" + timeline[0].proof + "，并标出还需要复查的地方。", 11)
  block(lesson.confirmation, 10.2, muted)
  const trial = rehearsalFor(project.choice)
  if (trial) {
    heading("先用虚构情境试一次")
    block(trial.scene, 10.9)
    block("核对　" + trial.answer + "。" + trial.explain, 10.4)
    block("换成自己的材料，按这些栏目记录　" + trial.columns.join(" · "), 10.2, muted)
  } else {
    heading("小样示例　请替换材料后自己验证")
    d.route.sample.forEach((s, i) => block(["准备", "操作", "记录"][i] + "　" + s, 10.6))
  }
  heading("查阅原作")
  const shortcut = sourceEntry(refs[0])
  if (shortcut) {
    const label = shortcut.label + " ↗"
    pdf.right(page, label, width - margin, y, 10, green)
    const w = pdf.measure(label, 10)
    pdf.link(page, shortcut.href, width - margin - w, y - 12, w, 16)
  }
  for (const w of refs) {
    const top = y
    block("《" + w.original + "》　" + credit(w) + " ↗", 9.6, green)
    pdf.link(page, w.url, margin, top + 3, inner, y - top + 2)
  }
  if (refs[0].guide) block(refs[0].guide.look, 10, muted)
  block("原作仅供参考，题目与小样为另拟练习。请核对来源、许可和学院要求。", 9.4, muted)
  writingSpace("换成我的材料试做", ["用了什么", "实际看到什么", "下次改哪里"])
  page = pdf.page("分周行动清单")
  y = 70
  block("用 " + timeline.length + " 周完成一次最小验证", 18)
  block("预计成果　" + d.deliverable, 11)
  block("试做范围　" + draft.scope, 10.3, muted)
  for (const [i, step] of timeline.entries()) {
    const rows =
      pdf.wrap(step.task, 10.3, inner - 78).length + pdf.wrap(step.proof, 9.4, inner - 78).length
    if (y + rows * 16 + 22 > 750) {
      page = pdf.page("分周行动清单 · 续")
      y = 70
    }
    pdf.rule(page, (y += 10))
    pdf.text(page, "第 " + (i + 1) + " 周", margin, y + 18, 10.6, green)
    if (project.progress.includes(i + 1)) pdf.text(page, "已完成", margin, y + 32, 8.8, muted)
    block(step.task, 10.3, ink, 78, 3)
    block("留下　" + step.proof, 9.4, muted, 78, 1)
  }
  if (y > 585) {
    page = pdf.page("导师讨论准备")
    y = 70
  }
  if (draft.scope !== d.scope) block("与导师确认后可扩展　" + d.scope, 10.3, muted)
  heading("遇到困难时")
  block(draft.risk, 10.6)
  block("问导师　" + draft.ask, 10.8, green)
  if (draft.aiUse) block(draft.aiUse, 9.4, muted)
  writingSpace("和导师讨论后补充", ["确定的范围", "还缺的证据", "下一次交什么"])
  return pdf.save()
}

export async function debriefPdf(
  font: Uint8Array,
  catalog: Catalog,
  data: Debrief,
  sample = false,
) {
  const { target } = data
  const pair = pairSchema.parse(data.pair)
  const report = reportSchema.parse(data.report)
  const error = checkReport(pair, report)
  if (error) throw new ExportError(error)
  const active = published(catalog)
  const d = active.directions.find((v) => v.id === target.direction)
  const entry = d?.studio?.choices[target.focus]
  if (
    !d ||
    !entry ||
    entry.title !== target.choice ||
    entry.action !== target.action ||
    !guideFor(d, target.focus)
  )
    throw new ExportError("方向或复盘材料有变更，请先重新核对。")
  const title = target.subject + " · " + entry.title
  const pdf = await paper(font, { title: "试做复盘单 · " + title, assisted: target.aided, sample })
  const page = pdf.page("试做复盘单")
  const heading = pdf.wrap(title, 19, inner)
  heading.forEach((v, i) => pdf.text(page, v, margin, 92 + 27 * i, 19))
  let top = 118 + 27 * (heading.length - 1)
  for (const v of pdf.wrap(entry.question, 11, inner)) {
    pdf.text(page, v, margin, top, 11, muted)
    top += 16
  }
  top += 6
  const labels = reportLabels(pair)
  const sources = d.workIds
    .map((id) => active.works.find((w) => w.id === id)!)
    .map((w) => ({
      w,
      lines: pdf.wrap("《" + w.original + "》  /  " + credit(w), 9.3, inner - 60),
    }))
  const sourceHeight = sources.reduce((v, row) => v + row.lines.length * 14 + 6, 45)
  const labelsWidth = 104
  const room = 773 - top - sourceHeight - 94
  function layout(size: number) {
    const rows = reportFields.map((k) => ({
      k,
      lines: pdf.wrap(cleanLine(report[k]), size, inner - labelsWidth),
    }))
    const stride = size * 1.53
    const padding = (room - rows.reduce((y, row) => y + stride * row.lines.length, 0)) / rows.length
    return { rows, stride, padding, size }
  }
  const fit = [12.5, 12, 11.4, 10.8, 10.2, 9.8].map(layout).find((x) => x.padding >= 10)
  if (!fit) throw new ExportError("复盘内容太长，无法排入一页。请缩短较长的摘要。")
  const { rows, size, padding, stride } = fit
  let y = top
  for (const { k, lines } of rows) {
    const question = k === "ask"
    pdf.rule(page, y, question ? 1 : 0.65, question ? ink : undefined)
    const baseline = y + padding / 2 + size * 1.06
    pdf.text(page, labels[k], margin, baseline, 10.3, question ? green : muted)
    lines.forEach((text, i) =>
      pdf.text(
        page,
        text,
        margin + labelsWidth,
        baseline + i * stride,
        size,
        question ? green : ink,
      ),
    )
    y += padding + stride * lines.length
  }
  pdf.rule(page, y, 1, ink)
  pdf.text(page, "导师建议与下一次要交的材料", margin, y + 22, 11)
  pdf.right(page, "讨论后填写", width - margin, y + 22, 9.2)
  pdf.rule(page, y + 50)
  pdf.rule(page, y + 79)
  y += 94
  pdf.text(page, "参考原作", margin, y + 12, 10.5)
  pdf.right(
    page,
    sample ? "虚构试做，仅作填写示范" : "以上为学生自述，原作仅供查阅",
    width - margin,
    y + 12,
    9.1,
  )
  y += 31
  for (const { w, lines } of sources) {
    lines.forEach((s, i) => pdf.text(page, s, margin, y + i * 14, 9.3, muted))
    pdf.right(page, originalLabel(w) + " ↗", width - margin, y, 9.2, green)
    pdf.link(page, w.url, margin, y - 10, inner, lines.length * 14 + 4)
    y += lines.length * 14 + 6
  }
  return pdf.save()
}
