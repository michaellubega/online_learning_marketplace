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
  const firstName=user?.first_name?.trim()||"learner";
  const roleLabel=user?.role==="lecturer"?"Teacher":user?.role==="admin"?"Administrator":"Student";
  return <><SiteHeader/><main className="student-dashboard">
    <section className="dashboard-welcome"><div><div className="page-kicker">YOUR LEARNING SPACE</div><h1>Welcome back, {firstName}.</h1><p>Everything you need to keep your learning moving is right here.</p></div><Link className="button" href="/courses">Explore classes <span aria-hidden="true">→</span></Link></section>
    {message && <div className="notice dashboard-notice">{message} {message.includes("sign in") && <Link href="/login">Log in</Link>}</div>}
    {user && <>
      <section className="dashboard-hero"><div className="dashboard-hero-copy"><span className="dashboard-hero-kicker"><i/> LIVELEARN · LEARN AT YOUR PACE</span><h2>Make room for<br/><em>what’s next.</em></h2><p>Find a live class, revisit a lesson, or explore a new subject. Your next step is yours to choose.</p><div className="dashboard-hero-actions"><Link className="dashboard-hero-primary" href="/live-lessons">Find a live lesson <span aria-hidden="true">↗</span></Link><Link className="dashboard-hero-secondary" href="/recordings">Open your recordings</Link></div></div><div className="dashboard-hero-art" aria-hidden="true"><div className="dashboard-orbit dashboard-orbit-one"/><div className="dashboard-orbit dashboard-orbit-two"/><div className="dashboard-art-card"><span>YOUR NEXT CHAPTER</span><strong>Learn<br/><i>something</i><br/>new.</strong><div className="dashboard-art-line"><b/><b/><b/></div><small>ONE LESSON AT A TIME <span>✦</span></small></div><div className="dashboard-art-note"><span>✦</span><div><strong>Stay curious</strong><small>Keep growing, every day</small></div></div></div></section>
      <section className="dashboard-overview" aria-label="Account overview"><article className="dashboard-stat-card"><span className="dashboard-stat-icon">▤</span><div><strong>{lessons.length}</strong><span>Available lessons</span></div><Link href="/live-lessons" aria-label="Browse available lessons">↗</Link></article><article className="dashboard-stat-card"><span className="dashboard-stat-icon dashboard-stat-icon-lime">◎</span><div><strong>{hasPaidAccess?"Active":"Open"}</strong><span>{hasPaidAccess?"Learning access":"Free learning"}</span></div><Link href="/subscription" aria-label="View learning plans">↗</Link></article><article className="dashboard-stat-card"><span className="dashboard-stat-icon dashboard-stat-icon-soft">◷</span><div><strong>{roleLabel}</strong><span>Account type</span></div><Link href="/profile" aria-label="View your profile">↗</Link></article></section>
      <section className="dashboard-shortcuts" aria-label="Quick links"><Link href="/live-lessons"><span>◉</span><div><strong>Live lessons</strong><small>Join a class in progress</small></div><b>→</b></Link><Link href="/recordings"><span>▣</span><div><strong>Lesson recordings</strong><small>Pick up where you left off</small></div><b>→</b></Link><Link href="/profile"><span>◌</span><div><strong>Your profile</strong><small>Keep your account up to date</small></div><b>→</b></Link></section>
      {user.role==="lecturer" ? <section className="dashboard-role-card"><div className="dashboard-role-icon">▤</div><div><span className="page-kicker">FOR TEACHERS</span><h2>Your teaching workspace</h2><p>Manage your teaching activities and view available learners.</p></div><Link className="button" href="/lecturer">Open workspace <span aria-hidden="true">→</span></Link></section> : user.role==="admin" ? <section className="dashboard-role-card"><div className="dashboard-role-icon">⚙</div><div><span className="page-kicker">PLATFORM TOOLS</span><h2>Administration</h2><p>Manage platform users, teachers, subjects and operations.</p></div><Link className="button" href="/admin-dashboard">Open admin tools <span aria-hidden="true">→</span></Link></section> : <section className="dashboard-lessons"><div className="dashboard-section-heading"><div><div className="page-kicker">YOUR CLASSROOM</div><h2>Available lessons</h2><p>Choose a session that fits what you want to learn next.</p></div><Link className="dashboard-text-link" href="/courses">Browse all subjects <span aria-hidden="true">→</span></Link></div>
        {lessons.length ? <div className="dashboard-lesson-list">{lessons.map(lesson=>{const allowed=lesson.is_free||hasPaidAccess;return <article className="dashboard-lesson-card" key={lesson.id}><div className="dashboard-lesson-mark" aria-hidden="true">✦</div><div className="dashboard-lesson-copy"><span className="dashboard-lesson-tag">{lesson.is_free?"FREE SESSION":allowed?"MEMBER ACCESS":"SUBSCRIPTION"}</span><h3>{lesson.title}</h3><p>{lesson.subject_name} <span>·</span> {lesson.teacher_name||"LiveLearn teacher"}</p><div className="dashboard-lesson-meta"><span>◷ &nbsp;{lesson.duration_minutes} min</span><span>{lesson.status}</span></div></div><div className="dashboard-lesson-action">{allowed?<Link className="button" href={`/classroom/${lesson.id}`}>Join lesson <span aria-hidden="true">→</span></Link>:<Link className="button button-outline" href="/subscription">Unlock access</Link>}</div></article>})}</div>:<div className="dashboard-empty"><span aria-hidden="true">✦</span><h3>Your next lesson is on its way.</h3><p>No scheduled sessions are available right now. Browse subjects and check back when a new class is posted.</p><Link className="button button-outline" href="/courses">Explore subjects <span aria-hidden="true">→</span></Link></div>}
        <p className="dashboard-access-note">Free lessons are open to all learners. Paid lessons require VIP or an active subscription. <Link href="/subscription">View learning plans</Link></p></section>}
      <a className="dashboard-app-banner" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk"><span className="dashboard-app-mark" aria-hidden="true">↓</span><span><strong>Take LiveLearn with you</strong><small>Get the Android app for a smooth mobile classroom experience.</small></span><b>Download app <i aria-hidden="true">↗</i></b></a>
    </>}
  </main><SiteFooter/></>;
}
