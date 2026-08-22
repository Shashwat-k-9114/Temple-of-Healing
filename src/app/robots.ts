import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.AUTH_URL ?? "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/library", "/about"],
        disallow: ["/dashboard", "/journal", "/readings", "/settings", "/admin", "/recommendations", "/api"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
