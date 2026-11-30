import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SITE } from "@/lib/site";
import { restoreTheme, themeColors } from "@/lib/theme";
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

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: themeColors.light },
    { media: "(prefers-color-scheme: dark)", color: themeColors.dark },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script in the head may add the theme before React looks at this element
    <html lang="en-LK" className={`${text.variable} ${engraved.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreTheme }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
