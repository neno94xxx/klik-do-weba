import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  devIndicators: false,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // On Windows, threads allow builds under restricted child-process permissions.
    ...(process.platform === "win32" ? { workerThreads: true, useTypeScriptCli: false } : {}),
  },
};

export default nextConfig;
