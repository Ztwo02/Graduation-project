import { createQuota, type ModelOptions } from "../../web/lib/provider"

export function responseFromOpenAI(value: unknown) {
  return Response.json({
    id: "resp_test",
    object: "response",
    created_at: 1,
    status: "completed",
    model: "gpt-5-mini",
    output: [
      {
        id: "msg_test",
        type: "message",
        status: "completed",
        role: "assistant",
        content: [{ type: "output_text", text: JSON.stringify(value), annotations: [] }],
      },
    ],
    usage: {
      input_tokens: 87,
      output_tokens: 23,
      total_tokens: 110,
      input_tokens_details: { cached_tokens: 0 },
      output_tokens_details: { reasoning_tokens: 0 },
    },
  })
}

export const agentOptions = (fetcher: typeof fetch): ModelOptions => ({
  service: "openai",
  key: "local-test-value",
  timeout: 8000,
  quota: createQuota({ daily: 5, monthly: 10 }),
  fetcher,
})
