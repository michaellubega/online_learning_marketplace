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
  const visibleTracks = role === "teacher" || classroomView === "everyone" ? allTracks : allTracks.filter(track => track.participant.identity === teacherIdentity);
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
  const [moderationMessage,setModerationMessage] = useState("");
  const [speakingAllowed,setSpeakingAllowed] = useState(false);
  const [microphoneOn,setMicrophoneOn] = useState(false);
  const [screenShareOn,setScreenShareOn] = useState(false);
  const [screenShareNoticeVisible,setScreenShareNoticeVisible] = useState(true);
  // Detect the real browser API; Android Chrome may not expose screen capture.
  const screenShareSupported = typeof window !== "undefined" && window.isSecureContext && typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getDisplayMedia === "function";
  const [speakerPermissions,setSpeakerPermissions] = useState<Record<string,boolean>>({});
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
              setMicrophoneOn(false);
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
    if(role!=="student") return;
    void room.localParticipant.setMicrophoneEnabled(false).then(()=>setMicrophoneOn(false)).catch(()=>{});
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

  async function toggleStudentMicrophone() {
    if(!speakingAllowed) return;
    try { await room.localParticipant.setMicrophoneEnabled(!microphoneOn); setMicrophoneOn(!microphoneOn); }
    catch { setToast("Could not change microphone. Check browser permission."); }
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
    try { const result=await apiRequest<{requests:Array<{id:string;name:string}>}>(`/classrooms/lessons/${lessonId}/waiting-room/queue/`,{method:"GET"},true); setWaiting(result.requests); setModerationMessage(""); }
    catch(err) { setModerationMessage(err instanceof Error?err.message:"Could not load the waiting room."); }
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
    <div className="zoom-meeting-top">
      <div className="zoom-meeting-title">
        <span className="zoom-live-dot" />
        <div><strong>{title}</strong><small>{subject} · Live lesson</small></div>
      </div>
      <div className="zoom-top-actions">
        {role==="teacher" && <select aria-label="Learner screen mode" value={classroomView} onChange={event=>changeClassroomView(event.target.value as "teacher_only"|"everyone")} className="zoom-view-mode-select"><option value="teacher_only">Teacher only</option><option value="everyone">Show everyone</option></select>}
        {role==="student" && <><span className="zoom-view-mode-label">{classroomView==="teacher_only"?"Teacher view":"Group view"}</span><button type="button" disabled={!speakingAllowed} onClick={toggleStudentMicrophone} className="zoom-student-mic-button" title={!speakingAllowed?"The teacher has not opened discussion yet":microphoneOn?"Mute microphone":"Turn on microphone"}>{microphoneOn?"Mute mic":speakingAllowed?"Join discussion":"Mic locked"}</button></>}
        <button type="button" className="zoom-screen-share-button" disabled={!screenShareSupported || (role==="student" && !speakingAllowed)} onClick={toggleScreenShare} title={!screenShareSupported?"Screen capture is not available in this browser/device. Try desktop Chrome or Edge.":role==="student" && !speakingAllowed?"The teacher must allow participation first":screenShareOn?"Stop sharing screen":"Share your screen"}>{screenShareOn?"Stop sharing":screenShareSupported?"Share screen":"Screen share unavailable"}</button>
        <button type="button" className="zoom-leave-button" onClick={leaveClassroom} title="Leave this live classroom">Leave</button>
        <span className="zoom-participant-count">♧ {participants.length}</span>
        <button type="button" onClick={onToggleFullscreen} aria-label={isFullscreen?"Exit fullscreen":"Enter fullscreen"} title={isFullscreen?"Exit fullscreen":"Enter fullscreen"}>{isFullscreen?"⤢":"⛶"}</button>
        {role==="teacher" && <button type="button" onClick={()=>{setPanel(panel==="participants"?null:"participants");loadWaitingRoom();}} aria-label="Manage participants">♧</button>}
        <button type="button" onClick={()=>setPanel(panel==="info"?null:"info")} aria-label="Meeting information">ⓘ</button>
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
        <p className="zoom-moderation-help">Move a disruptive participant to the waiting room. They will be disconnected and cannot return until you admit them again.</p>
        <div className="zoom-moderation-list">
          {participants.filter(p=>!p.isLocal).map(p=><div className="zoom-moderation-row" key={p.identity}>
            <span>{p.name||p.identity}</span><div><button type="button" onClick={()=>setSpeakingPermission(p.identity,!speakerPermissions[p.identity])}>{speakerPermissions[p.identity]?"Revoke mic":"Allow to speak"}</button><button type="button" onClick={()=>moveToWaitingRoom({identity:p.identity,name:p.name})}>Move to waiting room</button></div>
          </div>)}
          {participants.filter(p=>!p.isLocal).length===0 && <p className="muted">No other participants are connected.</p>}
        </div>
        <h3 className="zoom-waiting-heading">Waiting room · {waiting.length}</h3>
        <button type="button" className="zoom-refresh-waiting" onClick={loadWaitingRoom}>Refresh waiting room</button>
        {waiting.map(entry=><div className="zoom-moderation-row" key={entry.id}>
          <span>{entry.name}</span><div><button type="button" onClick={()=>decideWaiting(entry.id,"admit")}>Admit</button><button type="button" onClick={()=>decideWaiting(entry.id,"deny")}>Remove</button></div>
        </div>)}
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
          <dt>Meeting room</dt><dd>{roomName}</dd>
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
    <LiveKitRoom serverUrl={props.serverUrl} token={props.token} connect audio video data-l options={{adaptiveStream:true,dynacast:true}} style={{height:"100%"}}>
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
