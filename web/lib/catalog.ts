import { Pool } from "pg"
import { createHash } from "node:crypto"
import { cache } from "react"
import { getActive } from "../../database/store"
import works from "../../content/works.json"
import directions from "../../content/directions.json"
import industries from "../../content/industries.json"
import { parseCatalog, published, type Catalog } from "./model"

export const localCatalog = parseCatalog({ works, directions, industries })
let db: Pool | undefined
export function pool() {
  if (!process.env.DATABASE_URL) throw Error("需要配置 DATABASE_URL")
  if (db) return db
  db = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 4500,
  })
  // An idle connection can be closed by a restart outside any query's catch block.
  // pg discards it. Never log the driver error or connection details here.
  db.on("error", () => {
    console.warn("作品库连接已断开，下次请求时将重新连接。")
  })
  return db
}
export function catalogRevision(data: Catalog) {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex")
}
// Reuse a single snapshot within one server render (layout, metadata, detail).
export const getCatalog = cache(async function getCatalog(): Promise<Catalog> {
  if (!process.env.DATABASE_URL) return published(localCatalog)
  // Do not fall back to a stale dataset when a curator pauses a work.
  return getActive((sql, args) => pool().query(sql, args))
})
