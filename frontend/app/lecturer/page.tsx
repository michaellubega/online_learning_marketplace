"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type User = { id: string; role: string; first_name: string; last_name: string; email: string };
type Subject = { id: string; name: string; code: string; assigned_teacher: { id: string; name: string } | null };
type Lesson = { id: string; title: string; subject_name: string | null; is_general_meeting: boolean; starts_at: string; duration_minutes: number; is_free: boolean; status: string };
type Learner = { id: string; first_name: string; last_name: string; email: string; display_name: string };

function getLatestAvailableLesson(items: Lesson[]) {\n  return items\n    .filter(isLessonStillAvailable)\n    .sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime())\n    .slice(0, 1);\n}\n\nfunction isLessonStillAvailable(lesson: Lesson) {
  const endsAt = new Date(lesson.starts_at).getTime() + lesson.duration_minutes * 60_000;
  return lesson.status === "scheduled" && Date.now() < endsAt;
}

export default function LecturerWorkspacePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [message, setMessage] = useState("Loading teacher workspace…");
  const [search, setSearch] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [lessonType, setLessonType] = useState<"subject" | "general">("subject");
  const [duration, setDuration] = useState(60);
  const [isFree, setIsFree] = useState(true);
  const [creating, setCreating] = useState(false);

  async function loadWorkspace() {
    const current = await apiRequest<User>("/auth/me/", {}, true);
    if (current.role !== "lecturer") throw new Error("This workspace is available to approved teachers only.");
    setUser(current);
    const [allSubjects, lessonData, learnerData] = await Promise.all([
      apiRequest<Subject[]>("/classrooms/subjects/", {}, true),
      apiRequest<Lesson[]>("/classrooms/lessons/", {}, true),
      apiRequest<{count:number; learners:Learner[]}>("/lecturers/learners/available/", {}, true),
    ]);
    // Teachers may teach any active subject; no administrator assignment is required.
    setSubjects(allSubjects);
    setLessons(getLatestAvailableLesson(lessonData));
    setLearners(learnerData.learners);
    setSubjectId(previous => allSubjects.some(item => item.id === previous) ? previous : allSubjects[0]?.id || "");
    setMessage("");
  }

  useEffect(() => {
    if (!getAccessToken()) { setMessage("Please sign in with your teacher account."); return; }
    loadWorkspace().catch(error => {
      setMessage(error instanceof Error ? error.message : "Could not load teacher workspace.");
      if (/token|credential|auth/i.test(String(error))) clearTokens();
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    // Refresh server status and hide expired links even when the workspace stays open.
    const refreshLessons = async () => {
      try {
        const latest = await apiRequest<Lesson[]>("/classrooms/lessons/", {}, true);
        setLessons(getLatestAvailableLesson(latest));
      } catch {
        // Keep the current workspace state if a temporary refresh fails.
      }
    };
    const timer = window.setInterval(refreshLessons, 10_000);
    return () => window.clearInterval(timer);
  }, [user]);

  const filtered = useMemo(() => learners.filter(learner =>
    [learner.display_name, learner.email].join(" ").toLowerCase().includes(search.toLowerCase())
  ), [learners, search]);

  async function startLesson(event: React.FormEvent) {
    event.preventDefault();
    if (lessonType === "subject" && !subjectId) { setMessage("Choose a subject before starting the lesson."); return; }
    setCreating(true);
    setMessage("");
    try {
      const lesson = await apiRequest<{id:string}>("/classrooms/lessons/", {
        method: "POST",
        body: JSON.stringify({
          subject: lessonType === "general" ? null : subjectId,
          is_general_meeting: lessonType === "general",
          title: lessonType === "general" ? "General Meeting" : `${subjects.find(item => item.id === subjectId)?.name || "Subject"} Class`,
          description: "",
          starts_at: new Date().toISOString(),
          duration_minutes: duration,
          is_free: lessonType === "general" ? true : isFree,
          is_public: lessonType === "general" ? true : isFree,
        }),
      }, true);
      router.push(`/classroom/${lesson.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start the lesson.");
    } finally {
      setCreating(false);
    }
  }

  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">TEACHER WORKSPACE</div>
    <h1 className="page-title">Teaching dashboard</h1>
    <p className="page-lead">Choose any available subject and start an immediate live lesson. Manage your class from the LiveKit classroom.</p>
    {message && <div className="notice">{message} {message.toLowerCase().includes("sign in") && <Link href="/login">Sign in</Link>}</div>}
    {user && <>
      <section className="panel" style={{marginBottom:22}}>
        <div className="page-kicker">WELCOME</div>
        <h2 style={{margin:"6px 0"}}>{user.first_name || "Teacher"} {user.last_name}</h2>
        <p className="muted" style={{margin:0}}>{user.email}</p>
      </section>

      <section className="panel" style={{marginBottom:22}}>
        <div className="page-kicker">START A LIVE LESSON</div>
        <h2 style={{marginTop:6}}>Choose a teaching mode</h2>
        <div className="subject-grid" style={{marginBottom:20}}>
          <button type="button" onClick={()=>setLessonType("subject")} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:lessonType==="subject"?"2px solid #6901E7":"1px solid #e3e7ef",background:lessonType==="subject"?"#f7f1ff":"white"}}>
            <span className="subject-tag">SUBJECT CLASS</span><h3>Teach a subject</h3><span className="muted">Select from all available subjects</span>
          </button>
          <button type="button" onClick={()=>setLessonType("general")} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:lessonType==="general"?"2px solid #6901E7":"1px solid #e3e7ef",background:lessonType==="general"?"#f7f1ff":"white"}}>
            <span className="subject-tag">OPEN MEETING</span><h3>General Meeting</h3><span className="muted">Open to everyone, no subscription or subject required</span>
          </button>
        </div>
        {lessonType==="subject" && <><h3>Choose any available subject</h3>
          {!subjects.length ? <p className="muted">There are currently no active subjects available. Please contact the administrator.</p> : <div className="subject-grid" style={{marginBottom:20}}>
            {subjects.map(subject => <button key={subject.id} type="button" onClick={()=>setSubjectId(subject.id)} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:subjectId===subject.id?"2px solid #6901E7":"1px solid #e3e7ef",background:subjectId===subject.id?"#f7f1ff":"white"}}>
              <span className="subject-tag">{subject.code}</span><h3>{subject.name}</h3><span className="muted">{subjectId===subject.id?"Selected":"Select subject"}</span>
            </button>)}
          </div>}
        </>}
        {lessonType==="general" && <p className="notice">General Meeting is always free and open to everyone. No subject, subscription, enrolment or payment is required. Participants can join through the public meeting link and wait for the host to admit them.</p>}
        <form onSubmit={startLesson} style={{display:"grid",gap:14,maxWidth:680}}>
          <label>Duration<select value={duration} onChange={e=>setDuration(Number(e.target.value))} style={{display:"block",width:"100%",marginTop:6}}><option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>1 hour</option><option value={90}>1 hour 30 minutes</option><option value={120}>2 hours</option><option value={180}>3 hours</option></select></label>
          {lessonType==="subject" ? <fieldset style={{border:"1px solid #e3e7ef",borderRadius:12,padding:14}}>
            <legend>Who can join?</legend>
            <label style={{display:"block",marginBottom:10}}><input type="radio" checked={isFree} onChange={()=>setIsFree(true)}/> Free lesson — open to all learners</label>
            <label style={{display:"block"}}><input type="radio" checked={!isFree} onChange={()=>setIsFree(false)}/> Paid lesson — active subscribers and VIP learners only</label>
          </fieldset> : <p className="muted">Access: Public and unrestricted</p>}
          <button className="button" type="submit" disabled={creating || (lessonType==="subject" && !subjectId)}>{creating?"Starting classroom…":lessonType==="general"?"Start General Meeting":"Start lesson now"}</button>
        </form>
      </section>

      <section className="panel" style={{marginBottom:22}}>
        <div className="page-kicker">YOUR LESSONS</div><h2 style={{marginTop:6}}>Live lesson workspace</h2>
        {lessons.length ? <div style={{display:"grid",gap:10}}>{lessons.map(lesson=><article key={lesson.id} style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap",padding:14,border:"1px solid #e3e7ef",borderRadius:12}}>
          <div><strong>{lesson.title}</strong><div className="muted">{lesson.is_general_meeting?"General Meeting":lesson.subject_name || "Subject lesson"} · {lesson.is_general_meeting || lesson.is_free?"Open to everyone":"Subscriber / VIP"} · {lesson.duration_minutes} min</div></div>
          <Link className="button" href={`/classroom/${lesson.id}`}>Open classroom</Link>
        </article>)}</div> : <p className="muted">No active lesson. Start a new lesson above to open your classroom.</p>}
      </section>

      <section className="panel">
        <div style={{display:"flex",justifyContent:"space-between",gap:14,alignItems:"center",flexWrap:"wrap",marginBottom:18}}>
          <div><div className="page-kicker">LEARNER DIRECTORY</div><h2 style={{margin:"6px 0"}}>Available learners ({learners.length})</h2></div>
          <input aria-label="Search learners" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search by name or email" style={{maxWidth:320,width:"100%"}}/>
        </div>
        {filtered.length ? <div style={{display:"grid",gap:10}}>{filtered.map(learner=><article key={learner.id} style={{display:"flex",alignItems:"center",gap:14,padding:14,border:"1px solid #e3e7ef",borderRadius:12}}>
          <div className="avatar">{(learner.first_name || learner.email).slice(0,1).toUpperCase()}</div>
          <div style={{minWidth:0}}><strong>{learner.display_name}</strong><div className="muted">{learner.email}</div></div>
          <span className="status-pill" style={{marginLeft:"auto"}}>Active account</span>
        </article>)}</div> : <p className="muted">{search ? "No learners match your search." : "No active learner accounts are available yet."}</p>}
      </section>
    </>}
  </main><SiteFooter/></>;
}
