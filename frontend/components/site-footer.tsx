"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAccessToken } from "@/lib/api";
import { Icon } from "@/components/ll-icons";

export default function SiteFooter() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(Boolean(getAccessToken())), []);
  return (
    <footer className="ll-site-footer">
      <div className="ll-container ll-footer-inner">
        <div className="ll-footer-brand">
          <span className="ll-brand-mark" aria-hidden="true" style={{ width: 30, height: 30 }}>
            <Icon name="book" size={17} />
          </span>
          <span className="ll-brand-name" style={{ fontSize: "1rem" }}>LiveLearn</span>
          <span className="ll-footer-copy">· Live classes. Expert teachers.</span>
        </div>
        <nav aria-label="Footer" className="ll-footer-links">
          <Link href="/live-lessons">Live lessons</Link>
          {!signedIn && <Link href="/login">Sign in</Link>}
          <Link href="/privacy-policy">Privacy</Link>
          <Link href="/terms-of-service">Terms</Link>
          <Link href="/delete-account">Delete account</Link>
        </nav>
        <small className="ll-footer-copy">© {new Date().getFullYear()} LiveLearn.</small>
      </div>
    </footer>
  );
}
