"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import ZoomLiveRoom from "@/components/zoom-live-room";
import "@livekit/components-styles";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest } from "@/lib/api";

type GuestConnection = { server_url:string; room_name:string; token:string; teacher_identity:string; lesson:{title:string;subject_name:string | null} };
type WaitingStatus = { status:"waiting"|"admitted"|"denied"; server_url?:string; room_name?:string; token?:string; teacher_identity?:string; lesson?:{title:string;subject_name:string | null} };

export default function GuestLessonJoinPage() {
  const { lessonId } = useParams<{lessonId:string}>();
  const [name,setName] = useState("");
  const [requestId,setRequestId] = useState("");
  const [status,setStatus] = useState<"idle"|"waiting"|"admitted"|"denied">("idle");
  const [connection,setConnection] = useState<GuestConnection|null>(null);
  const [error,setError] = useState("");
  const [sending,setSending] = useState(false);

  useEffect(()=>{
    if (!requestId || status!=="waiting") return;
    let active=true;
    const check=async()=>{
      try {
        const result=await apiRequest<WaitingStatus>("/classrooms/public-lessons/"+lessonId+"/waiting-room/"+requestId+"/status/");
        if (!active) return;
        if (result.status==="denied") setStatus("denied");
        if (result.status==="admitted" && result.token && result.server_url && result.room_name && result.lesson && result.teacher_identity) {
          setConnection({server_url:result.server_url,room_name:result.room_name,token:result.token,teacher_identity:result.teacher_identity,lesson:result.lesson});
          setStatus("admitted");
        }
      } catch(err) {
        if(active) setError(err instanceof Error?err.message:"Could not check your waiting-room status.");
      }
    };
    check();
    const timer=window.setInterval(check,3000);
    return ()=>{active=false;window.clearInterval(timer);};
  },[requestId,status,lessonId]);

  async function requestEntry(event:React.FormEvent) {
    event.preventDefault();
    setSending(true);setError("");
    try {
      const result=await apiRequest<{request_id:string;status:"waiting"}>("/classrooms/public-lessons/"+lessonId+"/waiting-room/",{
        method:"POST",body:JSON.stringify({name:name.trim()}),
      });
      setRequestId(result.request_id);setStatus("waiting");
    } catch(err) {
      setError(err instanceof Error?err.message:"Could not enter the waiting room.");
    } finally {setSending(false);}
  }

  return <>{!connection && <SiteHeader/>}<main className={connection ? "zoom-page-shell" : "page-shell"}>
    <div className="page-kicker">SCIENCE HUB · GUEST ACCESS</div>
    {connection ? <>
      <h1 className="page-title">{connection.lesson.title}</h1><p className="page-lead">{connection.lesson.subject_name || "General Meeting"} · You have been admitted.</p>
      <ZoomLiveRoom serverUrl={connection.server_url} token={connection.token} title={connection.lesson.title} subject={connection.lesson.subject_name || "General Meeting"} roomName={connection.room_name} lessonId={lessonId} role="student" teacherIdentity={connection.teacher_identity}/>
    </> : <section className="panel" style={{maxWidth:620,margin:"30px auto"}}>
      <h1 className="page-title" style={{fontSize:30}}>Join the live lesson</h1>
      {status==="idle" && <><p className="page-lead">Enter your name to request entry. The teacher will admit you from the waiting room.</p>
        <form onSubmit={requestEntry} style={{display:"grid",gap:14}}>
          <label>Your name<input required maxLength={120} value={name} onChange={event=>setName(event.target.value)} placeholder="Enter your name" style={{display:"block",width:"100%",marginTop:6}}/></label>
          <button className="button" type="submit" disabled={sending}>{sending?"Requesting entry…":"Enter waiting room"}</button>
        </form></>}
      {status==="waiting" && <div className="notice">Your request has been sent. Keep this page open while the teacher reviews your entry.</div>}
      {status==="denied" && <div className="notice">The teacher did not admit this request. You can contact the teacher for assistance.</div>}
      {error && <p className="notice">{error}</p>}
      <p className="muted" style={{marginTop:18}}><Link href="/">Return to Science Hub</Link></p>
    </section>}
  </main>{!connection && <SiteFooter/>}</>;
}
