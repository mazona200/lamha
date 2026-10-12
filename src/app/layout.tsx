import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { BRAND } from "@/lib/config";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: { default: `${BRAND.name} — ad reporting for agencies`, template: `%s · ${BRAND.name}` },
  description: "Every client's Meta, Google, TikTok and Snapchat ads in one dashboard. Automatic daily sync, client logins, any currency.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
