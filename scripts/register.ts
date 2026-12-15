import { writeFile, readFile } from "node:fs/promises"
import { localCatalog } from "../web/lib/catalog"
import {
  published,
  fields,
  sectors,
  recordLabels,
  sourceLabels,
  sourceEntry,
  directionsFor,
  type Catalog,
} from "../web/lib/model"

const esc = (s: string) => s.replaceAll("|", "\\|").replace(/\s*\n\s*/g, " ")
const link = (title: string, url: string) => "[" + esc(title) + "](<" + url + ">)"
export function register(raw: Catalog) {
  const cat = published(raw)
  const universities = cat.works.filter((w) => w.source === "university").length
  const lines = [
    "# 作品与行业资料来源登记表",
    "",
    "根据本地目录生成，运行 `npm run register` 更新。每条链接指向校方、作者或行业网站。作者自述仅表明发布者这样介绍项目。所有选题建议为独立拟定，名称与原题不同时以链接文字所列原题为准。",
    "",
    "共 " +
      cat.works.length +
      " 件作品，包括 " +
      universities +
      " 件高校公开资料、" +
      (cat.works.length - universities) +
      " 件作者自述。编辑另拟 " +
      cat.directions.length +
      " 个选题方向。另列 " +
      cat.industries.length +
      " 个行业观察入口。核对日期只说明查阅时间，不代表持续可访问或已获得转载授权。",
    "",
    "各类型数量按此版本的可展示记录统计。",
    "",
    "| 可查材料 | 件数 |",
    "| --- | --- |",
    ...Object.entries(recordLabels).map(
      ([key, label]) =>
        "| " + label + " | " + cat.works.filter((w) => w.record === key).length + " |",
    ),
  ]
  for (const sector of cat.industries) {
    lines.push(
      "",
      "## " + sectors[sector.id],
      "",
      "| 展览名与方向 | 原题及公开链接 | 作者与机构 | 来源与核对日期 |",
      "| --- | --- | --- | --- |",
    )
    const works = cat.works
      .filter((w) => w.industry === sector.id)
      .sort((a, b) => a.field.localeCompare(b.field))
    for (const w of works) {
      const choices = directionsFor(cat, w)
      const entry = sourceEntry(w)
      lines.push(
        "| " +
          esc(w.title) +
          " · " +
          fields[w.field] +
          "<br>" +
          (choices.length
            ? choices.map((d, i) => String(i + 1) + ". " + esc(d.title)).join("<br>")
            : "暂不推荐") +
          " | " +
          link(w.original, w.url) +
          (entry ? "<br>" + link(entry.label, entry.href) : "") +
          " | " +
          esc([w.author, w.school, w.year].filter(Boolean).join(" · ")) +
          " | " +
          sourceLabels[w.source] +
          " · " +
          recordLabels[w.record] +
          "<br>" +
          w.checkedAt +
          " |",
      )
    }
    lines.push("", "### " + sector.title + "的证据边界", "")
    for (const w of works)
      lines.push(
        "- **" +
          esc(w.title) +
          "** " +
          esc(w.evidence) +
          (w.guide ? " 先看 · " + esc(w.guide.look) + " " + esc(w.guide.boundary) : ""),
      )
    lines.push("", "**行业观察** " + link(sector.name, sector.url) + "。" + esc(sector.sourceNote))
  }
  lines.push(
    "",
    "另见[暂缓收录的线索](held-sources.json)、[内容操作手册](content-ops.md)和[选题建议原始数据](../content/directions.json)。",
    "",
  )
  return lines.join("\n")
}
async function main() {
  const file = "docs/source-register.md"
  const text = register(localCatalog)
  if (process.argv.includes("--check")) {
    if ((await readFile(file, "utf8")) !== text)
      throw Error("来源表已变化，请运行 npm run register 后审阅")
  } else await writeFile(file, text)
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
