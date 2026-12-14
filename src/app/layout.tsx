import type { Metadata, Viewport } from "next";
import { Archivo_Black, Cairo, Cormorant_Garamond, Geist, Geist_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Arabic, Instrument_Serif, Inter, Inter_Tight, JetBrains_Mono, Manrope, Plus_Jakarta_Sans, Space_Grotesk, Space_Mono } from "next/font/google";
import { BRAND } from "@/lib/config";
import { dirOf } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/client";
import { getLang, getT } from "@/lib/i18n/server";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
// Alternative fonts a workspace or person can pick (only downloaded when used).
const inter = Inter({ subsets: ["latin"], variable: "--ff-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--ff-grotesk" });
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--ff-plex" });
// Plex's Arabic companion, so Arabic matches the default Latin face.
const plexAr = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--ff-plex-ar" });
// Template fonts (Studio, Command, Bento, Sahara, Noir, Brutal, Ocean, Swiss).
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--ff-serif" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--ff-jbmono" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--ff-jakarta" });
const cairo = Cairo({ subsets: ["latin", "arabic"], variable: "--ff-cairo" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], variable: "--ff-cormorant" });
const archivo = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--ff-archivo" });
const spacemono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--ff-spacemono" });
const manrope = Manrope({ subsets: ["latin"], variable: "--ff-manrope" });
const intertight = Inter_Tight({ subsets: ["latin"], variable: "--ff-intertight" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: { default: t("{brand} — ad reporting for agencies", { brand: BRAND.name }), template: `%s · ${BRAND.name}` },
    description: t("Every client's Meta, Google, TikTok, Snapchat and Amazon ads in one dashboard. Automatic daily sync, client logins, any currency."),
    applicationName: BRAND.name,
    // Full-screen launch from the iPhone home screen.
    appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "black-translucent" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // draw under the notch; safe-area padding is in globals.css
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#07080d" },
    { media: "(prefers-color-scheme: light)", color: "#f5f7f6" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={dirOf(lang)} className={`${sans.variable} ${mono.variable} ${inter.variable} ${grotesk.variable} ${plex.variable} ${plexAr.variable} ${serif.variable} ${jbmono.variable} ${jakarta.variable} ${cairo.variable} ${cormorant.variable} ${archivo.variable} ${spacemono.variable} ${manrope.variable} ${intertight.variable}`}>
      <body>
        <I18nProvider lang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
