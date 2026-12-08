"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type Recording = {
  id: string;
  lesson_id: string;
  title: string;
  subject: string;
  topic: string;
  subtopic: string;
  teacher: string;
  created_at: string;
  completed_at: string | null;
  duration_seconds: number;
  file_size_bytes: number;
  status: string;
  is_enabled: boolean;
  watch_url: string | null;
  download_url: string | null;
};

export default function RecordingsPage() {
  const [items, setItems] = useState<Recording[]>([]);
  const [search, setSearch] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [message, setMessage] = useState("Loading recordings…");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const suffix = search.trim() ? "?search=" + encodeURIComponent(search.trim()) : "";
    const data = await apiRequest<{results: Recording[]}>(`/classrooms/recordings/${suffix}`, {}, true);
    setItems(data.results || []);
    setMessage("");
  }, [search]);

  useEffect(() => {
    if (!getAccessToken()) { setMessage("Please sign in to access lesson recordings."); return; }
    apiRequest<{role:string;is_admin?:boolean}>("/auth/me/", {}, true)
      .then(data => { setIsAdmin(Boolean(data.is_admin || data.role === "admin")); })
      .catch(error => { setMessage(error instanceof Error ? error.message : "Could not load recordings."); });
  }, []);

  useEffect(() => {
    if (!getAccessToken()) return;
    const timer = window.setTimeout(() => {
      load().catch(error => setMessage(error instanceof Error ? error.message : "Could not load recordings."));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!items.some(item => item.status === "processing" || item.status === "starting" || item.status === "recording")) return;
    const timer = window.setInterval(() => load().catch(() => undefined), 10000);
    return () => window.clearInterval(timer);
  }, [items, load]);

  async function manage(id: string, action: "disable" | "enable" | "delete") {
    if (action === "delete" && !window.confirm("Permanently delete this recording and its MP4 file? This cannot be undone.")) return;
    setBusy(id);
    try {
      await apiRequest(`/classrooms/recordings/${id}/manage/`, {
        method: "POST",
        body: JSON.stringify({action})
      }, true);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update recording.");
    } finally {
      setBusy("");
    }
  }

  const fmtDuration = (seconds: number) => seconds ? `${Math.floor(seconds / 60)} min` : "Processing";
  const fmtSize = (bytes: number) => bytes ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : "—";

  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">LEARNING LIBRARY</div>
    <h1 className="page-title">Lesson recordings</h1>
    <p className="page-lead">Revisit completed classes, search by subject, topic or subtopic, and download MP4 lessons for offline study.</p>
    <div className="panel" style={{marginBottom:20}}>
      <input aria-label="Search recordings" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search subject, topic, subtopic, teacher…" style={{width:"100%",maxWidth:620}}/>
    </div>
    {message && <div className="notice">{message} {message.toLowerCase().includes("sign in") && <Link href="/login">Sign in</Link>}</div>}
    <section className="panel">
      <h2 style={{marginTop:0}}>{items.length} {items.length === 1 ? "recording" : "recordings"}</h2>
      {items.length ? <div style={{display:"grid",gap:14}}>
        {items.map(item => <article key={item.id} style={{padding:16,border:"1px solid #e3e7ef",borderRadius:14,display:"grid",gap:10}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
            <div>
              <strong>{item.title}</strong>
              <div className="muted" style={{marginTop:5}}>{item.subject} · {item.teacher}</div>
              {(item.topic || item.subtopic) && <div className="muted" style={{marginTop:4}}>{item.topic}{item.subtopic ? " · " + item.subtopic : ""}</div>}
              <div className="muted" style={{marginTop:4}}>{new Date(item.created_at).toLocaleString()} · {fmtDuration(item.duration_seconds)} · {fmtSize(item.file_size_bytes)}</div>
            </div>
            <span className="status-pill">{item.status}</span>
          </div>
          {item.watch_url && <video controls preload="none" src={item.watch_url} style={{width:"100%",maxHeight:480,borderRadius:10,background:"#111"}} />}
          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
            {item.download_url && <a className="button" href={item.download_url}>Download MP4</a>}
            {isAdmin && <>
              <button className="button button-outline" disabled={busy===item.id} onClick={()=>manage(item.id,item.is_enabled?"disable":"enable")}>{item.is_enabled?"Disable for learners":"Enable for learners"}</button>
              <button className="button button-outline" disabled={busy===item.id} onClick={()=>manage(item.id,"delete")}>Permanently delete</button>
            </>}
          </div>
        </article>)}
      </div> : <p className="muted">No recordings match your search yet. Completed lessons will appear here after their MP4 files finish processing.</p>}
    </section>
  </main><SiteFooter/></>;
}
