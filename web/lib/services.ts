export const serviceNames = { openai: "OpenAI", qwen: "千问" } as const
export type Service = keyof typeof serviceNames

export function recipient(service: Service) {
  return service === "openai" ? "OpenAI API" : "阿里云百炼北京区的千问模型"
}

// A v0.3.0 boolean is a historical Qwen selection, never evidence of an OpenAI call.
export type Assistance = boolean | "千问" | "OpenAI" | "千问和 OpenAI"
export function creditFor(aid: Assistance) {
  return aid === true ? serviceNames.qwen : aid || ""
}
export function combined(a: Assistance, b: Assistance): Assistance {
  if (!a || !b || creditFor(a) === creditFor(b)) return a || b
  return "千问和 OpenAI"
}
