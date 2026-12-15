import { Agent, Runner, type JsonSchemaDefinition } from "@openai/agents-core"
import { OpenAIResponsesModel } from "@openai/agents-openai"
import OpenAI from "openai"
import type { ModelOptions } from "./provider"

// One user-approved action, one constrained turn. No sessions, hosted tools,
// agent traces or automatic retries. Never read a base URL from the browser.
export async function runAdvisor(
  options: ModelOptions,
  model: string,
  instructions: string,
  input: string,
  outputType: JsonSchemaDefinition,
  signal: AbortSignal,
) {
  const client = new OpenAI({
    apiKey: options.key,
    baseURL: "https://api.openai.com/v1",
    maxRetries: 0,
    timeout: options.timeout,
    logLevel: "off",
    fetch: (url, init) => {
      if (
        String(url) !== "https://api.openai.com/v1/responses" ||
        typeof init?.body !== "string" ||
        Buffer.byteLength(init.body) > 16000
      )
        throw Error("无效的选题请求")
      return options.fetcher(url, { ...init, cache: "no-store", redirect: "error" })
    },
  })
  const agent = new Agent({
    name: "GradCompass",
    instructions,
    model: new OpenAIResponsesModel(client, model),
    modelSettings: {
      store: false,
      maxTokens: 1200,
      retry: { maxRetries: 0 },
      ...(model.startsWith("gpt-5") ? { reasoning: { effort: "low" as const } } : {}),
    },
    outputType,
  })
  const runner = new Runner({ tracingDisabled: true })
  const result = await runner.run(agent, input, { signal, maxTurns: 1 })
  const usage = result.rawResponses[0]?.usage
  const value: unknown = result.finalOutput
  if (!value || typeof value !== "object" || JSON.stringify(value).length > 4500)
    throw new SyntaxError()
  return { value, usage }
}
