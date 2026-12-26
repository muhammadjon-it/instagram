import type { MetadataRoute } from "next";

// Бо ин сайтро дар телефон ҳамчун барнома насб кардан мумкин аст (PWA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Instagram",
    short_name: "Instagram",
    start_url: "/",
    display: "standalone",
    background_color: "#0c1014",
    theme_color: "#0c1014",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
