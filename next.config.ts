import assetReplacements from "./scripts/asset-replacements.json";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 14400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        port: "",
        pathname: "/**",
      },
    ],
  },
  async redirects() {
    return Object.entries(assetReplacements).map(([source,destination])=>({source,destination,permanent:true}));
  },
  async headers() {
    const supplementsUrl = process.env.FACULTY_EVALUATION_SUPABASE_URL;
    const parsed = supplementsUrl && URL.canParse(supplementsUrl) ? new URL(supplementsUrl) : null;
    const supplementsOrigin = process.env.FACULTY_EVALUATION_ENABLED !== "0" && parsed?.protocol === "https:" ? ` ${parsed.origin}` : "";
    const contentSecurityPolicy = [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
      "script-src-attr 'none'",
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.supabase.co",
      `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com${supplementsOrigin}`,
      "frame-src 'self' blob: https://www.google.com https://maps.google.com https://challenges.cloudflare.com",
      "media-src 'self' blob: https://*.supabase.co",
      "font-src 'self' data:",
      "upgrade-insecure-requests",
    ].join("; ");

    const privateHeaders = [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "Netlify-CDN-Cache-Control", value: "no-store" },
      { key: "Pragma", value: "no-cache" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
    ];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Download-Options", value: "noopen" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
        ],
      },
      ...[
        "/:locale/admin/:path*",
        "/:locale/teacher/:path*",
        "/:locale/student/:path*",
        "/:locale/faculty-ranking/teacher/:path*",
        "/:locale/faculty-ranking/manage/:path*",
        "/:locale/supplement-portal/:path*",
        "/:locale/accreditation/:path*",
        "/api/admin/:path*",
        "/api/student/:path*",
        "/api/teacher/:path*",
        "/api/accreditation/:path*",
        "/api/faculty-ranking/auth/:path*",
        "/api/public-appeals/track",
      ].map(source => ({ source, headers: privateHeaders })),
    ];
  },
};

export default withNextIntl(nextConfig);
