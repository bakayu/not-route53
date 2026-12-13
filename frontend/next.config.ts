import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import type { NextConfig } from "next";

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) {
    return { output: "standalone" };
  }

  const apiOrigin = new URL(
    process.env.ROUTE53_API_ORIGIN ?? "http://127.0.0.1:8000",
  ).origin;

  return {
    async rewrites() {
      return [
        {
          source: "/health",
          destination: `${apiOrigin}/health`,
        },
        {
          source: "/api/:path*",
          destination: `${apiOrigin}/api/:path*`,
        },
      ];
    },
  };
}
