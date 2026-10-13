import type { Metadata, Viewport } from "next";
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
  applicationName: BRAND.name,
  // Full-screen launch from the iPhone home screen.
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // draw under the notch; safe-area padding is in globals.css
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#07080d" },
    { media: "(prefers-color-scheme: light)", color: "#f3f4f9" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${inter.variable} ${grotesk.variable} ${plex.variable}`}>
      <body>{children}</body>
    </html>
  );
}
