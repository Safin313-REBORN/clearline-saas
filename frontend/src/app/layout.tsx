import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import "./globals.css";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://clearline-saas-blush.vercel.app"
).replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "./",
  },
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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-canvas text-ink-primary font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
