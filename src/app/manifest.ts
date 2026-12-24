import type { MetadataRoute } from "next";

export const brandColour = "#f7f7f9";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Year 8 Learning Adventure",
    short_name: "Learning Adventure",
    description: "Curriculum-aligned learning for Year 8 students in England.",
    lang: "en-GB",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: brandColour,
    theme_color: brandColour,
    categories: ["education"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
