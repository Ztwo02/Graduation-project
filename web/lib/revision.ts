export type RevisionCheck = "ok" | "changed" | "unknown"

// Compare anonymous snapshots only. A student's draft, search text and filters
// must not be included in this request, even as a referrer.
export async function verifyRevision(
  version: string,
  live: boolean,
  get: typeof fetch = fetch,
): Promise<RevisionCheck> {
  try {
    const response = await get("/api/catalog", {
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(3500),
    })
    if (!response.ok) return "unknown"
    const data = await response.json()
    if (typeof data?.version !== "string" || !/^[0-9a-f]{64}$/.test(data.version)) return "unknown"
    return data.version === version ? "ok" : "changed"
  } catch {
    // Only the bundled local demo has an offline snapshot. Never switch a live
    // PostgreSQL application to the bundled records after a network failure.
    return live ? "unknown" : "ok"
  }
}
export const revisionMessages = {
  changed: "作品库已更新。请刷新作品库后再推荐或导出，本机草稿会保留。",
  unknown: "暂时无法核对来源状态。请稍后重试，本机草稿会保留。",
}
