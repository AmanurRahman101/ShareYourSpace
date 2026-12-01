import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["@libsql/client"],
  outputFileTracingIncludes: {
    "/**/*": ["./data/**/*"],
    "/api/**/*": ["./data/**/*"],
  },
};

export default nextConfig;
