import type { NextConfig } from "next";

/**
 * Baseline security headers applied to every response.
 *
 * The CSP here is pragmatic rather than a fully strict nonce-based policy:
 * `script-src`/`style-src` include 'unsafe-inline' because (a) Next.js's own
 * dev-mode HMR bootstrap and (b) a handful of inline `style={{...}}` values
 * we set directly (progress bar width, image object-position) rely on it.
 * A nonce-based strict CSP is a reasonable future tightening, but every
 * other directive here is locked down: no plugins/objects, no framing,
 * no foreign form targets, no base-tag hijacking, and images/fonts/connect
 * are restricted to same-origin plus the data: scheme our own inline SVGs
 * and small assets use.
 */
// React/Next's dev-mode HMR and debugging tooling use eval() for better stack
// traces — never in production (React's own runtime guarantees this) — so
// 'unsafe-eval' is added to script-src only outside production, keeping the
// production policy tighter.
const isDev = process.env.NODE_ENV !== "production";

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self'",
  "worker-src 'self' blob:",
].join("; ");

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Content-Security-Policy", value: CSP },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
