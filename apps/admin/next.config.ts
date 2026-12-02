import type { NextConfig } from "next";
// externalDir lets the panel import shared code from packages/shared (e.g. the cancellation policy).
const config: NextConfig = { output: "standalone", experimental: { externalDir: true } };
export default config;
