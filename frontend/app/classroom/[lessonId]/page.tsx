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
  lesson: { title: string; subject_name: string; starts_at: string; duration_minutes: number };
};

export default function ClassroomPage() {
  const params = useParams<{ lessonId: string }>();
  const [details, setDetails] = useState<JoinDetails | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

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
