"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type User = { id:string; email:string; phone_number:string; first_name:string; last_name:string; role:string; is_email_verified:boolean; is_phone_verified:boolean };
export default function DashboardPage() {
  const [user,setUser]=useState<User|null>(null);
  const [message,setMessage]=useState("Loading your account…");
  useEffect(()=>{
    if(!getAccessToken()){ setMessage("Please sign in to view your dashboard."); return; }
    apiRequest<User>("/auth/me/",{},true).then(data=>{setUser(data);setMessage("");})
      .catch(err=>{clearTokens();setMessage(err.message || "Your session expired. Please sign in again.");});
  },[]);
  return <><SiteHeader/><main className="page-shell narrow"><div className="page-kicker">YOUR SPACE</div><h1 className="page-title">My learning dashboard</h1>
    {message && <div className="notice">{message} {message.includes("sign in") && <Link href="/login">Log in</Link>}</div>}
    {user && <><section className="panel profile-panel"><div className="avatar">{(user.first_name||user.email).slice(0,1).toUpperCase()}</div><div><h2>{user.first_name||"Welcome"} {user.last_name}</h2><p className="muted">{user.email}</p><span className="status-pill">{user.role==="lecturer"?"Teacher":user.role==="admin"?"Administrator":"Student"}</span></div></section>
    {user.role==="lecturer" ? <section className="panel"><div className="panel-icon">▤</div><h2>Teacher workspace</h2><p className="muted">Manage your teaching activities and view available learners.</p><Link className="button" href="/lecturer">Open teacher workspace</Link></section> :
    user.role==="admin" ? <section className="panel"><div className="panel-icon">⚙</div><h2>Platform administration</h2><p className="muted">Use your administrator account to manage platform users, teachers, subjects and operations.</p><a className="button" href="https://learning-marketplace-api-v2.onrender.com/admin/" target="_blank" rel="noreferrer">Open administration</a></section> :
    <section className="dashboard-grid"><article className="panel"><div className="panel-icon">▤</div><h2>Your classes</h2><p className="muted">Your enrolled classes and available live lessons will appear here.</p><Link className="text-link" href="/courses">Explore classes →</Link></article><article className="panel"><div className="panel-icon">✦</div><h2>Keep learning</h2><p className="muted">Explore subjects and join free lessons or lessons covered by your active subscription.</p><Link className="button" href="/courses">Browse lessons</Link></article></section>}
    </>}
  </main><SiteFooter/></>;
}
