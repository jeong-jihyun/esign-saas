import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false, turbopack: { root: import.meta.dirname },
  serverExternalPackages: ["subset-font", "harfbuzzjs"],
  outputFileTracingIncludes: { "/api/seal": ["./node_modules/harfbuzzjs/**/*.wasm", "./node_modules/pretendard/dist/public/static/alternative/Pretendard-Regular.ttf", "./node_modules/pretendard/dist/public/static/alternative/Pretendard-Bold.ttf"] },
  headers: async () => [{ source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] }],
};
export default config;
