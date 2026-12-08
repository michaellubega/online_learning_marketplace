"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAccessToken } from "@/lib/api";
export default function SiteFooter(){
 const [signedIn,setSignedIn]=useState(false);
 useEffect(()=>setSignedIn(Boolean(getAccessToken())),[]);
 return <footer className="site-footer"><div className="footer-inner">
  <Link className="brand footer-brand" href="/"><span className="brand-mark"><img src="/livelearn-mark.svg?v=green-20261206" alt="" width="34" height="34" /></span><span className="brand-name">LiveLearn</span></Link>
  <p>Live learning, led by people who know their subject.</p>
  <div className="footer-links"><Link href="/courses">Explore classes</Link>{!signedIn&&<Link href="/login">Sign in</Link>}<a href="https://orion13.us" target="_blank" rel="noopener noreferrer">Built by Orion13 Technologies</a></div>
  <small>© {new Date().getFullYear()} LiveLearn.</small>
 </div></footer>;
}
