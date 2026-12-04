"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LiveKitRoom, VideoConference, RoomAudioRenderer } from "@livekit/components-react";
import "@livekit/components-styles";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, getAccessToken } from "@/lib/api";

type JoinDetails = {
  provider: "livekit";
  server_url: string;
  room_name: string;
  token: string;
  role: "teacher" | "student";
  lesson: { title: string; subject_name: string; starts_at: string; duration_minutes: number; is_free?: boolean };
};

type WaitingGuest = { id:string; name:string };

export default function ClassroomPage() {
  const params = useParams<{ lessonId: string }>();
  const [details, setDetails] = useState<JoinDetails | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [hostCode, setHostCode] = useState("");
  const [queue, setQueue] = useState<WaitingGuest[]>([]);
  const [queueMessage, setQueueMessage] = useState("");
  const [showQueue, setShowQueue] = useState(false);

  async function refreshQueue(code:string) {
    if (!code.trim()) return;
    try {
      const result = await apiRequest<{requests:WaitingGuest[]}>("/classrooms/public-lessons/" + params.lessonId + "/waiting-room/queue/", { method:"POST", body:JSON.stringify({host_code:code}) });
      setQueue(result.requests);
      setQueueMessage("");
    } catch (err) {
      setQueueMessage(err instanceof Error ? err.message : "Could not load the waiting room.");
    }
  }

  useEffect(() => {
    if (!getAccessToken()) {
      setError("Please sign in before joining this classroom.");
      setLoading(false);
      return;
    }
    apiRequest<JoinDetails>(`/classrooms/lessons/${params.lessonId}/join-token/`, { method: "POST" }, true)
      .then(setDetails)
      .catch((err) => setError(err.message || "Unable to join this classroom."))
      .finally(() => setLoading(false));
  }, [params.lessonId]);

  useEffect(() => {
    if (!showQueue || !hostCode.trim()) return;
    refreshQueue(hostCode);
    const timer = window.setInterval(() => refreshQueue(hostCode), 4000);
    return () => window.clearInterval(timer);
  }, [showQueue, hostCode, params.lessonId]);

  async function decide(id:string, decision:"admit"|"deny") {
    try {
      await apiRequest("/classrooms/public-lessons/" + params.lessonId + "/waiting-room/" + id + "/decision/", {
        method:"POST", body:JSON.stringify({host_code:hostCode, decision}),
      });
      await refreshQueue(hostCode);
    } catch (err) {
      setQueueMessage(err instanceof Error ? err.message : "Could not update the waiting room.");
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="page-shell">
        <div className="page-kicker">LIVE CLASSROOM</div>
        {loading && <div className="notice">Preparing your secure classroom connection…</div>}
        {error && <section className="panel"><h1 className="page-title">Unable to join</h1><p className="muted">{error}</p><Link className="button" href="/dashboard">Return to dashboard</Link></section>}
        {details && (
          <>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,flexWrap:"wrap",margin:"18px 0"}}>
              <div><h1 style={{fontSize:28,margin:"0 0 6px"}}>{details.lesson.title}</h1><p className="muted" style={{margin:0}}>{details.lesson.subject_name} · {details.role}</p></div>
              <span className="status-pill">Connected to LiveKit Cloud</span>
            </div>
            {details.role === "teacher" && details.lesson.is_free && <section className="panel" style={{marginBottom:16}}>
              <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
                <div><strong>Guest waiting room</strong><p className="muted" style={{margin:"4px 0 0"}}>Enter the private host code to review and admit visitors.</p></div>
                <button className="button button-outline" type="button" onClick={()=>setShowQueue(value=>!value)}>{showQueue?"Hide waiting room":"Manage waiting room"}</button>
              </div>
              {showQueue && <div style={{marginTop:14}}>
                <form onSubmit={event=>{event.preventDefault();refreshQueue(hostCode);}} style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  <input type="password" value={hostCode} onChange={event=>setHostCode(event.target.value)} placeholder="Private host code" autoComplete="off"/>
                  <button className="button" type="submit">Unlock queue</button>
                </form>
                {queueMessage && <p className="notice">{queueMessage}</p>}
                {hostCode && <div style={{display:"grid",gap:8,marginTop:12}}>
                  {queue.length===0 ? <p className="muted">No guests are waiting.</p> : queue.map(guest=><div key={guest.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,padding:10,border:"1px solid #e3e7ef",borderRadius:10}}>
                    <strong>{guest.name}</strong><div style={{display:"flex",gap:8}}><button className="button" type="button" onClick={()=>decide(guest.id,"admit")}>Admit</button><button className="button button-outline" type="button" onClick={()=>decide(guest.id,"deny")}>Deny</button></div>
                  </div>)}
                </div>}
              </div>}
            </section>}
            <div style={{height:"min(72vh,760px)",minHeight:480,borderRadius:14,overflow:"hidden",background:"#101814"}}>
              <LiveKitRoom serverUrl={details.server_url} token={details.token} connect audio video data-l options={{adaptiveStream:true,dynacast:true}} style={{height:"100%"}}>
                <VideoConference />
                <RoomAudioRenderer />
              </LiveKitRoom>
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
