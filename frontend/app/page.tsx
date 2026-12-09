"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken, apiRequest } from "@/lib/api";
import { postAuthDestination } from "@/lib/device";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

type PublicLesson = { id:string; title:string; subject_name:string; teacher_name:string; starts_at:string; duration_minutes:number };

export default function HomePage() {
 const [signedIn, setSignedIn] = useState<boolean | null>(null);
 const [isNativeApp, setIsNativeApp] = useState(false);
 const router = useRouter();
 const [liveLessons, setLiveLessons] = useState<PublicLesson[]>([]);
 useEffect(() => {
   setIsNativeApp(Boolean((window as Window & { LiveLearnNative?: unknown }).LiveLearnNative));
   const authenticated = Boolean(getAccessToken());
   setSignedIn(authenticated);
   if (authenticated) router.replace(postAuthDestination());
   apiRequest<PublicLesson[]>("/classrooms/public-lessons/").then(setLiveLessons).catch(() => setLiveLessons([]));
 }, [router]);
 if (signedIn === null || signedIn === true) return null;
 return <><SiteHeader/><main>
  <section className="hero-section"><div className="hero-inner"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> LIVE CLASSES · EXPERT TEACHERS</div><h1>Learn live. <span>Grow together.</span></h1><div className="hero-actions"><Link className="button hero-explore-desktop" href="/courses">Explore classes <span>→</span></Link><Link className="button hero-signin-mobile" href="/login">Sign in <span>→</span></Link>{!isNativeApp && <a className="button button-outline" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Android app ↓</a>}</div></div>
  <div className="hero-art" aria-label="Illustration of online learning"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-window"><div className="art-top"><i/><i/><i/><span>LIVELEARN</span></div><div className="art-content"><div className="art-heading">Learn<br/><em>something new.</em></div><div className="art-lines"><b/><b/><b/></div><div className="art-bottom"><span>LIVE CLASS</span><strong>Join ↗</strong></div></div></div><div className="float-card float-top"><span className="float-icon">✦</span><div><strong>Live classes</strong></div></div><div className="float-card float-bottom"><span className="float-icon float-green">◎</span><div><strong>Expert teachers</strong></div></div></div></div></section>
  {liveLessons.length > 0 && <section className="section-block" style={{paddingTop:38,paddingBottom:24}}>
    <div className="section-heading"><div><div className="page-kicker">OPEN CLASSROOMS · TODAY</div><h2>Join a live lesson.</h2></div></div>
    <div className="subject-grid">{liveLessons.map(lesson=><article className="subject-card" key={lesson.id} style={{border:"1px solid #dfe4ed"}}>
      <div className="subject-card-top"><span className="subject-tag">FREE LIVE CLASS</span><span className="status-pill">Open today</span></div>
      <h3>{lesson.title}</h3><p>{lesson.subject_name} · {lesson.teacher_name}</p>
      <p className="muted">{new Date(lesson.starts_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})} · {lesson.duration_minutes} minutes</p>
      <Link className="button" href={getAccessToken()?"/classroom/"+lesson.id:"/join/"+lesson.id}>Join lesson →</Link>
    </article>)}</div>
  </section>}
  {!isNativeApp && <section className="section-block" style={{paddingTop:30,paddingBottom:30}}><div className="section-heading"><div><div className="page-kicker">LEARN ON THE GO</div><h2>LiveLearn<br/>for Android.</h2></div></div><a className="button" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Download app ↓</a></section>}
 </main><SiteFooter/></>;
}
