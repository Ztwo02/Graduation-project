import type { NextConfig } from "next"
import { resolve } from "node:path"

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  outputFileTracingRoot: resolve(__dirname, ".."),
  serverExternalPackages: ["pg", "@openai/agents-core", "@openai/agents-openai", "openai"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "microphone=(), camera=(), geolocation=()" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ]
  },
}
export default config
