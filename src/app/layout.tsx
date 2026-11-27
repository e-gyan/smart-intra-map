import type { Metadata } from "next";
import { APP_META } from "@/lib/version";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_META.name} — ${APP_META.tagline}`,
  description:
    "Smart intra-city routing for Accra, Ghana with Google Maps, road-type intelligence, surface awareness, and GhanaPostGPS support.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
