import type { Metadata } from "next";
import "./globals.css";
import SessionActivity from "@/components/session-activity";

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
      "Discover live online classes led by experienced teachers. Build skills, ask questions and learn with purpose.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: [{ url: "/favicon.svg?v=green-20261206", type: "image/svg+xml" }, { url: "/favicon.svg?v=green-20261206", sizes: "any" }],
    shortcut: ["/favicon.svg?v=green-20261206"],
    apple: [{ url: "/favicon.svg?v=green-20261206", type: "image/svg+xml" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SessionActivity />
        {children}
      </body>
    </html>
  );
}
