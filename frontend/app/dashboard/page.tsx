"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type User = { id:string; email:string; phone_number:string; first_name:string; last_name:string; role:string; is_email_verified:boolean; is_phone_verified:boolean };
type Application = { status:string; status_display:string; headline:string; admin_notes:string };
export default function DashboardPage() {
  const [user,setUser]=useState<User|null>(null);
  const [application,setApplication]=useState<Application|null>(null);
  const [message,setMessage]=useState("Loading your account…");
  useEffect(()=>{
    if(!getAccessToken()){ setMessage("Please sign in to view your dashboard."); return; }
    apiRequest<User>("/auth/me/",{},true).then(async data=>{
      setUser(data); setMessage("");
      if(data.role==="student") {
        try { const app=await apiRequest<Application>("/lecturers/applications/me/",{},true); setApplication(app); }
        catch { /* No application submitted yet. */ }
      }
    }).catch(err=>{clearTokens();setMessage(err.message || "Your session expired. Please sign in again.");});
  },[]);
  return <><SiteHeader/><main className="page-shell narrow"><div className="page-kicker">YOUR SPACE</div><h1 className="page-title">My learning dashboard</h1>
    {message && <div className="notice">{message} {message.includes("sign in") && <Link href="/login">Log in</Link>}</div>}
    {user && <><section className="panel profile-panel"><div className="avatar">{(user.first_name||user.email).slice(0,1).toUpperCase()}</div><div><h2>{user.first_name||"Welcome"} {user.last_name}</h2><p className="muted">{user.email}</p><span className="status-pill">{user.role}</span></div></section>
    <section className="dashboard-grid"><article className="panel"><div className="panel-icon">▤</div><h2>Your classes</h2><p className="muted">Your enrolled classes and upcoming live lessons will appear here once the class catalogue and enrolment service are released.</p><Link className="text-link" href="/courses">Explore the marketplace →</Link></article>
    <article className="panel"><div className="panel-icon">✦</div><h2>Teach on LearnLive</h2>{user.role==="lecturer"?<><p className="muted">Your lecturer account is approved. Open your private workspace to view active learners available on the platform.</p><Link className="button" href="/lecturer">Open teacher workspace</Link></>:application?<><p className="muted">Application status: <strong>{application.status_display||application.status}</strong></p>{application.admin_notes&&<p className="muted">Reviewer note: {application.admin_notes}</p>}</>:<><p className="muted">Apply to teach live classes and share your expertise with learners.</p><Link className="button" href="/lecturer/apply">Apply to become a lecturer</Link></>}</article></section></>}
  </main><SiteFooter/></>;
}
