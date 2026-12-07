import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/api/business/pdf/*": ["./assets/fonts/**/*"] },
};
export default config;
