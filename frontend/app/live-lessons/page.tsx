"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type User = { role: string; first_name?: string; email: string };
type Lesson = {
  id: string;
  title: string;
  subject_name: string | null;
  is_general_meeting?: boolean;
  starts_at: string;
  duration_minutes: number;
  is_free: boolean;
  status: string;
  teacher_name?: string;
  topic?: string;
  subtopic?: string;
};
type Access = { has_access: boolean; is_vip: boolean };

function isAvailable(lesson: Lesson) {
  const start = new Date(lesson.starts_at).getTime();
  const end = start + lesson.duration_minutes * 60_000;
  return lesson.status === "scheduled" && Date.now() < end;
}

export default function LiveLessonsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [hasPaidAccess, setHasPaidAccess] = useState(false);
  const [message, setMessage] = useState("Loading live lessons…");
  const [search, setSearch] = useState("");

  const loadLessons = useCallback(async () => {
    const [items, access] = await Promise.all([
      apiRequest<Lesson[]>("/classrooms/lessons/", {}, true),
      user?.role === "student"
        ? apiRequest<Access>("/payments/subscription/status/", {}, true)
        : Promise.resolve<Access>({ has_access: true, is_vip: true }),
    ]);
    setLessons(items.filter(isAvailable).sort((a, b) =>
      new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
    ));
    setHasPaidAccess(access.has_access || access.is_vip);
    setMessage("");
  }, [user?.role]);

  useEffect(() => {
    if (!getAccessToken()) {
      setMessage("Please sign in to view and join live lessons.");
      return;
    }
    apiRequest<User>("/auth/me/", {}, true)
      .then(async current => {
        setUser(current);
        const [items, access] = await Promise.all([
          apiRequest<Lesson[]>("/classrooms/lessons/", {}, true),
          current.role === "student"
            ? apiRequest<Access>("/payments/subscription/status/", {}, true)
            : Promise.resolve<Access>({ has_access: true, is_vip: true }),
        ]);
        setLessons(items.filter(isAvailable).sort((a, b) =>
          new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
        ));
        setHasPaidAccess(access.has_access || access.is_vip);
        setMessage("");
      })
      .catch(error => {
        setMessage(error instanceof Error ? error.message : "Could not load live lessons.");
        if (/token|credential|auth/i.test(String(error))) clearTokens();
      });
  }, []);

  useEffect(() => {
    if (!user) return;
    const refresh = () => loadLessons().catch(() => undefined);
    const timer = window.setInterval(refresh, 5000);
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, loadLessons]);

  const isTeacher = user?.role === "lecturer";
  const isAdmin = user?.role === "admin";

  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">LIVE CLASSROOMS</div>
    <h1 className="page-title">Live lessons</h1>
    <p className="page-lead">See all currently available classrooms. Teachers can join any live lesson; learner access follows the lesson’s free or subscription setting.</p>
    {message && <div className="notice">{message} {message.toLowerCase().includes("sign in") && <Link href="/login">Sign in</Link>}</div>}
    {user && <>
      <section className="panel" style={{marginBottom:22}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <div className="page-kicker">AVAILABLE NOW</div>
          <Link className="button button-outline" href="/recordings">Lesson recordings</Link>
        </div>
        <h2 style={{marginTop:6}}>{lessons.length} {lessons.length === 1 ? "classroom" : "classrooms"} available</h2>
        <input aria-label="Search lessons" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search subject, topic, subtopic or teacher…" style={{display:"block",width:"100%",maxWidth:520,marginTop:14,marginBottom:14}} />
        {lessons.filter(lesson => [lesson.title, lesson.subject_name, lesson.topic, lesson.subtopic, lesson.teacher_name].join(" ").toLowerCase().includes(search.toLowerCase())).length ? <div style={{display:"grid",gap:12,marginTop:16}}>
          {lessons.filter(lesson => [lesson.title, lesson.subject_name, lesson.topic, lesson.subtopic, lesson.teacher_name].join(" ").toLowerCase().includes(search.toLowerCase())).map(lesson => {
            const allowed = isTeacher || isAdmin || lesson.is_free || hasPaidAccess || lesson.is_general_meeting;
            return <article key={lesson.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:14,flexWrap:"wrap",padding:16,border:"1px solid #e3e7ef",borderRadius:12}}>
              <div style={{minWidth:0,flex:"1 1 260px"}}>
                <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                  <strong>{lesson.title}</strong>
                  <span className="status-pill">Available now</span>
                </div>
                <div className="muted" style={{marginTop:6}}>{lesson.is_general_meeting ? "General Meeting" : lesson.subject_name || "Subject lesson"} · {lesson.teacher_name || "LiveLearn teacher"} · {lesson.duration_minutes} min</div>
                {(lesson.topic || lesson.subtopic) && <div className="muted" style={{marginTop:4}}>{lesson.topic}{lesson.subtopic ? " · " + lesson.subtopic : ""}</div>}
                <div className="muted" style={{marginTop:4}}>{lesson.is_general_meeting || lesson.is_free ? "Open lesson" : "Subscriber / VIP lesson"}</div>
              </div>
              {allowed
                ? <Link className="button" href={`/classroom/${lesson.id}`}>{isTeacher || isAdmin ? "Join classroom" : "Join lesson"}</Link>
                : <Link className="button button-outline" href="/subscription">Unlock access</Link>}
            </article>;
          })}
        </div> : <p className="muted">There are no live lessons available at the moment. Check back shortly.</p>}
      </section>
      {(isTeacher || isAdmin) && <section className="panel">
        <h2>Teaching workspace</h2>
        <p className="muted">Start your own lesson or manage a classroom from your workspace.</p>
        <Link className="button" href={isTeacher ? "/lecturer" : "/admin-dashboard"}>{isTeacher ? "Open teacher workspace" : "Open admin dashboard"}</Link>
      </section>}
    </>}
  </main><SiteFooter/></>;
}
