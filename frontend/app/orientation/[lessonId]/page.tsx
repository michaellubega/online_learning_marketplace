"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LiveKitRoom, VideoConference, RoomAudioRenderer } from "@livekit/components-react";
import "@livekit/components-styles";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest } from "@/lib/api";

type Connection={provider:"livekit";server_url:string;room_name:string;token:string;role:"host"|"student";lesson:{title:string;subject_name:string;starts_at:string;duration_minutes:number}};
export default function PublicOrientationPage(){
 const {lessonId}=useParams<{lessonId:string}>();
 const [hostCode,setHostCode]=useState("");
 const [connection,setConnection]=useState<Connection|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function join(host:boolean){
  setBusy(true);setError("");
  try{
   const result=await apiRequest<Connection>(host?`/classrooms/public-lessons/${lessonId}/host-token/`:`/classrooms/public-lessons/${lessonId}/join-token/`,{method:"POST",body:JSON.stringify(host?{host_code:hostCode}:{})});
   setConnection(result);
  }catch(e){setError(e instanceof Error?e.message:"Unable to join the lesson.");}
  finally{setBusy(false);}
 }
 return <><SiteHeader/><main className="page-shell">
  <div className="page-kicker">THE SCIENCE HUB · FREE ORIENTATION</div>
  {!connection?<section className="panel" style={{maxWidth:760,margin:"24px auto"}}>
   <h1 className="page-title">You're invited!</h1>
   <p className="page-lead">Join the Science Hub orientation meeting. It is free and open to everyone. No account or payment is required.</p>
   <div style={{padding:18,background:"#f2f5fc",borderRadius:12,margin:"20px 0"}}><strong>Friday, 4 December 2026</strong><p style={{margin:"6px 0 0"}}>2:30 PM–3:30 PM East Africa Time (Kampala)</p></div>
   <button className="button" disabled={busy} onClick={()=>join(false)}>{busy?"Connecting…":"Join as a student / guest"}</button>
   <hr style={{margin:"28px 0",border:0,borderTop:"1px solid #e1e5ed"}}/>
   <h2>Host access</h2><p className="muted">The meeting host enters the private access code to receive presenter privileges.</p>
   <label htmlFor="host-code" style={{display:"block",fontWeight:650,marginBottom:8}}>Host access code</label>
   <input id="host-code" type="password" autoComplete="current-password" value={hostCode} onChange={e=>setHostCode(e.target.value)} placeholder="Enter host code" style={{display:"block",width:"100%",maxWidth:380,minHeight:48,padding:12,border:"1px solid #cbd2df",borderRadius:8,marginBottom:12}}/>
   <button className="button button-outline" disabled={busy||!hostCode.trim()} onClick={()=>join(true)}>{busy?"Verifying…":"Join as host"}</button>
   {error&&<p role="alert" style={{color:"#b42318",marginTop:14}}>{error}</p>}
   <p className="muted" style={{marginTop:20,fontSize:13}}>Please allow microphone and camera access when your browser asks.</p>
  </section>:<>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",margin:"18px 0"}}><div><h1 style={{fontSize:28,margin:"0 0 6px"}}>{connection.lesson.title}</h1><p className="muted" style={{margin:0}}>You joined as {connection.role}</p></div><span className="status-pill">LiveKit Cloud</span></div>
   <div style={{height:"min(72vh,760px)",minHeight:480,borderRadius:14,overflow:"hidden",background:"#101814"}}><LiveKitRoom serverUrl={connection.server_url} token={connection.token} connect audio video data options={{adaptiveStream:true,dynacast:true}} style={{height:"100%"}}><VideoConference/><RoomAudioRenderer/></LiveKitRoom></div>
  </>}
  <p style={{marginTop:20}}><Link href="/">← Back to home</Link></p>
 </main><SiteFooter/></>;
}
