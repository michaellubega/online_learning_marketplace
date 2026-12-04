"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type Learner = { id: string; first_name: string; last_name: string; email: string; display_name: string };
type User = { role: string; first_name: string; last_name: string };

export default function LecturerWorkspacePage() {
  const [user, setUser] = useState<User | null>(null);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [message, setMessage] = useState("Loading lecturer workspace…");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!getAccessToken()) { setMessage("Please sign in with your lecturer account."); return; }
    apiRequest<User>("/auth/me/", {}, true).then(async current => {
      if (current.role !== "lecturer") { setMessage("This workspace is available to approved teachers only."); return; }
      setUser(current);
      const result = await apiRequest<{count:number;learners:Learner[]}>("/lecturers/learners/available/", {}, true);
      setLearners(result.learners);
      setMessage("");
    }).catch(error => {
      setMessage(error instanceof Error ? error.message : "Could not load learners.");
      if (/token|credential|auth/i.test(String(error))) clearTokens();
    });
  }, []);

  const filtered = learners.filter(learner => [learner.display_name, learner.email].join(" ").toLowerCase().includes(search.toLowerCase()));

  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">TEACHER WORKSPACE</div>
    <h1 className="page-title">Available learners</h1>
    <p className="page-lead">View active learner accounts from your teacher workspace. This directory is private and is not available to student accounts or public visitors.</p>
    {message && <div className="notice">{message} {message.toLowerCase().includes("sign in") && <Link href="/login">Sign in</Link>}</div>}
    {user && <>
      <section className="panel" style={{marginBottom:22}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:16,alignItems:"center",flexWrap:"wrap"}}>
          <div><div className="page-kicker">LEARNER DIRECTORY</div><h2 style={{margin:"6px 0"}}>Welcome, {user.first_name || "Teacher"} {user.last_name}</h2><p className="muted" style={{margin:0}}>Active learner accounts registered on the platform.</p></div>
          <div className="catalog-count"><strong>{learners.length}</strong><span>AVAILABLE<br/>LEARNERS</span></div>
        </div>
      </section>
      <section className="panel">
        <div style={{display:"flex",justifyContent:"space-between",gap:14,alignItems:"center",flexWrap:"wrap",marginBottom:18}}>
          <h2 style={{margin:0}}>Learner list</h2>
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
