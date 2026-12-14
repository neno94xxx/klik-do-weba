import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope/wght.css";
import "./globals.css";

const title = "Klik do weba | Izrada web-stranica i digitalizacija poslovanja";
const description =
  "Klik do weba, samostalni projekt Nedjeljka Miloslavića iz Dubrovnika. Izrada web-stranica, SEO optimizacija, automatizacija i digitalna komunikacija.";

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.SITE_URL || (vercelHost ? `https://${vercelHost}` : undefined);

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl || "http://localhost:3000"),
  title,
  description,
  alternates: siteUrl ? { canonical: "/" } : undefined,
  icons: { icon: "/favicon.png" },
  openGraph: {
    title,
    description,
    siteName: "Klik do weba",
    locale: "hr_HR",
    type: "website",
    url: siteUrl ? "/" : undefined,
    images: [
      {
        url: "/klik-do-weba-og.jpg",
        width: 1200,
        height: 630,
        alt: "Prikaz dizajna web-stranice na zaslonu prijenosnog računala",
      },
    ],
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="hr" id="pocetna">
      <body>{children}</body>
    </html>
  );
}
