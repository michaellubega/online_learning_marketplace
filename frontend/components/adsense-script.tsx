"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

// Streaming screens must never load the AdSense library, so auto ads cannot
// appear over the classroom, guest join flow, or the mobile live experience.
const STREAMING_PREFIXES = ["/classroom", "/join", "/mobile"];

export default function AdSenseScript() {
  const pathname = usePathname() || "/";
  if (STREAMING_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return null;
  }

  return (
    <Script
      id="livelearn-adsense"
      async
      strategy="afterInteractive"
      src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1484637934446516"
      crossOrigin="anonymous"
    />
  );
}
