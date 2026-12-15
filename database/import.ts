import { pool, localCatalog } from "../web/lib/catalog"
import { applyCatalog, history, restoreCatalog, type Query } from "./store"
async function run() {
  const [op, hash] = process.argv.slice(2)
  if (op && !["--if-empty", "--history", "--restore"].includes(op)) throw Error("未知命令")
  const db = pool()
  const conn = await db.connect()
  try {
    const sql: Query = (text, params) => conn.query(text, params)
    if (op === "--history") {
      console.table(await history(sql))
      return
    }
    const release =
      op === "--restore"
        ? await restoreCatalog(sql, hash ?? "")
        : await applyCatalog(sql, localCatalog, op === "--if-empty")
    console.log("当前作品版本", release.hash)
  } finally {
    conn.release()
    await db.end()
  }
}
run().catch((e) => {
  console.error("目录未发布", e instanceof Error ? e.message : "请检查连接和内容")
  process.exitCode = 1
})
