/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // UI clone: no remote image optimization pipeline; all assets local.
    unoptimized: true,
  },
  // react-pdf's pdfjs build optionally requires the Node-only `canvas`
  // native module — alias it off so the client bundle never resolves it
  // (browser builds use the canvas API directly).
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  // Zero rewrites/redirects — all data flows through src/mocks/* (Zero Backend Rule).
};

export default nextConfig;
