import { PDFDocument, PDFName, PDFString, PDFArray, PDFPage, rgb } from "pdf-lib"
import fontkit from "@pdf-lib/fontkit"
import { creditFor, type Assistance } from "./services"
import { ExportError } from "./pdf-validate"

export const width = 595.28,
  height = 841.89,
  margin = 42,
  inner = width - 2 * margin
export const ink = rgb(0.09, 0.11, 0.09),
  muted = rgb(0.31, 0.34, 0.3),
  green = rgb(0.2, 0.32, 0.09)
const lime = rgb(0.8, 0.97, 0.3),
  light = rgb(0.88, 0.9, 0.86)
const date = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date())
export interface Identity {
  title: string
  assisted: Assistance
  sample?: boolean
}
export async function paper(ttf: Uint8Array, identity: Identity) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const font = await doc.embedFont(ttf, { subset: true, customName: "GradCompassSC" })
  doc.setTitle(identity.title)
  doc.setAuthor(identity.sample ? "毕设指南针演示样本" : "个人选题工作台")
  doc.setCreator("GradCompass")
  doc.setProducer("GradCompass · pdf-lib")
  const ai = identity.assisted
    ? creditFor(identity.assisted) + " 曾辅助选题或复盘，内容需本人核对。"
    : "请按实际情况披露 AI 使用。"
  doc.setSubject((identity.sample ? "演示样本。" : "") + "选题讨论材料。" + ai)
  doc.setKeywords(["毕业设计", "讨论材料", identity.assisted ? "AI 辅助" : "个人整理"])
  doc.setLanguage("zh-CN")
  const supported = new Set(font.getCharacterSet())
  const advances = new Map<string, number>()
  const measure = (s: string, size: number) => font.widthOfTextAtSize(s, size)
  const glyphWidth = (s: string, size: number) => {
    if (!advances.has(s)) advances.set(s, measure(s, 1))
    return advances.get(s)! * size
  }
  function clean(text: string) {
    const s = text.normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, "  ").trim()
    const bad = Array.from(s).find((ch) => ch !== "\n" && !supported.has(ch.codePointAt(0)!))
    if (bad) throw new ExportError("导出字体不支持字符「" + bad + "」，请替换后重试。原文已保留。")
    return s
  }
  function wrap(text: string, size: number, maxWidth: number) {
    const lines: string[] = []
    for (const paragraph of clean(text).split("\n")) {
      let current = "",
        widthUsed = 0
      // Preserve Chinese paragraph breaks and keep short Latin words together.
      for (const token of paragraph.match(/[a-zA-Z0-9_.@%+-]+|./gu) ?? []) {
        const tw = Array.from(token).reduce((sum, ch) => sum + glyphWidth(ch, size), 0)
        if (token.length > 1 && tw < maxWidth * 0.75 && current && widthUsed + tw > maxWidth - 1) {
          lines.push(current.trimEnd())
          current = ""
          widthUsed = 0
        }
        for (const c of token) {
          const w = glyphWidth(c, size)
          if (current && widthUsed + w > maxWidth - 1) {
            const keep = Array.from(current)
            const spare =
              /^[，。；：、？！》）」】”’％,.?!]/u.test(c) || /[《（「【“‘]$/u.test(current)
                ? keep.pop()!
                : ""
            lines.push(keep.join("").trimEnd())
            current = spare
            widthUsed = spare ? glyphWidth(spare, size) : 0
          }
          if (c === " " && !current) continue
          current += c
          widthUsed += w
        }
      }
      lines.push(current.trimEnd())
    }
    return lines
  }
  function text(p: PDFPage, str: string, x: number, y: number, size: number, color = ink) {
    if (!str) return
    p.drawText(clean(str), { x, y: height - y, size, font, color })
  }
  function right(p: PDFPage, str: string, x: number, y: number, size: number, color = muted) {
    text(p, str, x - measure(str, size), y, size, color)
  }
  function rule(p: PDFPage, y: number, thickness = 0.6, color = light) {
    p.drawLine({
      start: { x: margin, y: height - y },
      end: { x: width - margin, y: height - y },
      color,
      thickness,
    })
  }
  function link(p: PDFPage, url: string, x: number, y: number, w: number, h: number) {
    if (new URL(url).protocol !== "https:") throw new ExportError("原作链接暂时无法验证。")
    const item = doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [x, height - y - h, x + w, height - y],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(new URL(url).href) },
    })
    const existing = p.node.lookupMaybe(PDFName.of("Annots"), PDFArray) ?? doc.context.obj([])
    existing.push(doc.context.register(item))
    p.node.set(PDFName.of("Annots"), existing)
  }
  function page(label: string) {
    const p = doc.addPage([width, height])
    p.drawCircle({ x: margin + 7, y: height - 37, size: 7.2, color: ink })
    p.drawSvgPath("M 2.9,11.1 L 5.3,5.3 L 11.1,2.9 L 8.7,8.7 Z", {
      x: margin,
      y: height - 30,
      color: lime,
    })
    text(p, "毕设指南针", margin + 20, 41, 10.3)
    text(p, "/   " + label, margin + 86, 41, 10.3, muted)
    right(p, (identity.sample ? "演示样本     " : "") + date(), width - margin, 41, 9.3)
    rule(p, 56, 1.1, ink)
    return p
  }
  async function save() {
    const pages = doc.getPages()
    for (const [idx, p] of pages.entries()) {
      rule(p, 790)
      text(p, "用于开题前讨论。" + ai, margin, 807, 8.7, muted)
      right(p, idx + 1 + " / " + pages.length, width - margin, 807, 9.4)
    }
    return doc.save()
  }
  return { page, text, wrap, measure, rule, right, link, save, clean }
}
