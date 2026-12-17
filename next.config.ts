import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    // Cloudflare no tiene `sharp`; se sirven los originales.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lds-img.finalfantasyxiv.com",
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "34mb",
    },
    proxyClientMaxBodySize: "34mb",
  },
  async redirects() {
    return [
      /* Rutas viejas de plantilla: los libros viven en /libros/<slug>. */
      { source: "/details-product", destination: "/libros", permanent: true },
      {
        source: "/details-product/:slug",
        destination: "/libros/:slug",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      /* Navegadores y clientes viejos piden /favicon.ico por defecto. */
      { source: "/favicon.ico", destination: "/api/favicon" },
    ];
  },
  async headers() {
    return [
      {
        source: "/fonts/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/media/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/assets/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

initOpenNextCloudflareForDev();
