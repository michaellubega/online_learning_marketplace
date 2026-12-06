"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type User = { id: string; email: string; first_name: string; last_name: string; role: string };
type Lesson = { id: string; title: string; subject_name: string; starts_at: string; duration_minutes: number; is_free: boolean; status: string };

const cardStyle: React.CSSProperties = { display: "block", padding: "18px", border: "1px solid #e6e8ef", borderRadius: 16, background: "#fff", color: "#171923", textDecoration: "none", minHeight: 112 };
const labelStyle: React.CSSProperties = { color: "#6b6477", fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase" };

export default function MobileAppPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!getAccessToken()) { setLoading(false); return; }
    apiRequest<User>("/auth/me/", {}, true).then(async account => {
      setUser(account);
      if (account.role === "student") {
        try { setLessons(await apiRequest<Lesson[]>("/classrooms/lessons/", {}, true)); }
        catch { setLessons([]); }
      }
    }).catch(err => {
      clearTokens();
      setError(err instanceof Error ? err.message : "Please sign in again.");
    }).finally(() => setLoading(false));
  }, []);

  function signOut() { clearTokens(); setUser(null); router.replace("/mobile"); }

  if (loading) return <main style={{ minHeight:"100dvh", display:"grid", placeItems:"center", background:"#f7f6fb", color:"#29213b" }}><p>Opening LiveLearn…</p></main>;

  if (!user) return <main style={{ minHeight:"100dvh", padding:"28px 22px", display:"flex", flexDirection:"column", justifyContent:"center", background:"linear-gradient(145deg,#160d2b,#39206d 60%,#6b35c8)", color:"#fff" }}>
    <div style={{ maxWidth:440, width:"100%", margin:"0 auto" }}>
      <div style={{ width:58,height:58,borderRadius:18,display:"grid",placeItems:"center",background:"#fff",color:"#6b35c8",fontSize:28,fontWeight:900 }}>L</div>
      <p style={{ ...labelStyle, color:"#d8c8f7", marginTop:32 }}>LIVELEARN MOBILE</p>
      <h1 style={{ fontSize:38,lineHeight:1.08,margin:"10px 0 14px",letterSpacing:"-.04em" }}>Learn live.<br/>Grow together.</h1>
      <p style={{ color:"#e4dcf1",fontSize:16,lineHeight:1.6,marginBottom:30 }}>Your classes, teachers and learning tools — organised in one place.</p>
      {error && <p role="alert" style={{ background:"#5b2030",padding:12,borderRadius:10 }}>{error}</p>}
      <Link href="/login" style={{ display:"block",textAlign:"center",padding:16,borderRadius:12,background:"#fff",color:"#5425a0",fontWeight:800,textDecoration:"none",marginBottom:12 }}>Sign in</Link>
      <Link href="/register" style={{ display:"block",textAlign:"center",padding:16,borderRadius:12,border:"1px solid #cdb9ef",color:"#fff",fontWeight:700,textDecoration:"none" }}>Create account</Link>
      <p style={{ color:"#c9b9e3",fontSize:12,textAlign:"center",marginTop:30 }}>A focused learning experience, built for mobile.</p>
    </div>
  </main>;

  const isTeacher = user.role === "lecturer";
  const isAdmin = user.role === "admin";
  const firstName = user.first_name || user.email.split("@")[0];

  return <main style={{ minHeight:"100dvh",background:"#f7f6fb",padding:"22px 18px 34px",color:"#211a2d" }}>
    <div style={{ maxWidth:720,margin:"0 auto" }}>
      <header style={{ display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:28 }}>
        <div style={{ display:"flex",alignItems:"center",gap:10 }}>
          <div style={{ width:42,height:42,borderRadius:13,display:"grid",placeItems:"center",background:"#6b35c8",color:"#fff",fontSize:22,fontWeight:900 }}>L</div>
          <div><strong style={{fontSize:18}}>LiveLearn</strong><div style={{fontSize:11,color:"#777"}}>Your learning space</div></div>
        </div>
        <button onClick={signOut} style={{ border:"1px solid #ded8e8",borderRadius:10,padding:"10px 13px",background:"#fff",color:"#49366b",fontWeight:700 }}>Sign out</button>
      </header>

      <section style={{ padding:22,borderRadius:20,background:"linear-gradient(135deg,#211039,#6533b7)",color:"#fff",marginBottom:22 }}>
        <p style={{ ...labelStyle,color:"#d9c8f3" }}>YOUR DASHBOARD</p>
        <h1 style={{ fontSize:28,margin:"8px 0" }}>Hello, {firstName}.</h1>
        <p style={{ color:"#e2d8f1",margin:0 }}>Welcome back to your learning journey.</p>
        <p style={{ display:"inline-block",marginTop:16,padding:"6px 10px",borderRadius:30,background:"#ffffff20",fontSize:12 }}>{isAdmin ? "Administrator" : isTeacher ? "Teacher" : "Student"} account</p>
      </section>

      <p style={labelStyle}>YOUR WORKSPACE</p>
      <section style={{ display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:12,marginTop:12 }}>
        {isAdmin ? <>
          <Link href="/admin-dashboard" style={cardStyle}><strong>Administration</strong><p style={{color:"#777",fontSize:13}}>Manage users, teachers and platform operations.</p></Link>
          <Link href="/profile" style={cardStyle}><strong>My profile</strong><p style={{color:"#777",fontSize:13}}>Update your account details.</p></Link>
        </> : isTeacher ? <>
          <Link href="/lecturer" style={cardStyle}><strong>Teacher workspace</strong><p style={{color:"#777",fontSize:13}}>Manage teaching and classes.</p></Link>
          <Link href="/live-lessons" style={cardStyle}><strong>Live lessons</strong><p style={{color:"#777",fontSize:13}}>Open your live classroom tools.</p></Link>
          <Link href="/profile" style={cardStyle}><strong>My profile</strong><p style={{color:"#777",fontSize:13}}>Edit your personal information.</p></Link>
        </> : <>
          <Link href="/courses" style={cardStyle}><strong>Explore classes</strong><p style={{color:"#777",fontSize:13}}>Browse subjects and learning options.</p></Link>
          <Link href="/live-lessons" style={cardStyle}><strong>Live lessons</strong><p style={{color:"#777",fontSize:13}}>Find classes and join your lessons.</p></Link>
          <Link href="/subscription" style={cardStyle}><strong>Subscription</strong><p style={{color:"#777",fontSize:13}}>View your learning access.</p></Link>
          <Link href="/profile" style={cardStyle}><strong>My profile</strong><p style={{color:"#777",fontSize:13}}>Edit your account details.</p></Link>
        </>}
      </section>

      {!isTeacher && !isAdmin && <section style={{marginTop:28}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}>
          <p style={labelStyle}>AVAILABLE LESSONS</p><Link href="/live-lessons" style={{fontSize:13,color:"#6533b7",fontWeight:700}}>See all</Link>
        </div>
        {lessons.length ? lessons.slice(0,4).map(lesson=><article key={lesson.id} style={{...cardStyle,marginTop:10,minHeight:0}}>
          <strong>{lesson.title}</strong><p style={{fontSize:13,color:"#777",margin:"6px 0"}}>{lesson.subject_name} · {lesson.duration_minutes} min</p>
          <Link href={`/classroom/${lesson.id}`} style={{color:"#6533b7",fontWeight:800,fontSize:13}}>Open classroom →</Link>
        </article>) : <div style={{...cardStyle,marginTop:10,minHeight:0}}><p style={{margin:0,color:"#777",fontSize:13}}>No scheduled lessons are available right now.</p></div>}
      </section>}
      <nav aria-label="Main app navigation" style={{position:"sticky",bottom:10,marginTop:28,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,padding:8,borderRadius:16,background:"#fff",boxShadow:"0 8px 30px #24133b18"}}>
        <Link href="/mobile" style={{textAlign:"center",padding:10,color:"#6533b7",fontWeight:800,fontSize:12,textDecoration:"none"}}>Home</Link>
        <Link href="/courses" style={{textAlign:"center",padding:10,color:"#5f5969",fontWeight:700,fontSize:12,textDecoration:"none"}}>Classes</Link>
        <Link href="/live-lessons" style={{textAlign:"center",padding:10,color:"#5f5969",fontWeight:700,fontSize:12,textDecoration:"none"}}>Live</Link>
        <Link href="/profile" style={{textAlign:"center",padding:10,color:"#5f5969",fontWeight:700,fontSize:12,textDecoration:"none"}}>Profile</Link>
      </nav>
    </div>
  </main>;
}
