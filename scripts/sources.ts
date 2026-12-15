import { localCatalog } from "../web/lib/catalog"
import { sourceEntry } from "../web/lib/model"
import { checkLink } from "./link-check"
async function inspect() {
  let review = 0
  const shortcuts = localCatalog.works.flatMap((w) => {
    const entry = sourceEntry(w)
    return entry && w.record === "repository" ? [{ id: w.id + "-entry", url: entry.href }] : []
  })
  // PDF fragments refer to the same HTTP resource. Check page numbers manually.
  for (const item of [...localCatalog.works, ...localCatalog.industries, ...shortcuts]) {
    const check = await checkLink(item.url)
    console.log([item.id, check.state, check.detail, item.url].join("\t"))
    if (check.state !== "reachable") review++
  }
  console.log("需人工复核", review, "项。未更改收录状态。HTTP 可访问性不代表原作身份或授权。")
  if (review > 0) process.exitCode = 2
}
inspect().catch(() => {
  console.error("检查中断，请检查目录格式。")
  process.exitCode = 1
})
