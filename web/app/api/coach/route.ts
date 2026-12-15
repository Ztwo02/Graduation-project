import { makeCoachHandler } from "@/lib/coach-handler"
import { getCatalog } from "@/lib/catalog"
import { environmentOptions } from "@/lib/provider"
export const runtime = "nodejs"
export async function POST(request: Request) {
  return makeCoachHandler(getCatalog, environmentOptions())(request)
}
