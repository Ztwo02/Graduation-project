import { createHash } from "node:crypto"
import { parseCatalog, published, type Catalog } from "../web/lib/model"

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>
const tableHistory = `CREATE TABLE IF NOT EXISTS grad_catalog_history (
 hash text PRIMARY KEY CHECK (length(hash)=64),
 content jsonb NOT NULL,
 inserted_at timestamptz NOT NULL DEFAULT now()
)`
const tableCurrent = `CREATE TABLE IF NOT EXISTS grad_catalog (
 name text PRIMARY KEY CHECK (name='current'),
 hash text NOT NULL REFERENCES grad_catalog_history(hash),
 content jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
)`
const useVersion = `INSERT INTO grad_catalog (name,hash,content)
  VALUES ('current',$1,$2::jsonb) ON CONFLICT(name) DO UPDATE
  SET hash=EXCLUDED.hash,content=EXCLUDED.content,updated_at=now()
  WHERE grad_catalog.hash<>EXCLUDED.hash`
function valid(input: unknown) {
  const parsed = parseCatalog(input)
  if (!parsed.works.length || !parsed.industries.length || !parsed.directions.length)
    throw Error("拒绝用空目录覆盖现有内容")
  const body = JSON.stringify(parsed)
  return { body, hash: createHash("sha256").update(body).digest("hex") }
}
async function transaction<T>(sql: Query, work: () => Promise<T>) {
  await sql("BEGIN")
  try {
    await sql(tableHistory)
    await sql(tableCurrent)
    // This lock serializes publication without blocking readers of the previous release.
    await sql("LOCK TABLE grad_catalog IN SHARE ROW EXCLUSIVE MODE")
    const result = await work()
    await sql("COMMIT")
    return result
  } catch (e) {
    await sql("ROLLBACK")
    throw e
  }
}
async function current(sql: Query) {
  const { rows } = await sql("SELECT hash FROM grad_catalog WHERE name='current'")
  return rows[0] as { hash: string } | undefined
}
export async function applyCatalog(sql: Query, input: unknown, onlyIfEmpty = false) {
  const data = valid(input)
  return transaction(sql, async () => {
    const prior = await current(sql)
    if (onlyIfEmpty && prior) return prior
    await sql(
      "INSERT INTO grad_catalog_history (hash,content) VALUES ($1,$2::jsonb) ON CONFLICT(hash) DO NOTHING",
      [data.hash, data.body],
    )
    await sql(useVersion, [data.hash, data.body])
    return { hash: data.hash }
  })
}
export async function restoreCatalog(sql: Query, hash: string) {
  if (!/^[0-9a-f]{64}$/.test(hash)) throw Error("需要完整版本哈希")
  return transaction(sql, async () => {
    const result = await sql("SELECT content FROM grad_catalog_history WHERE hash=$1", [hash])
    if (!result.rows.length) throw Error("没有这个历史版本")
    const data = valid((result.rows[0] as { content: unknown }).content)
    if (data.hash !== hash) throw Error("版本签名变化，请核对内容后重新导入。")
    await sql(useVersion, [hash, data.body])
    return { hash }
  })
}
export async function history(sql: Query) {
  const { rows } = await sql(
    "SELECT hash,inserted_at FROM grad_catalog_history ORDER BY inserted_at DESC",
  )
  return rows as { hash: string; inserted_at: string }[]
}
export async function getActive(sql: Query): Promise<Catalog> {
  const { rows } = await sql("SELECT content FROM grad_catalog WHERE name='current'")
  if (!rows.length) throw Error("数据库未导入作品，请运行 npm run db:import")
  return published(parseCatalog((rows[0] as { content: unknown }).content))
}
