import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  reactCompiler: true,
  turbopack: {
    root: path.join(__dirname, "..", ".."), // pnpm-workspace.yaml
  },
  async rewrites() {
    return [
      { source: "/@:username", destination: "/u/:username" },
      { source: "/@:username/:list", destination: "/u/:username/:list" },
    ];
  },
};

export default nextConfig;
