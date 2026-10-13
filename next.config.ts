import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Render metadata in <head> for every browser instead of streaming it into
  // <body>: Chrome only reads the web-app manifest link from <head>, which the
  // installable app depends on.
  htmlLimitedBots: /.*/,
};

export default nextConfig;
