import type { NextConfig } from "next";

const config: NextConfig = {
  // Keeps the dev server from writing files into the project
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  // Addresses of the first version of the site, which had everything on one page
  redirects: async () => [
    { source: "/", has: [{ type: "query", key: "tab", value: "about" }], destination: "/about", permanent: true },
    { source: "/", has: [{ type: "query", key: "tab" }], missing: [{ type: "query", key: "amount" }], destination: "/#main", permanent: false },
  ],
};

export default config;
