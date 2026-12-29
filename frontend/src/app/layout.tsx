import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://clearline-saas.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Clearline — Personal & Household Obligation Ledger",
    template: "%s · Clearline",
  },
  description:
    "Stop losing money to silent renewals and expired warranties. Protect subscriptions, free-trial deadlines, receipts, warranties, and critical documents in an encrypted SaaS ledger.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Clearline",
    title: "Clearline — Personal & Household Obligation Ledger",
    description:
      "Track subscriptions, free-trial cutoffs, product warranties, receipts, and critical document renewals with zero bank credentials.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Clearline — Personal & Household Obligation Ledger",
    description:
      "Track subscriptions, free-trial cutoffs, product warranties, receipts, and critical document renewals.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-canvas text-ink-primary font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
