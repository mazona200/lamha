import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans, Instrument_Serif, Inter, JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { BRAND } from "@/lib/config";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
// Alternative fonts a workspace or person can pick (only downloaded when used).
const inter = Inter({ subsets: ["latin"], variable: "--ff-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--ff-grotesk" });
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--ff-plex" });
// Template fonts (Studio, Command, Bento).
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--ff-serif" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--ff-jbmono" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--ff-jakarta" });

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
    <html lang="en" className={`${sans.variable} ${mono.variable} ${inter.variable} ${grotesk.variable} ${plex.variable} ${serif.variable} ${jbmono.variable} ${jakarta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
