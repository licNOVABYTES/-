import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  env: {
    API_BASE_URL: process.env.API_BASE_URL || "http://localhost/api",
    AI_BASE_URL: process.env.AI_BASE_URL || "http://localhost/ai",
  },
};

export default nextConfig;
