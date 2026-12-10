"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";
import { Icon } from "@/components/ll-icons";

export default function SiteHeader() {
  const [signedIn, setSignedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const token = Boolean(getAccessToken());
    setSignedIn(token);
    if (token)
      apiRequest<{ email: string; role: string }>("/auth/me/", {}, true)
        .then(current => setIsAdmin(current.role === "admin" || current.email.trim().toLowerCase() === "michaeldieve@gmail.com"))
        .catch(() => {
          setIsAdmin(false);
          setSignedIn(false);
        });
  }, []);

  function signOut() {
    clearTokens();
    setSignedIn(false);
    setIsAdmin(false);
    setMenuOpen(false);
    router.push("/");
  }

  return (
    <header className="ll-site-header">
      <div className="ll-container ll-header-inner">
        <Link className="ll-brand" href="/" aria-label="LiveLearn home">
          <span className="ll-brand-mark" aria-hidden="true">
            <Icon name="book" />
          </span>
          <span className="ll-brand-name">LiveLearn</span>
        </Link>

        <button
          className="ll-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-controls="ll-primary-navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(open => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        <nav
          id="ll-primary-navigation"
          className={`ll-nav${menuOpen ? " is-open" : ""}`}
          aria-label="Main navigation"
        >
          {signedIn ? (
            <>
              <Link onClick={() => setMenuOpen(false)} href="/live-lessons">Live lessons</Link>
              <Link onClick={() => setMenuOpen(false)} href="/dashboard">Workspace</Link>
              <Link onClick={() => setMenuOpen(false)} href="/recordings">Recordings</Link>
              <Link onClick={() => setMenuOpen(false)} href="/profile">My profile</Link>
              {isAdmin && <Link onClick={() => setMenuOpen(false)} href="/admin-dashboard">Admin</Link>}
              <a className="ll-btn ll-btn-secondary ll-btn-sm" href="/downloads/app-release.apk">
                <Icon name="download" />
                <span>Download app</span>
              </a>
              <button className="ll-nav-link ll-nav-signout" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <Link onClick={() => setMenuOpen(false)} href="/courses">Classes</Link>
              <a className="ll-btn ll-btn-ghost ll-btn-sm" href="/downloads/app-release.apk">
                Android app
              </a>
              <Link onClick={() => setMenuOpen(false)} className="ll-btn ll-btn-secondary ll-btn-sm" href="/login">
                Sign in
              </Link>
              <Link onClick={() => setMenuOpen(false)} className="ll-btn ll-btn-primary ll-btn-sm" href="/register">
                Get started
                <Icon name="arrow" />
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
