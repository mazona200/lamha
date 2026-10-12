import type { Metadata } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans, Inter, Space_Grotesk } from "next/font/google";
import { BRAND } from "@/lib/config";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
// Alternative fonts a workspace or person can pick (only downloaded when used).
const inter = Inter({ subsets: ["latin"], variable: "--ff-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--ff-grotesk" });
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--ff-plex" });

export const metadata: Metadata = {
  title: { default: `${BRAND.name} — ad reporting for agencies`, template: `%s · ${BRAND.name}` },
  description: "Every client's Meta, Google, TikTok and Snapchat ads in one dashboard. Automatic daily sync, client logins, any currency.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${inter.variable} ${grotesk.variable} ${plex.variable}`}>
      <body>{children}</body>
    </html>
  );
}
