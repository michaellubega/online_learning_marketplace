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

  return <><SiteHeader/><main className={`library-page${message==="Loading recordings…"?" is-loading":""}`}>
    <section className="library-intro"><div className="library-intro-copy"><div className="library-breadcrumb"><span>LEARNING LIBRARY</span><i>/</i><span>YOUR SAVED MOMENTS</span></div><h1>Your lessons,<br/><em>on repeat.</em></h1><p>Revisit a great class whenever it suits you. Search by subject, topic or teacher, then save an MP4 for offline study.</p></div><aside className="library-feature" aria-label="On-demand learning"><div className="library-feature-orbit library-feature-orbit-one"/><div className="library-feature-orbit library-feature-orbit-two"/><span className="library-feature-icon" aria-hidden="true">◷</span><span className="library-feature-kicker">ON-DEMAND LEARNING</span><strong>Good lessons<br/>stay with you.</strong><div className="library-feature-footer"><i/> PICK UP WHERE YOU LEFT OFF</div></aside></section>
    <section className="library-toolbar"><div className="library-count"><span className="library-count-icon" aria-hidden="true">▣</span><div><strong>{items.length}</strong><span>{search.trim()?"matching ":""}{items.length===1?"recording":"recordings"} in your library</span></div></div><label className="library-search"><span aria-hidden="true">⌕</span><input type="search" aria-label="Search recordings" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search your recordings"/><kbd>⌕</kbd></label></section>
    {message && message!=="Loading recordings…" && <div className="library-message" role="status">{message} {message.toLowerCase().includes("sign in") && <Link href="/login">Sign in</Link>}</div>}
    {message==="Loading recordings…"&&<div className="library-loading" role="status"><span/><div><strong>Gathering your recordings</strong><small>Your learning library is getting ready.</small></div></div>}
    {items.length ? <section className="recording-grid" aria-label="Lesson recordings">{items.map(item=><article className="recording-card" key={item.id}><div className="recording-card-top"><span className="recording-card-icon" aria-hidden="true">▶</span><span className="recording-status">{item.status}</span></div><div className="recording-card-body"><span className="recording-subject">{item.subject}</span><h2>{item.title}</h2><p className="recording-teacher">With {item.teacher}</p>{(item.topic||item.subtopic)&&<p className="recording-topic">{item.topic}{item.subtopic?` · ${item.subtopic}`:""}</p>}<div className="recording-metadata"><span>◷ &nbsp;{fmtDuration(item.duration_seconds)}</span><span>↓ &nbsp;{fmtSize(item.file_size_bytes)}</span><span>{new Date(item.created_at).toLocaleDateString()}</span></div></div>{item.watch_url&&<video className="recording-video" controls preload="none" src={item.watch_url} aria-label={`Play ${item.title}`}/>}<div className="recording-card-actions">{item.download_url&&<a className="button" href={item.download_url}>Download MP4 <span aria-hidden="true">↓</span></a>}{isAdmin&&<><button className="button button-outline" disabled={busy===item.id} onClick={()=>manage(item.id,item.is_enabled?"disable":"enable")}>{item.is_enabled?"Disable for learners":"Enable for learners"}</button><button className="recording-delete" disabled={busy===item.id} onClick={()=>manage(item.id,"delete")}>Permanently delete</button></>}</div></article>)}</section>:<section className="library-empty"><div className="library-empty-art" aria-hidden="true"><span>▶</span><i/><b/></div><div className="page-kicker">YOUR PERSONAL LEARNING LIBRARY</div><h2>{search.trim()?"No recordings found":"Your next replay is on its way."}</h2><p>{search.trim()?"Try another subject, topic or teacher, or clear your search to see your full library.":"Completed lessons will appear here once their recordings finish processing. In the meantime, discover a live class or explore a new subject."}</p><div className="library-empty-actions">{search.trim()&&<button className="button button-outline" onClick={()=>setSearch("")}>Clear search</button>}<Link className="button" href="/live-lessons">Explore live lessons <span aria-hidden="true">→</span></Link></div><span className="library-empty-footnote">A good class is always worth revisiting.</span></section>}
    <section className="library-bottom-note"><span aria-hidden="true">✦</span><p>Every replay is another chance to make an idea your own.</p></section>
  </main><SiteFooter/></>;
}
