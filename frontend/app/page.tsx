"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken, apiRequest } from "@/lib/api";
import { postAuthDestination } from "@/lib/device";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

type PublicLesson = { id:string; title:string; subject_name:string; teacher_name:string; starts_at:string; duration_minutes:number };

const benefits = [
  { number:"01", title:"Learn from real experts", copy:"Meet experienced teachers who bring practical knowledge and subject experience into every lesson." },
  { number:"02", title:"Choose learning that fits", copy:"Discover focused classes and structured learning experiences designed around your goals." },
  { number:"03", title:"A clearer path to class", copy:"Find your classes, manage your account and keep your learning journey organised in one place." },
];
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
  <section className="hero-section"><div className="hero-inner"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> LIVE LEARNING, OPEN TO EVERYONE</div><h1>Knowledge is closer than <span>you think.</span></h1><p className="hero-description">Discover live online learning led by experienced teachers. Build skills, ask questions and learn with purpose — wherever you are.</p><div className="hero-actions"><Link className="button hero-explore-desktop" href="/courses">Explore classes <span>→</span></Link><Link className="button hero-signin-mobile" href="/login">Sign in <span>→</span></Link>{!isNativeApp && <a className="button button-outline" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Download Android app ↓</a>}</div><div className="hero-proof"><div className="proof-avatars"><span>M</span><span>A</span><span>J</span></div><p><strong>For curious minds.</strong><br/>Built for learners.</p></div></div>
  <div className="hero-art" aria-label="Illustration of online learning"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-window"><div className="art-top"><i/><i/><i/><span>YOUR NEXT CHAPTER</span></div><div className="art-content"><div className="art-label">LEARN SOMETHING NEW</div><div className="art-heading">Small steps.<br/><em>Big possibilities.</em></div><div className="art-lines"><b/><b/><b/></div><div className="art-bottom"><span>LIVE CLASS</span><strong>You're invited ↗</strong></div></div></div><div className="float-card float-top"><span className="float-icon">✦</span><div><strong>Learn with purpose</strong><small>One lesson at a time</small></div></div><div className="float-card float-bottom"><span className="float-icon float-green">◎</span><div><strong>Your next skill</strong><small>Starts right here</small></div></div></div></div></section>
  {liveLessons.length > 0 && <section className="section-block" style={{paddingTop:38,paddingBottom:24}}>
    <div className="section-heading"><div><div className="page-kicker">OPEN CLASSROOMS · TODAY</div><h2>Join a live lesson.</h2></div><p>Free sessions appear here when a teacher starts class. Join the waiting room and the teacher will admit you.</p></div>
    <div className="subject-grid">{liveLessons.map(lesson=><article className="subject-card" key={lesson.id} style={{border:"1px solid #dfe4ed"}}>
      <div className="subject-card-top"><span className="subject-tag">FREE LIVE CLASS</span><span className="status-pill">Open today</span></div>
      <h3>{lesson.title}</h3><p>{lesson.subject_name} · {lesson.teacher_name}</p>
      <p className="muted">{new Date(lesson.starts_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})} · {lesson.duration_minutes} minutes</p>
      <Link className="button" href={getAccessToken()?"/classroom/"+lesson.id:"/join/"+lesson.id}>Join lesson →</Link>
    </article>)}</div>
  </section>}
  <section className="section-block" style={{paddingTop:30,paddingBottom:30}}><div className="section-heading"><div><div className="page-kicker">LEARN ON THE GO</div><h2>Take LiveLearn<br/>with you.</h2></div><p>Install the LiveLearn Android app for a mobile classroom experience, including native screen sharing for teachers on supported Android devices.</p></div>{!isNativeApp && <><a className="button" href="https://github.com/michaellubega/online_learning_marketplace/releases/latest/download/app-release.apk">Download LiveLearn for Android ↓</a><p className="muted" style={{marginTop:12}}>Android installation may ask you to allow apps from this source.</p></>}</section>
  <section className="trust-strip"><div><strong>One place to begin</strong><span>Learning, growing and moving forward.</span></div><div className="trust-items"><span>LIVE CLASSES</span><span>LOCAL PAYMENTS PLANNED</span><span>QUALITY LEARNING</span></div></section>
  <section className="section-block"><div className="section-heading"><div><div className="page-kicker">THE LEARNING EXPERIENCE</div><h2>A better way to move<br/>yourself forward.</h2></div><p>Learning should feel accessible, practical and human. We're building a place where knowledge can travel further.</p></div><div className="benefit-grid">{benefits.map(item=><article className="benefit-card" key={item.number}><span className="benefit-number">{item.number}</span><h3>{item.title}</h3><p>{item.copy}</p></article>)}</div></section>
  {signedIn === false && <section className="cta-section"><div><div className="page-kicker light-kicker">YOUR JOURNEY STARTS HERE</div><h2>Make room for<br/><em>what's next.</em></h2><p>Create your learner account and start exploring classes.</p></div><div className="cta-actions"><Link className="button button-light" href="/register">Create your account →</Link></div></section>}
 </main><SiteFooter/></>;
}
