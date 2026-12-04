"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clearTokens, getAccessToken } from "@/lib/api";

export default function SiteHeader() {
  const [signedIn, setSignedIn] = useState(false);
  const router = useRouter();
  useEffect(() => setSignedIn(Boolean(getAccessToken())), []);
  function signOut() {
    clearTokens();
    setSignedIn(false);
    router.push("/");
  }
  return <header className="site-header"><div className="nav-wrap">
    <Link className="brand" href="/"><span className="brand-mark">L</span><span>Learn<span className="brand-accent">Live</span></span></Link>
    <nav className="nav-links" aria-label="Main navigation">
      <Link href="/courses">Explore classes</Link>
      <Link href="/lecturer/apply">Teach with us</Link>
      {signedIn ? <><Link href="/dashboard">My learning</Link><button className="nav-signout" onClick={signOut}>Sign out</button></> : <><Link href="/login">Log in</Link><Link className="button button-small" href="/register">Get started</Link></>}
    </nav>
  </div></header>;
}
