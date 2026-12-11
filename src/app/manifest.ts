import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Temple of Healing",
    short_name: "Temple",
    description: "Return to yourself.",
    start_url: "/today",
    display: "standalone",
    background_color: "#f3eee4",
    theme_color: "#151e19",
    orientation: "portrait",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
    categories: ["health", "lifestyle", "education"],
  };
}
