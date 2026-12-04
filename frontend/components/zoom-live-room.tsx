"use client";

import { useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  VideoConference,
  RoomAudioRenderer,
  useRoomContext,
  useParticipants,
} from "@livekit/components-react";
import { RoomEvent, type Participant } from "livekit-client";

type Props = {
  serverUrl: string;
  token: string;
  title: string;
  subject: string;
  roomName: string;
};

function ZoomMeetingChrome({ title, subject, roomName, onToggleFullscreen, isFullscreen }: Omit<Props,"serverUrl"|"token"> & {onToggleFullscreen:()=>void;isFullscreen:boolean}) {
  const room = useRoomContext();
  const participants = useParticipants();
  const [panel, setPanel] = useState<"reactions"|"info"|null>(null);
  const [reaction, setReaction] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const onData = (payload: Uint8Array, participant?: Participant) => {
      try {
        const message = JSON.parse(new TextDecoder().decode(payload));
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
  }, [room]);

  async function sendReaction(value:string) {
    try {
      await room.localParticipant.publishData(
        new TextEncoder().encode(JSON.stringify({type:"sciencehub-reaction",value})),
        { reliable:true }
      );
      setReaction(value);
      setToast("You reacted " + value);
      setPanel(null);
      window.setTimeout(() => setToast(""), 2200);
      window.setTimeout(() => setReaction(""), 1600);
    } catch {
      setToast("Could not send reaction. Check your connection.");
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
        <span className="zoom-participant-count">♧ {participants.length}</span>
        <button type="button" onClick={onToggleFullscreen} aria-label={isFullscreen?"Exit fullscreen":"Enter fullscreen"} title={isFullscreen?"Exit fullscreen":"Enter fullscreen"}>{isFullscreen?"⤢":"⛶"}</button>
        <button type="button" onClick={()=>setPanel(panel==="info"?null:"info")} aria-label="Meeting information">ⓘ</button>
      </div>
    </div>

    <div className="zoom-call-stage">
      <VideoConference />
      {reaction && <div className="zoom-reaction-float" aria-live="polite">{reaction}</div>}
      {toast && <div className="zoom-call-toast" role="status">{toast}</div>}
    </div>

    <div className="zoom-quick-reaction" aria-label="Quick reactions">
      <button type="button" className="zoom-hand-button" onClick={()=>sendReaction("✋")}>✋ <span>Raise hand</span></button>
      {["🎉","👍","❤️","😂","😮"].map(value=><button type="button" key={value} onClick={()=>sendReaction(value)} aria-label={"Send "+value}>{value}</button>)}
      <button type="button" onClick={()=>setPanel(panel==="reactions"?null:"reactions")} aria-label="More reactions">•••</button>
    </div>

    {panel==="reactions" && <div className="zoom-sheet-backdrop" onClick={()=>setPanel(null)}>
      <section className="zoom-sheet" onClick={event=>event.stopPropagation()}>
        <div className="zoom-sheet-handle" />
        <button type="button" className="zoom-sheet-close" onClick={()=>setPanel(null)}>×</button>
        <h2>Reactions</h2>
        <button className="zoom-sheet-raise" type="button" onClick={()=>sendReaction("✋")}>✋ Raise hand</button>
        <div className="zoom-reaction-grid">
          {["✅","❌","⏪","⏩","☕","👏","👍","❤️","😂","😮","🎉","👀","🙏","💡"].map(value=>
            <button type="button" key={value} onClick={()=>sendReaction(value)}>{value}</button>
          )}
        </div>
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
      <ZoomMeetingChrome title={props.title} subject={props.subject} roomName={props.roomName} onToggleFullscreen={toggleFullscreen} isFullscreen={isFullscreen}/>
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
