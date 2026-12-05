"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LiveKitRoom,
  VideoConference,
  RoomAudioRenderer,
  useRoomContext,
  useParticipants,
  GridLayout,
  ParticipantTile,
  useTracks,
} from "@livekit/components-react";
import { RoomEvent, Track, type Participant } from "livekit-client";
import { apiRequest } from "@/lib/api";

type Props = {
  serverUrl: string;
  token: string;
  title: string;
  subject: string;
  roomName: string;
  lessonId: string;
  role: "teacher" | "student";
  teacherIdentity: string;
};

function ZoomMeetingChrome({ title, subject, roomName, lessonId, role, teacherIdentity, onToggleFullscreen, isFullscreen }: Omit<Props,"serverUrl"|"token"> & {onToggleFullscreen:()=>void;isFullscreen:boolean}) {
  const room = useRoomContext();
  const router = useRouter();
  const participants = useParticipants();
  const allTracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: false });
  const [classroomView, setClassroomView] = useState<"teacher_only"|"everyone">("teacher_only");
  const [speakerPermissions,setSpeakerPermissions] = useState<Record<string,boolean>>({});
  const visibleTracks = role === "teacher" || classroomView === "everyone"
    ? allTracks
    : allTracks.filter(track => track.participant.identity === teacherIdentity || speakerPermissions[track.participant.identity] === true);
  const [activeSpeakerIdentity, setActiveSpeakerIdentity] = useState<string | null>(null);
  useEffect(() => {
    const onActiveSpeakersChanged = (speakers: Participant[]) => {
      const visibleSpeaker = speakers.find(speaker =>
        visibleTracks.some(track => track.participant.identity === speaker.identity)
      );
      setActiveSpeakerIdentity(visibleSpeaker?.identity ?? null);
    };
    room.on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakersChanged);
    return () => { room.off(RoomEvent.ActiveSpeakersChanged, onActiveSpeakersChanged); };
  }, [room, visibleTracks]);
  const activeSpeakerTracks = activeSpeakerIdentity
    ? visibleTracks.filter(track => track.participant.identity === activeSpeakerIdentity)
    : [];
  const stageTracks = activeSpeakerTracks.length ? activeSpeakerTracks : visibleTracks;
  const [panel, setPanel] = useState<"reactions"|"info"|"participants"|null>(null);
  const [waiting, setWaiting] = useState<Array<{id:string;name:string}>>([]);
  const [waitingLoading, setWaitingLoading] = useState(false);
  const [moderationMessage,setModerationMessage] = useState("");
  const [speakingAllowed,setSpeakingAllowed] = useState(false);
  const [microphoneOn,setMicrophoneOn] = useState(false);
  const [cameraOn,setCameraOn] = useState(true);
  const [screenShareOn,setScreenShareOn] = useState(false);
  const [screenShareNoticeVisible,setScreenShareNoticeVisible] = useState(true);
  // Detect the real browser API; Android Chrome may not expose screen capture.
  const screenShareSupported = typeof window !== "undefined" && window.isSecureContext && typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getDisplayMedia === "function";
  const [reaction, setReaction] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const onData = (payload: Uint8Array, participant?: Participant) => {
      try {
        const message = JSON.parse(new TextDecoder().decode(payload));
        if (message?.type === "sciencehub-speaking-permission") {
          if (participant?.identity !== teacherIdentity || typeof message.identity !== "string" || typeof message.allow !== "boolean") return;
          setSpeakerPermissions(prev => ({ ...prev, [message.identity]: message.allow }));
          if (message.identity === room.localParticipant.identity) {
            setSpeakingAllowed(message.allow);
            if (!message.allow) {
              void room.localParticipant.setMicrophoneEnabled(false);
              void room.localParticipant.setCameraEnabled(false);
              setMicrophoneOn(false);
              setCameraOn(false);
            }
          }
          return;
        }
        if (message?.type === "sciencehub-classroom-view") {
          if (participant?.identity !== teacherIdentity || (message.value !== "teacher_only" && message.value !== "everyone")) return;
          setClassroomView(message.value);
          return;
        }
        if (message?.type === "sciencehub-reaction" && typeof message.value === "string") {
          setReaction(message.value);
          setToast((participant?.name || "A participant") + " reacted " + message.value);
          window.setTimeout(() => setToast(""), 2600);
          window.setTimeout(() => setReaction(""), 1800);
        }
      } catch { /* Ignore unrelated room data packets. */ }
    };
    room.on(RoomEvent.DataReceived, onData);
    return () => { room.off(RoomEvent.DataReceived, onData); };
  }, [room, teacherIdentity]);

  useEffect(()=>{
    if(role==="student") {
      void room.localParticipant.setMicrophoneEnabled(false).then(()=>setMicrophoneOn(false)).catch(()=>{});
      void room.localParticipant.setCameraEnabled(false).then(()=>setCameraOn(false)).catch(()=>{});
    } else {
      setMicrophoneOn(room.localParticipant.isMicrophoneEnabled);
      setCameraOn(room.localParticipant.isCameraEnabled);
    }
  },[room,role]);

  useEffect(() => {
    if (role !== "teacher") return;
    const publishMode = () => room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({type:"sciencehub-classroom-view",value:classroomView})), {reliable:true});
    void publishMode().catch(()=>{});
    room.on(RoomEvent.ParticipantConnected, publishMode);
    return () => { room.off(RoomEvent.ParticipantConnected, publishMode); };
  }, [room, role, classroomView]);

  async function setSpeakingPermission(identity:string,allow:boolean) {
    try {
      await apiRequest(`/classrooms/lessons/${lessonId}/participants/speaking-permission/`,{method:"POST",body:JSON.stringify({participant_identity:identity,allow})},true);
      setSpeakerPermissions(prev=>({...prev,[identity]:allow}));
      await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({type:"sciencehub-speaking-permission",identity,allow})),{reliable:true});
      setToast(allow?"Learner may now participate.":"Learner microphone permission revoked.");
      window.setTimeout(()=>setToast(""),2200);
    } catch(err) { setToast(err instanceof Error?err.message:"Could not update speaking permission."); }
  }

  async function toggleMicrophone() {
    if(role==="student" && !speakingAllowed) return;
    try { await room.localParticipant.setMicrophoneEnabled(!microphoneOn); setMicrophoneOn(!microphoneOn); }
    catch { setToast("Could not change microphone. Check browser permission."); }
  }
  async function toggleCamera() {
    if(role==="student" && !speakingAllowed) return;
    try { await room.localParticipant.setCameraEnabled(!cameraOn); setCameraOn(!cameraOn); }
    catch { setToast("Could not change camera. Check browser permission."); }
  }

  async function toggleScreenShare() {
    if (role === "student" && !speakingAllowed) {
      setToast("The teacher must allow you to participate before you can share your screen.");
      return;
    }
    try {
      await room.localParticipant.setScreenShareEnabled(!screenShareOn);
      setScreenShareOn(!screenShareOn);
      setToast(!screenShareOn ? "You are sharing your screen." : "Screen sharing stopped.");
      window.setTimeout(() => setToast(""), 2200);
    } catch {
      setToast(screenShareSupported
        ? "Screen sharing was blocked. Check browser permissions and try again."
        : "This browser/device does not support screen sharing. Please join from desktop Chrome or Edge.");
      window.setTimeout(() => setToast(""), 4200);
    }
  }

  async function changeClassroomView(value:"teacher_only"|"everyone") {
    setClassroomView(value);
    try { await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({type:"sciencehub-classroom-view",value})), {reliable:true}); }
    catch { setToast("Could not update the classroom view."); }
  }

  async function sendReaction(value:string) {
    try {
      if (room.state !== "connected") {
        throw new Error("You are not connected to the live classroom. Rejoin and try again.");
      }
      const payload = new TextEncoder().encode(JSON.stringify({
        type: "sciencehub-reaction",
        value,
      }));
      await room.localParticipant.publishData(payload, {
        reliable: true,
        topic: "sciencehub-reaction",
      });
      setReaction(value);
      setToast("You reacted " + value);
      setPanel(null);
      window.setTimeout(() => setToast(""), 2200);
      window.setTimeout(() => setReaction(""), 1600);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Unknown LiveKit error";
      setToast("Reaction failed: " + detail);
      window.setTimeout(() => setToast(""), 5000);
    }
  }

  async function loadWaitingRoom() {
    setWaitingLoading(true);
    try { const result=await apiRequest<{requests:Array<{id:string;name:string}>}>(`/classrooms/lessons/${lessonId}/waiting-room/queue/`,{method:"GET"},true); setWaiting(result.requests); setModerationMessage(""); }
    catch(err) { setModerationMessage(err instanceof Error?err.message:"Could not load the waiting room."); }
    finally { setWaitingLoading(false); }
  }
  async function moveToWaitingRoom(participant:{identity:string;name?:string}) {
    try { await apiRequest(`/classrooms/lessons/${lessonId}/participants/waiting-room/`,{method:"POST",body:JSON.stringify({participant_identity:participant.identity,participant_name:participant.name||"Participant"})},true); setModerationMessage(`${participant.name||"Participant"} was moved to the waiting room.`); await loadWaitingRoom(); }
    catch(err) { setModerationMessage(err instanceof Error?err.message:"Could not move participant."); }
  }
  async function decideWaiting(id:string,decision:"admit"|"deny") {
    try { await apiRequest(`/classrooms/lessons/${lessonId}/waiting-room/${id}/decision/`,{method:"POST",body:JSON.stringify({decision})},true); await loadWaitingRoom(); }
    catch(err) { setModerationMessage(err instanceof Error?err.message:"Could not update waiting-room request."); }
  }

  async function leaveClassroom() {
    const confirmed = window.confirm("Leave this live classroom?");
    if (!confirmed) return;
    try {
      await room.disconnect();
    } finally {
      router.push(role === "teacher" ? "/lecturer" : "/dashboard");
    }
  }

  async function copyMeetingLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setToast("Meeting link copied");
      window.setTimeout(() => setToast(""), 2200);
    } catch {
      setToast("Copy is unavailable in this browser");
    }
  }

  return <>
    <style jsx global>{`\n      .zoom-meeting-top{display:flex;align-items:center;justify-content:flex-start;gap:10px;flex-wrap:wrap;min-width:0}
      .zoom-primary-controls{display:flex;align-items:center;gap:6px;flex:0 0 auto;white-space:nowrap}
      .zoom-primary-controls button{width:38px;height:38px;min-width:38px;padding:0;display:grid;place-items:center;border:1px solid #555d69;border-radius:10px;background:#303640;color:#fff;cursor:pointer}
      .zoom-primary-controls button.zoom-control-active{background:#6901e7;border-color:#6901e7}
      .zoom-primary-controls button.zoom-control-off{background:#b52f45;border-color:#b52f45}
      .zoom-primary-controls button.zoom-control-leave{width:auto;min-width:62px;padding:0 12px;background:#b52f45;border-color:#b52f45;font-weight:700}
      .zoom-primary-controls svg{width:18px;height:18px}
      .zoom-meeting-title{flex:1 1 180px;min-width:0}
      .zoom-meeting-title>div{min-width:0}
      .zoom-meeting-title strong,.zoom-meeting-title small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .zoom-top-actions{display:flex;align-items:center;justify-content:flex-end;gap:7px!important;flex:1 1 100%;width:100%;min-width:0;flex-wrap:wrap!important}
      .zoom-top-actions>*{flex:0 0 auto;max-width:100%;min-width:0}
      .zoom-top-actions button,.zoom-top-actions select{box-sizing:border-box;min-height:38px;white-space:nowrap;line-height:1.15}
      .zoom-top-actions .zoom-view-mode-select{max-width:150px;padding:0 9px;font-size:12px}
      .zoom-top-actions .zoom-view-mode-label{font-size:11px;white-space:nowrap}
      .zoom-top-actions .zoom-student-mic-button{max-width:130px;padding:0 10px;font-size:11px}
      .zoom-participant-count{white-space:nowrap;flex:0 0 auto}
      @media(max-width:700px){
        .zoom-meeting-top{align-items:center;gap:7px;padding:8px 10px}
        .zoom-primary-controls{gap:4px}
        .zoom-primary-controls button{width:34px;height:34px;min-width:34px}
        .zoom-primary-controls button.zoom-control-leave{width:auto;min-width:52px;padding:0 8px;font-size:11px}
        .zoom-meeting-title{flex:1 1 100%;width:100%}
        .zoom-top-actions{justify-content:flex-start;gap:6px!important;flex:1 1 100%;width:100%;row-gap:7px!important}
        .zoom-top-actions button,.zoom-top-actions select{min-height:36px;font-size:11px}
        .zoom-top-actions .zoom-view-mode-select{max-width:132px}
        .zoom-top-actions .zoom-student-mic-button{max-width:112px;padding:0 8px}
        .zoom-top-actions .zoom-screen-share-button{width:36px!important;min-width:36px!important;height:36px!important}
        .zoom-screen-share-button svg{width:17px;height:17px}
        .zoom-top-actions .zoom-leave-button{padding:0 10px}
        .zoom-participant-count{font-size:11px}
      }\n      .zoom-top-actions .zoom-screen-share-button{width:38px!important;min-width:38px!important;height:38px!important;padding:0!important;display:grid;place-items:center;border-radius:11px!important}\n      .zoom-screen-share-button svg{width:19px;height:19px}\n      .zoom-top-actions .zoom-screen-share-button.is-sharing{background:#b52f45!important;border-color:#b52f45!important}\n      .zoom-moderation-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;border:1px solid #3c424c;border-radius:12px;background:#292e36;color:#fff}\n      .zoom-moderation-row>span{min-width:0;overflow-wrap:anywhere;font-size:12px}\n      .zoom-moderation-row>div{display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end}\n      .zoom-moderation-row button{min-height:34px;padding:0 11px;border:1px solid #6901e7;border-radius:9px;background:#6901e7;color:#fff;font-size:10px;font-weight:800;cursor:pointer}\n      .zoom-moderation-row button+button{background:#343b46;border-color:#535c69}\n      .zoom-waiting-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:24px 0 12px}\n      .zoom-waiting-header>div{min-width:0}\n      .zoom-waiting-heading{font-size:16px!important;margin:0 0 5px!important}\n      .zoom-waiting-header p{margin:0;color:#aeb6c2;font-size:11px}\n      .zoom-refresh-waiting{width:38px;height:38px;display:grid;place-items:center;margin:0;padding:0;font-size:22px!important;border-radius:11px!important}\n      .zoom-refresh-waiting:disabled{opacity:.55;cursor:wait}\n      .zoom-refresh-waiting span.is-spinning{display:block;animation:zoom-wait-spin .8s linear infinite}\n      @keyframes zoom-wait-spin{to{transform:rotate(360deg)}}\n      .zoom-waiting-list{display:grid;gap:9px}\n      .zoom-waiting-card{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;border:1px solid #3c424c;border-radius:14px;background:#292e36}\n      .zoom-waiting-person{display:flex;align-items:center;gap:10px;min-width:0}\n      .zoom-waiting-avatar{width:39px;height:39px;flex:none;display:grid;place-items:center;border-radius:50%;background:#45346a;color:#d8c2ff;font-weight:800;font-size:15px}\n      .zoom-waiting-person strong,.zoom-waiting-person small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n      .zoom-waiting-person strong{font-size:12px;color:#fff}\n      .zoom-waiting-person small{font-size:10px;color:#aeb6c2;margin-top:4px}\n      .zoom-waiting-actions{display:flex;gap:7px;flex:none}\n      .zoom-waiting-actions button{min-height:36px;padding:0 13px;border:1px solid #535c69;border-radius:9px;background:#343b46;color:#fff;font-size:10px;font-weight:800;cursor:pointer}\n      .zoom-waiting-actions .zoom-waiting-admit{background:#6901e7;border-color:#6901e7}\n      .zoom-waiting-empty{min-height:112px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:20px;border:1px dashed #4a515d;border-radius:14px;background:#292e36;color:#c7ced8;text-align:center;font-size:11px}\n      .zoom-waiting-empty-icon{width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:#1f513e;color:#83e0b2;font-size:17px}\n      .zoom-waiting-empty strong{font-size:12px;color:#fff}\n      .zoom-waiting-empty small{font-size:10px;color:#aeb6c2}\n      @media(max-width:700px){.zoom-top-actions{gap:4px!important}.zoom-top-actions .zoom-screen-share-button{width:30px!important;min-width:30px!important;height:30px!important}.zoom-screen-share-button svg{width:16px;height:16px}.zoom-waiting-card{align-items:flex-start;flex-direction:column}.zoom-waiting-actions{width:100%}.zoom-waiting-actions button{flex:1}.zoom-moderation-row{align-items:flex-start;flex-direction:column}.zoom-moderation-row>div{width:100%;justify-content:stretch}.zoom-moderation-row button{flex:1}}\n    `}</style>
    <div className="zoom-meeting-top">
      <div className="zoom-primary-controls" aria-label="Call controls">
        <button type="button" className={microphoneOn?"zoom-control-active":"zoom-control-off"} onClick={toggleMicrophone} disabled={role==="student"&&!speakingAllowed} aria-label={microphoneOn?"Mute microphone":"Unmute microphone"} title={role==="student"&&!speakingAllowed?"Microphone locked by teacher":microphoneOn?"Mute microphone":"Unmute microphone"}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg></button>
        <button type="button" className={cameraOn?"zoom-control-active":"zoom-control-off"} onClick={toggleCamera} disabled={role==="student"&&!speakingAllowed} aria-label={cameraOn?"Turn camera off":"Turn camera on"} title={role==="student"&&!speakingAllowed?"Camera locked until the host invites you to discuss":cameraOn?"Turn camera off":"Turn camera on"}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="m16 10 5-3v10l-5-3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg></button>
        <button type="button" className={"zoom-screen-share-button"+(screenShareOn?" is-sharing":"")} disabled={!screenShareSupported || (role==="student"&&!speakingAllowed)} onClick={toggleScreenShare} aria-label={screenShareOn?"Stop sharing screen":"Share screen"} title={!screenShareSupported?"Screen sharing is not available on this device":role==="student"&&!speakingAllowed?"The teacher must allow participation first":screenShareOn?"Stop sharing screen":"Share screen"}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M8 21h8M12 17v4M9 10l3-3 3 3M12 7v7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
        <button type="button" className="zoom-control-leave" onClick={leaveClassroom} title="Leave this live classroom">Leave</button>
      </div>
      <div className="zoom-meeting-title">
        <span className="zoom-live-dot" />
        <div><strong>{title}</strong><small>{subject} · Live lesson</small></div>
      </div>
      <div className="zoom-top-actions">
        {role==="teacher" && <select aria-label="Learner screen mode" value={classroomView} onChange={event=>changeClassroomView(event.target.value as "teacher_only"|"everyone")} className="zoom-view-mode-select"><option value="teacher_only">Teacher only</option><option value="everyone">Show everyone</option></select>}
        {role==="student" && <span className="zoom-view-mode-label">{classroomView==="teacher_only"?"Teacher view":"Group view"}</span>}
        <span className="zoom-participant-count">♧ {participants.length}</span>
        <button type="button" onClick={onToggleFullscreen} aria-label={isFullscreen?"Exit fullscreen":"Enter fullscreen"} title={isFullscreen?"Exit fullscreen":"Enter fullscreen"}>{isFullscreen?"⤢":"⛶"}</button>
        {role==="teacher" && <button type="button" onClick={()=>{setPanel(panel==="participants"?null:"participants");loadWaitingRoom();}} aria-label="Manage participants">♧</button>}
        {role==="teacher" ? <button type="button" onClick={()=>setPanel(panel==="info"?null:"info")} aria-label="Meeting information">ⓘ</button> : <button type="button" onClick={()=>setPanel(panel==="info"?null:"info")} aria-label="Type a message to the host" title="Message the host">✉</button>}
      </div>
    </div>

    {!screenShareSupported && screenShareNoticeVisible && <div className="zoom-screen-share-notice" role="status"><span>Screen sharing is not supported by this browser environment. You can still join, watch, use your camera and microphone. To share a screen, open this lesson in desktop Chrome or Edge.</span><button type="button" className="zoom-screen-share-notice-close" aria-label="Dismiss screen sharing message" onClick={()=>setScreenShareNoticeVisible(false)}>×</button></div>}

    <div className="zoom-call-stage">
      <GridLayout tracks={stageTracks}><ParticipantTile /></GridLayout>
      {reaction && <div className="zoom-reaction-float" aria-live="polite">{reaction}</div>}
      {toast && <div className="zoom-call-toast" role="status">{toast}</div>}
    </div>

    <div className="zoom-quick-reaction" aria-label="Quick reactions">
      {role === "student" && <button type="button" className="zoom-hand-button" onClick={()=>sendReaction("✋")}>✋ <span>Raise hand</span></button>}
      {["🎉","👍","❤️","😂","😮"].map(value=><button type="button" key={value} onClick={()=>sendReaction(value)} aria-label={"Send "+value}>{value}</button>)}
      <button type="button" onClick={()=>setPanel(panel==="reactions"?null:"reactions")} aria-label="More reactions">•••</button>
    </div>

    {panel==="reactions" && <div className="zoom-sheet-backdrop" onClick={()=>setPanel(null)}>
      <section className="zoom-sheet" onClick={event=>event.stopPropagation()}>
        <div className="zoom-sheet-handle" />
        <button type="button" className="zoom-sheet-close" onClick={()=>setPanel(null)}>×</button>
        <h2>Reactions</h2>
        {role === "student" && <button className="zoom-sheet-raise" type="button" onClick={()=>sendReaction("✋")}>✋ Raise hand</button>}
        <div className="zoom-reaction-grid">
          {["✅","❌","⏪","⏩","☕","👏","👍","❤️","😂","😮","🎉","👀","🙏","💡"].map(value=>
            <button type="button" key={value} onClick={()=>sendReaction(value)}>{value}</button>
          )}
        </div>
      </section>
    </div>}

    {panel==="participants" && role==="teacher" && <div className="zoom-sheet-backdrop" onClick={()=>setPanel(null)}>
      <section className="zoom-sheet zoom-info-sheet" onClick={event=>event.stopPropagation()}>
        <div className="zoom-sheet-handle" />
        <button type="button" className="zoom-sheet-close" onClick={()=>setPanel(null)}>×</button>
        <h2>Participants · {participants.length}</h2>
        <p className="zoom-moderation-help">Invite a learner to discuss to give them microphone and camera access. Their voice and video will then be available to the class. You can end their turn at any time.</p>
        <div className="zoom-moderation-list">
          {participants.filter(p=>!p.isLocal).map(p=><div className="zoom-moderation-row" key={p.identity}>
            <span><strong>{p.name||p.identity}</strong><small style={{display:"block",opacity:.7,marginTop:3}}>{speakerPermissions[p.identity]?"Participating · mic and camera enabled":"Listening · mic and camera locked"}</small></span><div><button type="button" onClick={()=>setSpeakingPermission(p.identity,!speakerPermissions[p.identity])}>{speakerPermissions[p.identity]?"End discussion":"Invite to discuss"}</button><button type="button" onClick={()=>moveToWaitingRoom({identity:p.identity,name:p.name})}>Move to waiting room</button></div>
          </div>)}
          {participants.filter(p=>!p.isLocal).length===0 && <p className="muted">No other participants are connected yet. They will appear here when they join.</p>}
        </div>
        <div className="zoom-waiting-header"><div><h3 className="zoom-waiting-heading">Waiting room</h3><p>{waiting.length} {waiting.length===1?"person":"people"} waiting to join</p></div><button type="button" className="zoom-refresh-waiting" onClick={loadWaitingRoom} disabled={waitingLoading} aria-label="Refresh waiting room" title="Refresh waiting room"><span className={waitingLoading?"is-spinning":""}>↻</span></button></div>
        {waitingLoading && waiting.length===0 ? <div className="zoom-waiting-empty">Checking for people waiting…</div> : waiting.length===0 ? <div className="zoom-waiting-empty"><span className="zoom-waiting-empty-icon">✓</span><strong>No one is waiting</strong><small>New join requests will appear here.</small></div> : <div className="zoom-waiting-list">{waiting.map(entry=><div className="zoom-waiting-card" key={entry.id}><div className="zoom-waiting-person"><span className="zoom-waiting-avatar">{(entry.name||"P").trim().charAt(0).toUpperCase()}</span><div><strong>{entry.name||"Participant"}</strong><small>Waiting for approval</small></div></div><div className="zoom-waiting-actions"><button type="button" className="zoom-waiting-admit" onClick={()=>decideWaiting(entry.id,"admit")}>Admit</button><button type="button" className="zoom-waiting-remove" onClick={()=>decideWaiting(entry.id,"deny")}>Remove</button></div></div>)}</div>}
        {moderationMessage && <p className="zoom-moderation-message" role="status">{moderationMessage}</p>}
      </section>
    </div>}

    {panel==="info" && <div className="zoom-sheet-backdrop" onClick={()=>setPanel(null)}>
      <section className="zoom-sheet zoom-info-sheet" onClick={event=>event.stopPropagation()}>
        <div className="zoom-sheet-handle" />
        <button type="button" className="zoom-sheet-close" onClick={()=>setPanel(null)}>×</button>
        <h2>Meeting info</h2>
        <h3>{title}</h3>
        <button type="button" className="zoom-copy-link" onClick={copyMeetingLink}>Copy meeting link</button>
        <dl>
          <dt>Subject</dt><dd>{subject}</dd>
          
          <dt>Participants</dt><dd>{participants.length}</dd>
          <dt>Platform</dt><dd>Science Hub Live Classroom</dd>
        </dl>
      </section>
    </div>}
  </>;
}

