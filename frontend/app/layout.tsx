import type { Metadata } from "next";
import "./globals.css";
import "./green.css";
import SessionActivity from "@/components/session-activity";
import AdSenseScript from "@/components/adsense-script";

const siteUrl = "https://learn.orion13.us";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "LiveLearn — Learn live. Grow together.",
    template: "%s | LiveLearn",
  },
  description:
    "Discover live online classes led by experienced teachers. Ask questions, build practical skills and learn with purpose — wherever you are.",
  applicationName: "LiveLearn",
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "LiveLearn",
    title: "LiveLearn — Learn live. Grow together.",
    description:
      "Discover live online classes led by experienced teachers. Build skills, ask questions and take your next step with LiveLearn.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "LiveLearn — live online learning. Learn live. Grow together.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "LiveLearn — Learn live. Grow together.",
    description:
      "Discover live online classes led by experienced teachers. Ask questions, build skills and take your next step with LiveLearn.",
    images: ["/opengraph-image"],
  },
  other: {
    "google-adsense-account": "ca-pub-1484637934446516",
  },
  icons: {
    icon: [{ url: "/favicon.svg?v=green-20261210", type: "image/svg+xml" }, { url: "/favicon.svg?v=green-20261210", sizes: "any" }],
    shortcut: ["/favicon.svg?v=green-20261210"],
    apple: [{ url: "/favicon.svg?v=green-20261210", type: "image/svg+xml" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500&family=Manrope:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <SessionActivity />
        <AdSenseScript />
        {children}
      </body>
    </html>
  );
}
