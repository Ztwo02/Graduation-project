const allowed = new Set([
  "art.jzxy.edu.cn",
  "ysfy.situ.edu.cn",
  "www.htu.edu.cn",
  "github.com",
  "bsart.jxue.edu.cn",
  "tas.nankai.edu.cn",
  "art.hutb.edu.cn",
  "ms.lzu.edu.cn",
  "show.usst.edu.cn",
  "www.theseus.fi",
  "www.dpm.org.cn",
  "help.jd.com",
  "gis.ustc.edu.cn",
  "sdsm.sandau.edu.cn",
  "essay.utwente.nl",
  "idms.mu.edu.ph",
])
export type Check = { state: "blocked" | "reachable" | "review"; detail: string }
export async function checkLink(url: string, get: typeof fetch = fetch): Promise<Check> {
  const target = new URL(url)
  if (
    target.protocol !== "https:" ||
    target.username ||
    target.password ||
    target.port ||
    !allowed.has(target.hostname)
  )
    return { state: "blocked", detail: "域名尚未登记，需核验" }
  target.hash = ""
  try {
    // Request a preview only. Discard the body even if a server ignores Range.
    const response = await get(target, {
      method: "GET",
      redirect: "manual",
      headers: {
        Range: "bytes=0-32767",
        "User-Agent": "GradCompass/0.3 (academic citation link check)",
      },
      signal: AbortSignal.timeout(25000),
    })
    const reader = response.body?.getReader()
    let preview = ""
    if (reader) {
      try {
        const decoder = new TextDecoder()
        while (preview.length < 32768) {
          const { value, done } = await reader.read()
          if (done) break
          preview += decoder.decode(value.slice(0, 32768 - preview.length), { stream: true })
          if (preview.startsWith("%PDF-")) break
        }
      } finally {
        await reader.cancel()
      }
    }
    if (
      response.ok &&
      /<title[^>]*>[^<]*(security verification|access denied|just a moment|captcha|安全验证|404|页面不存在)/i.test(
        preview,
      )
    )
      return { state: "review", detail: "验证页或错误页" }
    if (
      response.ok &&
      target.pathname.toLowerCase().endsWith(".pdf") &&
      !preview.startsWith("%PDF-")
    )
      return { state: "review", detail: "非预期 PDF" }
    return { state: response.ok ? "reachable" : "review", detail: "HTTP " + response.status }
  } catch (e) {
    const name = e instanceof Error ? e.name : "unknown"
    return { state: "review", detail: name === "TimeoutError" ? "超时" : "网络或证书错误" }
  }
}
