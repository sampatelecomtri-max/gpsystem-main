import type { NextConfig } from "next"
const nextConfig = {


  reactStrictMode: true,
  transpilePackages: ["@pdfme/generator", "@pdfme/common", "@pdfme/schemas"],
  turbopack: {},
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "utfs.io",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "Kushmandigpbuscket.s3.us-east-2.amazonaws.com",
        pathname: "**",
      },
    ],
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75, 80],
  },
  webpack: (config: { resolve: { fallback: { fs: boolean; }; }; }, { }: any) => {
    config.resolve.fallback = { fs: false }
    return config
  },
};

export default nextConfig;
