"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type User = { id:string; email:string; phone_number:string; first_name:string; last_name:string; role:string; is_email_verified:boolean; is_phone_verified:boolean };
type Lesson = {id:string;title:string;subject_name:string;starts_at:string;duration_minutes:number;is_free:boolean;status:string;teacher_name?:string};
type Access = {has_access:boolean;is_vip:boolean};
export default function DashboardPage() {
  const [user,setUser]=useState<User|null>(null);
  const [message,setMessage]=useState("Loading your account…");
  const [lessons,setLessons]=useState<Lesson[]>([]);
  const [hasPaidAccess,setHasPaidAccess]=useState(false);
  const [lessonsMessage,setLessonsMessage]=useState("");
  useEffect(()=>{
    if(!getAccessToken()){ setMessage("Please sign in to view your dashboard."); return; }
    apiRequest<User>("/auth/me/",{},true).then(async data=>{setUser(data);setMessage(""); if(data.role==="student"){const [available,access]=await Promise.all([apiRequest<Lesson[]>("/classrooms/lessons/",{},true),apiRequest<Access>("/payments/subscription/status/",{},true)]);setLessons(available);setHasPaidAccess(access.has_access);}})
      .catch(err=>{clearTokens();setMessage(err.message || "Your session expired. Please sign in again.");});
  },[]);
  useEffect(()=>{
    if(!user || user.role!=="student") return;
    const refresh=async()=>{
      try{
        const [available,access]=await Promise.all([
          apiRequest<Lesson[]>("/classrooms/lessons/",{},true),
          apiRequest<Access>("/payments/subscription/status/",{},true)
        ]);
        setLessons(available);
        setHasPaidAccess(access.has_access || access.is_vip);
      }catch{
        // Keep the last successful lesson list during temporary network interruptions.
      }
    };
    const timer=window.setInterval(refresh,5000);
    const onVisible=()=>{if(document.visibilityState==="visible") void refresh();};
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",onVisible);
    return ()=>{
      window.clearInterval(timer);
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",onVisible);
    };
  },[user]);
  return <><SiteHeader/><main className="page-shell narrow"><div className="page-kicker">YOUR SPACE</div><h1 className="page-title">My learning dashboard</h1>
    {message && <div className="notice">{message} {message.includes("sign in") && <Link href="/login">Log in</Link>}</div>}
    {user && <><section className="panel" style={{marginTop:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,flexWrap:"wrap"}}><div><div className="page-kicker">LIVELEARN FOR ANDROID</div><h2 style={{margin:"6px 0"}}>Learn on the go</h2><p className="muted" style={{margin:0}}>Install the official LiveLearn app for a mobile classroom experience.</p></div><a className="button" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Download Android app ↓</a></section><section className="panel profile-panel"><div className="avatar">{(user.first_name||user.email).slice(0,1).toUpperCase()}</div><div><h2>{user.first_name||"Welcome"} {user.last_name}</h2><p className="muted">{user.email}</p><span className="status-pill">{user.role==="lecturer"?"Teacher":user.role==="admin"?"Administrator":"Student"}</span></div></section><section className="profile-app-download panel" aria-label="LiveLearn Android app">
      <div className="profile-app-download-icon" aria-hidden="true">↧</div>
      <div className="profile-app-download-copy"><strong>Take LiveLearn with you</strong><p>Get the Android app for a smoother mobile classroom experience.</p></div>
      <a className="button" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Download app <span aria-hidden="true">↓</span></a>
    </section>
    {user.role==="lecturer" ? <section className="panel"><div className="panel-icon">▤</div><h2>Teacher workspace</h2><p className="muted">Manage your teaching activities and view available learners.</p><Link className="button" href="/lecturer">Open teacher workspace</Link></section> :
    user.role==="admin" ? <section className="panel"><div className="panel-icon">⚙</div><h2>Platform administration</h2><p className="muted">Use your administrator account to manage platform users, teachers, subjects and operations.</p><Link className="button" href="/admin-dashboard">Open Science Hub Admin</Link></section> :
    <section className="panel" style={{marginTop:22}}><div className="page-kicker">LIVE LESSONS</div><h2>Available across Science Hub</h2><p className="muted">All scheduled lessons are visible here. Free lessons are open to all learners; paid lessons require VIP or an active subscription.</p>{lessons.length ? <div style={{display:"grid",gap:12,marginTop:16}}>{lessons.map(lesson=>{const allowed=lesson.is_free||hasPaidAccess;return <article key={lesson.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:14,flexWrap:"wrap",padding:14,border:"1px solid #e3e7ef",borderRadius:12}}><div><strong>{lesson.title}</strong><div className="muted">{lesson.subject_name} · {lesson.teacher_name||"Science Hub teacher"} · {lesson.duration_minutes} min</div><span className="status-pill" style={{marginTop:8,display:"inline-flex"}}>{lesson.is_free?"Free lesson":allowed?"Subscriber / VIP access":"Locked · Subscription required"}</span></div>{allowed?<Link className="button" href={`/classroom/${lesson.id}`}>Join lesson</Link>:<Link className="button button-outline" href="/subscription">Unlock access</Link>}</article>})}</div>:<p className="muted">No scheduled lessons are available yet. Check back soon.</p>}<p style={{marginTop:16}}><Link href="/courses">Explore subjects</Link> · <Link href="/subscription">Subscription plans</Link></p></section>}
    </>}
  </main><SiteFooter/></>;
}
