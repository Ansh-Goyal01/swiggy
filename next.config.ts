import type { NextConfig } from "next";
export default {
  devIndicators: false,
  images: {
    deviceSizes: [384, 480, 540, 640, 750, 828, 1080, 1200, 1440],
    remotePatterns: [
      { protocol: "https", hostname: "media-assets.swiggy.com" },
      { protocol: "https", hostname: "**.swiggy.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
} satisfies NextConfig;
