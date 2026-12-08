"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";
export default function SiteHeader() {
 const [signedIn,setSignedIn]=useState(false);const [isAdmin,setIsAdmin]=useState(false);const [menuOpen,setMenuOpen]=useState(false);const router=useRouter();
 useEffect(()=>{
  const token=Boolean(getAccessToken());setSignedIn(token);
  if(token) apiRequest<{email:string;role:string}>("/auth/me/",{},true)
   .then(current=>setIsAdmin(current.role==="admin"||current.email.trim().toLowerCase()==="michaeldieve@gmail.com"))
   .catch(()=>{setIsAdmin(false);setSignedIn(false);});
 },[]);
 function signOut(){clearTokens();setSignedIn(false);setIsAdmin(false);setMenuOpen(false);router.push("/");}
 return <header className="site-header"><div className="nav-wrap">
  <Link className="brand" href="/"><span className="brand-mark"><img src="/livelearn-mark.svg?v=green-20261206" alt="LiveLearn" width="34" height="34" /></span><span className="brand-name">LiveLearn</span></Link>
  <button className="nav-menu-toggle" type="button" aria-label={menuOpen?"Close navigation menu":"Open navigation menu"} aria-controls="primary-navigation" aria-expanded={menuOpen} onClick={()=>setMenuOpen(open=>!open)}><span/><span/><span/></button>
  <nav id="primary-navigation" className={`nav-links${menuOpen?" is-open":""}`} aria-label="Main navigation">
  {signedIn?<><Link onClick={()=>setMenuOpen(false)} href="/live-lessons">Live lessons</Link><Link onClick={()=>setMenuOpen(false)} href="/dashboard">Workspace</Link><Link onClick={()=>setMenuOpen(false)} href="/recordings">Recordings</Link><Link onClick={()=>setMenuOpen(false)} href="/profile">My profile</Link>{isAdmin&&<Link onClick={()=>setMenuOpen(false)} href="/admin-dashboard">Admin</Link>}<a className="button button-small nav-download" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Download app ↓</a><button className="nav-signout" onClick={signOut}>Sign out</button></>:<><a className="button button-small" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Download app ↓</a><Link onClick={()=>setMenuOpen(false)} href="/login">Sign in</Link><Link onClick={()=>setMenuOpen(false)} className="button button-small" href="/register">Get started</Link></>}
  </nav></div></header>;
}
