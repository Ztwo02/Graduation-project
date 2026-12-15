import { catalogRevision, getCatalog } from "../../../lib/catalog"
export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const headers = { "Cache-Control": "private, no-store" }
export async function GET() {
  try {
    return Response.json({ version: catalogRevision(await getCatalog()) }, { headers })
  } catch {
    return Response.json({ error: "作品库暂时不可用" }, { status: 503, headers })
  }
}
