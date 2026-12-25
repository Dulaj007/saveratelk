import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SITE } from "@/lib/site";
import "./globals.css";

const text = Instrument_Sans({ subsets: ["latin"], variable: "--font-text" });
const engraved = Bodoni_Moda({ subsets: ["latin"], variable: "--font-engraved" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} · Fixed deposit rates in Sri Lanka`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { siteName: SITE.name, type: "website", locale: "en_LK" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f3f7f1", colorScheme: "light" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-LK" className={`${text.variable} ${engraved.variable}`}>
      <body>{children}</body>
    </html>
  );
}