export default function ZoomLiveRoom(props:Props) {
  const roomElement = useRef<HTMLDivElement>(null);
  const [choiceMade,setChoiceMade] = useState(false);
  const [isFullscreen,setIsFullscreen] = useState(false);
  const [fullscreenError,setFullscreenError] = useState("");

  useEffect(()=>{
    const sync=()=>setIsFullscreen(document.fullscreenElement===roomElement.current);
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);

  async function toggleFullscreen() {
    setFullscreenError("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (roomElement.current?.requestFullscreen) await roomElement.current.requestFullscreen();
      else setFullscreenError("Fullscreen is not supported by this browser. You can continue in normal view.");
    } catch {
      setFullscreenError("Your browser did not allow fullscreen. Continue in normal view or use the fullscreen button again.");
    }
  }

  async function chooseFullscreen() {
    await toggleFullscreen();
    setChoiceMade(true);
  }

  return <div ref={roomElement} className={"zoom-live-room"+(isFullscreen?" zoom-is-fullscreen":"")}>
    <LiveKitRoom serverUrl={props.serverUrl} token={props.token} connect video data-l audio={props.role === "teacher"} options={{adaptiveStream:true,dynacast:true}} style={{height:"100%"}}>
      <ZoomMeetingChrome title={props.title} subject={props.subject} roomName={props.roomName} lessonId={props.lessonId} role={props.role} teacherIdentity={props.teacherIdentity} onToggleFullscreen={toggleFullscreen} isFullscreen={isFullscreen}/>
      <RoomAudioRenderer />
    </LiveKitRoom>
    {!choiceMade && <div className="zoom-fullscreen-choice" role="dialog" aria-modal="true" aria-labelledby="zoom-fullscreen-title">
      <section className="zoom-fullscreen-card">
        <div className="zoom-fullscreen-icon">⛶</div>
        <h2 id="zoom-fullscreen-title">How would you like to join?</h2>
        <p>For the best classroom experience, open the live lesson in fullscreen. You can change this at any time.</p>
        <button type="button" className="zoom-fullscreen-primary" onClick={chooseFullscreen}>Enter fullscreen</button>
        <button type="button" className="zoom-fullscreen-secondary" onClick={()=>setChoiceMade(true)}>Continue in normal view</button>
        {fullscreenError && <small role="status">{fullscreenError}</small>}
      </section>
    </div>}
    {fullscreenError && choiceMade && <div className="zoom-call-toast" role="status">{fullscreenError}</div>}
  </div>;
}
