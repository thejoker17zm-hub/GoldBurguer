import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { getSiteUrl } from "@/lib/site-url";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "Gold Burguer · Hamburgueserías de Badajoz y su provincia";
const description =
  "Mapa colaborativo de hamburgueserías de Badajoz y su provincia: descubre cuáles tienes cerca, consulta sus valoraciones y deja tu reseña.";

export const viewport: Viewport = {
  themeColor: "#1a1815",
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title,
  description,
  keywords: [
    "hamburgueserías",
    "hamburguesas",
    "Badajoz",
    "provincia de Badajoz",
    "mapa",
    "reseñas",
    "opiniones",
    "valoraciones",
  ],
  icons: {
    apple: "/logo-mark.jpg",
  },
  openGraph: {
    title,
    description,
    type: "website",
    locale: "es_ES",
    siteName: "Gold Burguer",
    images: [
      {
        url: "/logo-full.jpg",
        alt: "Gold Burguer · Mapa de hamburgueserías de Badajoz",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/logo-full.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
