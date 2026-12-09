"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAccessToken } from "@/lib/api";
export default function SiteFooter(){
 const [signedIn,setSignedIn]=useState(false);
 useEffect(()=>setSignedIn(Boolean(getAccessToken())),[]);
 return <footer className="site-footer"><div className="footer-inner">
  <Link className="brand footer-brand" href="/"><span className="brand-mark"><img src="/livelearn-mark.svg?v=green-20261206" alt="" width="34" height="34" /></span><span className="brand-name">LiveLearn</span></Link>
  <p>Live classes. Expert teachers.</p>
  <div className={`footer-links${signedIn?" is-signed-in":""}`}><Link href="/courses">Explore classes</Link>{!signedIn&&<Link href="/login">Sign in</Link>}<Link href="/privacy-policy">Privacy</Link><Link href="/terms-of-service">Terms</Link><Link href="/delete-account">Delete account</Link></div>
  <small>© {new Date().getFullYear()} LiveLearn.</small>
 </div></footer>;
}
