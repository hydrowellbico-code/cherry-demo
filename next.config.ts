import type { NextConfig } from "next";

// Static export for GitHub Pages (served under /cherry-demo/).
const basePath = "/cherry-demo";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
