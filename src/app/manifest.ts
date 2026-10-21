import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/config";

// Makes the dashboard installable (home-screen icon, full-screen launch).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: BRAND.name,
    short_name: BRAND.name.length > 12 ? "Dashboard" : BRAND.name,
    description: "Every client's ads in one dashboard.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#07080d",
    theme_color: "#07080d",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Overview", url: "/app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Clients", url: "/app/clients", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "War room", url: "/war", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Office TV", url: "/tv", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
