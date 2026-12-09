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
import { AudioPresets, RoomEvent, Track, VideoPresets, type Participant } from "livekit-client";
import { apiRequest } from "@/lib/api";

type NativeScreenShareBridge = {
  startScreenShare: (serverUrl: string, token: string, roomName: string) => void;
  stopScreenShare: () => void;
  setFullscreen?: (enabled: boolean) => void;
};
declare global {
  interface Window {
    LiveLearnNative?: NativeScreenShareBridge;
    LiveLearnNativeScreenShareState?: (active: boolean, message?: string) => void;
  }
}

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
  const [screenShareOn,setScreenShareOn] = useState(false);
  const visibleTracks = role === "teacher" || classroomView === "everyone"
    ? allTracks
    : allTracks.filter(track => track.participant.identity === teacherIdentity || track.participant.identity === `${teacherIdentity}-screen` || speakerPermissions[track.participant.identity] === true);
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
  const teacherCameraTracks = visibleTracks.filter(track => track.source === Track.Source.Camera && track.participant.identity === teacherIdentity);
  const activeSpeakerTracks = activeSpeakerIdentity
    ? visibleTracks.filter(track => track.participant.identity === activeSpeakerIdentity)
    : [];
  const screenShareTracks = visibleTracks.filter(track => track.source === Track.Source.ScreenShare);
  // Never render a screen-share stream back onto the display that is currently
  // being captured. Android MediaProjection captures the whole display, so showing
  // the native "-screen" participant here feeds the encoded video back into itself.
  // Other participants still receive and render the published track normally.
  const stageScreenShareTracks = screenShareOn
    ? screenShareTracks.filter(track =>
        track.participant.identity !== room.localParticipant.identity &&
        !track.participant.identity.endsWith("-screen")
      )
    : screenShareTracks;
  // Show only one screen share when viewing another participant's presentation.
  const stageTracks = stageScreenShareTracks.length
    ? [stageScreenShareTracks[0]]
    : classroomView === "everyone"
      ? visibleTracks.filter(track => track.source === Track.Source.Camera)
      : teacherCameraTracks.length
        ? teacherCameraTracks
        : activeSpeakerTracks.length
          ? activeSpeakerTracks
          : visibleTracks.filter(track => track.source !== Track.Source.ScreenShare);
  // Keep the learner's own camera visible during screen sharing, without
  // rendering the local screen-share track back into its own captured display.
  const learnerSelfViewTracks = role === "student" && screenShareOn
    ? allTracks.filter(track => track.participant.identity === room.localParticipant.identity && track.source === Track.Source.Camera)
    : [];
  const [panel, setPanel] = useState<"reactions"|"info"|"participants"|null>(null);
  const [waiting, setWaiting] = useState<Array<{id:string;name:string}>>([]);
  const [waitingLoading, setWaitingLoading] = useState(false);
  const [moderationMessage,setModerationMessage] = useState("");
  const [speakingAllowed,setSpeakingAllowed] = useState(false);
  const [invitationPending,setInvitationPending] = useState(false);
  const [invitationAccepted,setInvitationAccepted] = useState(false);
  const [devicePermissionsReady,setDevicePermissionsReady] = useState(false);
  const [microphoneOn,setMicrophoneOn] = useState(false);
  const [cameraOn,setCameraOn] = useState(false);
  const [screenShareNoticeVisible,setScreenShareNoticeVisible] = useState(true);
  // Android app uses native MediaProjection; browsers use getDisplayMedia.
  const screenShareSupported = typeof window !== "undefined" && ((role === "teacher" && Boolean(window.LiveLearnNative)) || (window.isSecureContext && typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getDisplayMedia === "function"));
  const [reaction, setReaction] = useState("");
  const [toast, setToast] = useState("");
  const [privateMessages,setPrivateMessages] = useState<Array<{id:string;from:string;text:string}>>([]);
  const [handRaises,setHandRaises] = useState<Array<{identity:string;name:string}>>([]);
  const [messageDraft,setMessageDraft] = useState("");
  const [announcementDraft,setAnnouncementDraft] = useState("");
  const [announcements,setAnnouncements] = useState<Array<{id:string;from:string;text:string}>>([]);
  const [handRaised,setHandRaised] = useState(false);
  const [messageStatus,setMessageStatus] = useState("");
  const [keyboardInset,setKeyboardInset] = useState(0);
  const [visualHeight,setVisualHeight] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined" || !window.LiveLearnNative) return;
    window.LiveLearnNativeScreenShareState = (active, message) => {
      setScreenShareOn(active);
      setToast(message || (active ? "You are sharing your screen." : "Screen sharing stopped."));
      window.setTimeout(() => setToast(""), 2800);
    };
    return () => { window.LiveLearnNativeScreenShareState = undefined; };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateViewport = () => {
      const keyboardHeight = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      setKeyboardInset(keyboardHeight);
      setVisualHeight(viewport.height);
    };
    updateViewport();
    viewport.addEventListener("resize", updateViewport);
    viewport.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);
    return () => {
      viewport.removeEventListener("resize", updateViewport);
      viewport.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
    };
  }, []);

  useEffect(() => {
    const onData = (payload: Uint8Array, participant?: Participant) => {
      try {
        const message = JSON.parse(new TextDecoder().decode(payload));
        if (message?.type === "sciencehub-speaking-permission") {
          if (participant?.identity !== teacherIdentity || typeof message.identity !== "string" || typeof message.allow !== "boolean") return;
          setSpeakerPermissions(prev => ({ ...prev, [message.identity]: message.allow }));
          if (message.identity === room.localParticipant.identity) {
            setSpeakingAllowed(message.allow);
            if (message.allow) {
              setInvitationPending(true);
              setInvitationAccepted(false);
            } else {
              setInvitationPending(false);
              setInvitationAccepted(false);
              void room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
              void room.localParticipant.setCameraEnabled(false).catch(() => {});
              setMicrophoneOn(false);
              setCameraOn(false);
              setToast("The teacher ended your turn. Your microphone and camera are off.");
              window.setTimeout(() => setToast(""), 3000);
            }
          }
          return;
        }
        if (message?.type === "sciencehub-classroom-view") {
          if (participant?.identity !== teacherIdentity || (message.value !== "teacher_only" && message.value !== "everyone")) return;
          setClassroomView(message.value);
          return;
        }
        if (message?.type === "livelearn-private-message" && role === "teacher" && typeof message.text === "string" && participant) {
          setPrivateMessages(prev=>[{id:String(Date.now())+participant.identity,from:participant.name||participant.identity,text:message.text},...prev].slice(0,50));
          setToast("Private message from "+(participant.name||"a learner"));
          window.setTimeout(()=>setToast(""),3000);
          return;
        }
        if (message?.type === "livelearn-announcement" && role === "student" && typeof message.text === "string") {
          setAnnouncements(prev=>[{id:String(Date.now()),from:"Host",text:message.text},...prev].slice(0,20));
          setToast("Host announcement: "+message.text);window.setTimeout(()=>setToast(""),5000);return;
        }
        if (message?.type === "livelearn-hand-raise" && role === "teacher" && participant) {
          setHandRaises(prev=>message.raised?(prev.some(x=>x.identity===participant.identity)?prev:[...prev,{identity:participant.identity,name:participant.name||participant.identity}]):prev.filter(x=>x.identity!==participant.identity));
          if(message.raised){setToast((participant.name||"A learner")+" raised a hand");window.setTimeout(()=>setToast(""),3000);}
          return;
        }
        if (message?.type === "livelearn-hand-ack" && role === "student") {
          setHandRaised(false);setToast("The host acknowledged your hand.");window.setTimeout(()=>setToast(""),3000);return;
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

  // LiveKit permission updates are authoritative. Do not depend only on a
  // one-time data packet: that packet can be missed during a reconnect.
  useEffect(() => {
    if (role !== "student") return;
    const syncPublishPermission = () => {
      const allowed = room.localParticipant.permissions?.canPublish === true;
      setSpeakingAllowed(allowed);
      if (allowed) {
        setInvitationPending(true);
        setInvitationAccepted(false);
      } else if (speakingAllowed) {
        setInvitationPending(false);
        setInvitationAccepted(false);
        void room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
        void room.localParticipant.setCameraEnabled(false).catch(() => {});
        setMicrophoneOn(false);
        setCameraOn(false);
        setToast("The teacher ended your turn. Your microphone and camera are off.");
        window.setTimeout(() => setToast(""), 3000);
      }
    };
    room.on(RoomEvent.ParticipantPermissionsChanged, syncPublishPermission);
    syncPublishPermission();
    return () => {
      room.off(RoomEvent.ParticipantPermissionsChanged, syncPublishPermission);
    };
  }, [room, role, speakingAllowed]);


  // Pull persisted messages so delivery works even when a participant briefly reconnects.
  useEffect(() => {
    let active = true;
    const refreshMessages = async () => {
      try {
        const result = await apiRequest<{messages:Array<{id:string;kind:"private"|"announcement";text:string;sender_name:string;created_at:string}>}>(
          `/classrooms/lessons/${lessonId}/messages/`, {method:"GET"}, true
        );
        if (!active) return;
        setPrivateMessages(result.messages.filter(item=>item.kind==="private").map(item=>({
          id:item.id, from:item.sender_name, text:item.text
        })));
        setAnnouncements(result.messages.filter(item=>item.kind==="announcement").map(item=>({
          id:item.id, from:item.sender_name, text:item.text
        })));
      } catch {
        // The room may still be connecting or the lesson may have just ended.
      }
    };
    void refreshMessages();
    const timer = window.setInterval(()=>void refreshMessages(), 3000);
    return () => { active=false; window.clearInterval(timer); };
  }, [lessonId, role]);

  useEffect(()=>{
    if(role==="student") {
      void room.localParticipant.setMicrophoneEnabled(false).then(()=>setMicrophoneOn(false)).catch(()=>{});
      void room.localParticipant.setCameraEnabled(false).then(()=>setCameraOn(false)).catch(()=>{});
    } else {
      setMicrophoneOn(room.localParticipant.isMicrophoneEnabled);
      setCameraOn(room.localParticipant.isCameraEnabled);
    }
  },[room,role]);

  // Keep the visible controls in sync with LiveKit's actual published tracks,
  // including permission failures, device changes, and teacher revocations.
  useEffect(() => {
    const syncMediaState = () => {
      setMicrophoneOn(room.localParticipant.isMicrophoneEnabled);
      setCameraOn(room.localParticipant.isCameraEnabled);
    };
    room.on(RoomEvent.LocalTrackPublished, syncMediaState);
    room.on(RoomEvent.LocalTrackUnpublished, syncMediaState);
    room.on(RoomEvent.TrackMuted, syncMediaState);
    room.on(RoomEvent.TrackUnmuted, syncMediaState);
    syncMediaState();
    return () => {
      room.off(RoomEvent.LocalTrackPublished, syncMediaState);
      room.off(RoomEvent.LocalTrackUnpublished, syncMediaState);
      room.off(RoomEvent.TrackMuted, syncMediaState);
      room.off(RoomEvent.TrackUnmuted, syncMediaState);
    };
  }, [room]);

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
      await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({type:"sciencehub-speaking-permission",identity,allow})),{reliable:true,destinationIdentities:[identity]});
      setToast(allow?"Learner may now participate.":"Learner microphone permission revoked.");
      window.setTimeout(()=>setToast(""),2200);
    } catch(err) { setToast(err instanceof Error?err.message:"Could not update speaking permission."); }
  }

  async function requestDevicePermissions() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) throw new Error("Open this lesson using its secure HTTPS address.");
      // Request each device independently. A denied camera must not prevent
      // microphone permission (or vice versa) from being granted.
      let granted = 0;
      // Keep requests sequential: Android WebView has one pending native
      // permission request at a time.
      for (const constraints of [{audio:true}, {video:true}] as MediaStreamConstraints[]) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          granted += 1;
          stream.getTracks().forEach(track => track.stop());
        } catch {
          // Continue to request the other device independently.
        }
      }
      if (granted === 0) throw new Error("Neither device was granted. Check Android app permissions and browser site settings.");
      setDevicePermissionsReady(true);
      setToast(granted === 2
        ? "Microphone and camera access are ready. They remain off until you accept an invitation."
        : "One device was allowed. You can still join; check the denied device permission if needed.");
      window.setTimeout(() => setToast(""), 4500);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Permission was not granted.";
      setToast("Allow camera and microphone access in your browser or phone settings, then tap Allow devices again. " + detail);
      window.setTimeout(() => setToast(""), 6500);
    }
  }

  async function toggleMicrophone() {
    if (role === "student" && (!speakingAllowed || !invitationAccepted)) {
      setToast("Wait for the teacher to invite you, then accept the invitation.");
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        throw new Error("Open the lesson using its secure HTTPS address in Chrome.");
      }
      const shouldEnable = !room.localParticipant.isMicrophoneEnabled;
      if (shouldEnable) {
        let lastError: unknown = null;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            if (attempt > 0) await new Promise(resolve => window.setTimeout(resolve, 500 * attempt));
            await room.localParticipant.setMicrophoneEnabled(true);
            lastError = null;
            break;
          } catch (error) {
            lastError = error;
          }
        }
        if (lastError) throw lastError;
      } else {
        await room.localParticipant.setMicrophoneEnabled(false);
      }
      const enabled = room.localParticipant.isMicrophoneEnabled;
      setMicrophoneOn(enabled);
      setToast(enabled ? "Microphone is on. You can now speak." : "Microphone is muted.");
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Device access was denied.";
      setMicrophoneOn(room.localParticipant.isMicrophoneEnabled);
      setToast("Could not turn on microphone: " + detail + ". Make sure the teacher has invited you and microphone permission is allowed.");
    }
  }
  async function toggleCamera() {
    if (role === "student" && (!speakingAllowed || !invitationAccepted)) {
      setToast("Wait for the teacher to invite you, then accept the invitation.");
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        throw new Error("Open the lesson using its secure HTTPS address in Chrome.");
      }
      const shouldEnable = !room.localParticipant.isCameraEnabled;
      if (shouldEnable && screenShareOn) {
        const confirmed = window.confirm("Stop screen sharing first? LiveLearn can't use your camera and share your screen at the same time. Stop sharing and turn on your camera?");
        if (!confirmed) return;
        if (window.LiveLearnNative) window.LiveLearnNative.stopScreenShare();
        else await room.localParticipant.setScreenShareEnabled(false);
        setScreenShareOn(false);
      }
      if (shouldEnable) {
        let lastError: unknown = null;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            if (attempt > 0) await new Promise(resolve => window.setTimeout(resolve, 500 * attempt));
            await room.localParticipant.setCameraEnabled(true);
            lastError = null;
            break;
          } catch (error) {
            lastError = error;
          }
        }
        if (lastError) throw lastError;
      } else {
        await room.localParticipant.setCameraEnabled(false);
      }
      const enabled = room.localParticipant.isCameraEnabled;
      setCameraOn(enabled);
      setToast(enabled ? "Camera is on." : "Camera is off.");
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Device access was denied.";
      setToast("Could not turn on camera: " + detail + ". Make sure the teacher has invited you and camera permission is allowed.");
    }
  }

  async function acceptSpeakingInvitation() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        throw new Error("Open this lesson using its secure HTTPS address.");
      }
      // The invitation was granted by the teacher on the server. The learner's
      // tap is the explicit consent to publish. Try devices independently so
      // one unavailable camera cannot disable a working microphone.
      setInvitationAccepted(true);
      let micReady = false;
      let cameraReady = false;
      try {
        await room.localParticipant.setMicrophoneEnabled(true);
        micReady = true;
      } catch {
        micReady = false;
      }
      try {
        await room.localParticipant.setCameraEnabled(true);
        cameraReady = true;
      } catch {
        cameraReady = false;
      }
      setMicrophoneOn(micReady && room.localParticipant.isMicrophoneEnabled);
      setCameraOn(cameraReady && room.localParticipant.isCameraEnabled);
      if (!micReady && !cameraReady) {
        setInvitationAccepted(false);
        throw new Error("Both devices were blocked. Check Android app permissions and Chrome site permissions, then try again.");
      }
      setInvitationPending(false);
      setToast(micReady && cameraReady
        ? "You joined the discussion. Your microphone and camera are on."
        : micReady
          ? "You joined with your microphone. Camera access was denied; check camera permissions."
          : "You joined with your camera. Microphone access was denied; check microphone permissions.");
      window.setTimeout(() => setToast(""), 3500);
    } catch (err) {
      // If either device fails, stop both so a partially enabled learner
      // never remains live after the invitation flow reports an error.
      // Preserve a successfully enabled device; the failed device can be
      // retried from its own control after permissions are corrected.
      setMicrophoneOn(room.localParticipant.isMicrophoneEnabled);
      setCameraOn(room.localParticipant.isCameraEnabled);
      const anyDeviceOn = room.localParticipant.isMicrophoneEnabled || room.localParticipant.isCameraEnabled;
      setInvitationAccepted(anyDeviceOn);
      setInvitationPending(!anyDeviceOn);
      const detail = err instanceof Error ? err.message : "Device permission was denied.";
      setToast("Device access issue: " + detail + ". Check Android app permissions and Chrome site permissions.");
    }
  }

  function declineSpeakingInvitation() {
    setInvitationPending(false);
    setInvitationAccepted(false);
    setToast("You are still listening. You can accept if the teacher invites you again.");
    window.setTimeout(() => setToast(""), 3500);
  }

  async function toggleScreenShare() {
    if (role === "student" && (!speakingAllowed || !invitationAccepted)) {
      setToast("The teacher must allow you to participate before you can share your screen.");
      return;
    }
    if (!screenShareOn && room.localParticipant.isCameraEnabled) {
      const confirmed = window.confirm("Turn off your camera first? LiveLearn switches between camera video and screen sharing. Turn off your camera and start sharing your screen?");
      if (!confirmed) return;
      await room.localParticipant.setCameraEnabled(false);
      setCameraOn(false);
    }
    if (role === "teacher" && window.LiveLearnNative) {
      if (screenShareOn) { window.LiveLearnNative.stopScreenShare(); return; }
      try {
        const credentials = await apiRequest<{server_url:string;room_name:string;token:string}>(
          `/classrooms/lessons/${lessonId}/screen-share-token/`, {method:"POST"}, true
        );
        window.LiveLearnNative.startScreenShare(credentials.server_url, credentials.token, credentials.room_name);
        setToast("Approve Android screen capture to begin sharing.");
      } catch (err) {
        setToast(err instanceof Error ? err.message : "Could not prepare screen sharing.");
      }
      return;
    }
    try {
      if (!screenShareOn && room.localParticipant.isCameraEnabled) {
        const confirmed = window.confirm("Turn off your camera first? LiveLearn switches between camera video and screen sharing. Turn off your camera and start sharing your screen?");
        if (!confirmed) return;
        await room.localParticipant.setCameraEnabled(false);
        setCameraOn(false);
      }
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

  async function sendPrivateMessage() {
    const text=messageDraft.trim();if(!text)return;
    try {
      if(room.state!=="connected")throw new Error("You are not connected. Rejoin and try again.");
      await apiRequest(`/classrooms/lessons/${lessonId}/messages/`,{
        method:"POST",body:JSON.stringify({kind:"private",text})
      },true);
      setMessageDraft("");setMessageStatus("Message delivered privately to the host.");
    } catch(err){
      // Public guest learners may not have an account-backed session. Keep a
      // session-only LiveKit fallback for them; signed-in users use saved messages.
      try {
        await room.localParticipant.publishData(
          new TextEncoder().encode(JSON.stringify({type:"livelearn-private-message",text})),
          {reliable:true,destinationIdentities:[teacherIdentity]}
        );
        setMessageDraft("");setMessageStatus("Sent privately to the host for this session.");
      } catch {
        setMessageStatus(err instanceof Error?err.message:"Could not send your message.");
      }
    }
  }
  async function raiseOrLowerHand() {
    try {
      if(room.state!=="connected")throw new Error("You are not connected. Rejoin and try again.");
      const next=!handRaised;
      await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({type:"livelearn-hand-raise",raised:next})),{reliable:true,destinationIdentities:[teacherIdentity]});
      setHandRaised(next);setToast(next?"Your hand is raised. The host has been notified.":"You lowered your hand.");window.setTimeout(()=>setToast(""),2600);
    } catch(err){setToast(err instanceof Error?err.message:"Could not update your hand.");}
  }
  async function acknowledgeHand(identity:string) {
    try {await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({type:"livelearn-hand-ack"})),{reliable:true,destinationIdentities:[identity]});setHandRaises(prev=>prev.filter(x=>x.identity!==identity));}
    catch{setToast("Could not acknowledge that hand raise.");}
  }
  async function sharePrivateMessage(item:{id:string;from:string;text:string}) {
    try {
      await apiRequest(`/classrooms/lessons/${lessonId}/messages/`,{
        method:"POST",body:JSON.stringify({kind:"announcement",text:item.from+": "+item.text})
      },true);
      setToast("Message shared with class.");window.setTimeout(()=>setToast(""),2500);
    } catch(err){setToast(err instanceof Error?err.message:"Could not share the message.");}
  }
  async function sendAnnouncement() {
    const text=announcementDraft.trim();if(!text)return;
    try {
      await apiRequest(`/classrooms/lessons/${lessonId}/messages/`,{
        method:"POST",body:JSON.stringify({kind:"announcement",text})
      },true);
      setAnnouncementDraft("");setToast("Announcement sent to everyone.");window.setTimeout(()=>setToast(""),2500);
    } catch(err){
      try {
        await room.localParticipant.publishData(
          new TextEncoder().encode(JSON.stringify({type:"livelearn-announcement",text})),
          {reliable:true}
        );
        setAnnouncementDraft("");setToast("Announcement sent to connected learners for this session.");
      } catch {
        setToast(err instanceof Error?err.message:"Could not send the announcement.");
      }
    }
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
    <style jsx global>{`\n      .zoom-permission-backdrop{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:16px;background:rgba(5,8,15,.78);backdrop-filter:blur(5px);overflow-y:auto}
      .zoom-permission-card{width:min(100%,390px)!important;max-height:calc(100dvh - 32px);overflow-y:auto;padding:22px 20px!important;border-radius:18px!important}
      .zoom-permission-card h2{font-size:clamp(18px,4.8vw,22px);line-height:1.2}
      .zoom-permission-card p{font-size:14px;line-height:1.45}
      .zoom-permission-card button{font-size:14px;min-height:48px}
      @media(max-width:700px){.zoom-meeting-top{gap:6px;padding:7px 9px}.zoom-primary-controls{width:100%;justify-content:center;gap:7px}.zoom-primary-controls button.zoom-media-control{width:58px;min-width:58px;height:48px}.zoom-meeting-title{flex:1 1 100%;width:100%}.zoom-top-actions{width:100%;justify-content:flex-start}.zoom-screen-share-notice{display:none}.zoom-quick-reaction{position:relative;z-index:5;max-width:100%;overflow-x:auto;flex-wrap:nowrap;padding:7px 9px}.zoom-quick-reaction>button{flex:0 0 auto}.zoom-call-stage{min-height:0;overflow:hidden}}
      .zoom-permission-card{box-sizing:border-box;width:min(100%,420px);padding:26px 22px;border:1px solid #5a4a78;border-radius:20px;background:#20242d;color:#fff;text-align:center;box-shadow:0 22px 70px rgba(0,0,0,.45)}
      .zoom-permission-symbol{width:48px;height:48px;display:grid;place-items:center;margin:0 auto 14px;border-radius:50%;background:#40246c;color:#d8c2ff;font-size:24px}
      .zoom-permission-card h2{margin:0 0 10px;font-size:20px}
      .zoom-permission-card p{margin:0 0 20px;color:#c5cbd5;font-size:13px;line-height:1.55}
      .zoom-permission-card button{width:100%;min-height:46px;padding:10px 14px;border:0;border-radius:11px;background:#6901e7;color:#fff;font-size:13px;font-weight:800;cursor:pointer}
      .zoom-permission-card button.zoom-permission-secondary{margin-top:9px;border:1px solid #555d69;background:#303640}
      .zoom-permission-card small{display:block;margin-top:13px;color:#aeb6c2;font-size:11px;line-height:1.45}
      .zoom-meeting-top{display:flex;align-items:center;justify-content:flex-start;gap:10px;flex-wrap:wrap;min-width:0}
      .zoom-primary-controls{display:flex;align-items:center;gap:6px;flex:0 0 auto;white-space:nowrap}
      .zoom-primary-controls button{width:38px;height:38px;min-width:38px;padding:0;display:grid;place-items:center;border:1px solid #555d69;border-radius:10px;background:#303640;color:#fff;cursor:pointer}
      .zoom-primary-controls button.zoom-control-active{background:#6901e7;border-color:#6901e7}
      .zoom-primary-controls button.zoom-media-control{width:54px;min-width:54px;height:46px;gap:2px;border-radius:11px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:9px;font-weight:800;line-height:1}
      .zoom-primary-controls button.zoom-media-control svg{width:21px;height:21px}
      .zoom-primary-controls button.zoom-media-control:disabled{opacity:.58;cursor:not-allowed;filter:saturate(.55)}
      .zoom-quick-reaction{display:flex;align-items:center;gap:8px;min-width:0}
      .zoom-quick-reaction .zoom-message-button{margin-left:auto;min-width:76px;height:42px;padding:0 12px;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid #8050d5;border-radius:12px;background:#40246c;color:#fff;font-size:12px;font-weight:800;cursor:pointer}
      .zoom-quick-reaction .zoom-message-button svg{width:19px;height:19px;flex:none}
      .zoom-quick-reaction .zoom-message-button span{display:inline}
      @media(max-width:700px){.zoom-primary-controls button.zoom-media-control{width:48px;min-width:48px;height:44px}.zoom-quick-reaction{gap:6px}.zoom-quick-reaction .zoom-message-button{margin-left:auto;min-width:70px;height:40px;padding:0 9px}}
      .zoom-hand-count{display:inline-grid;place-items:center;min-width:17px;height:17px;margin-left:4px;padding:0 4px;border-radius:99px;background:#e34b62;color:white;font-size:10px;font-weight:800}
      .zoom-host-inbox,.zoom-host-announcement,.zoom-hand-raises,.zoom-student-announcements{display:grid;gap:10px;margin-top:18px}
      .zoom-host-inbox h3,.zoom-host-announcement h3,.zoom-hand-raises h3,.zoom-student-announcements h3{margin:0;color:#fff;font-size:14px}
      .zoom-host-announcement textarea,.zoom-private-message-input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #4a5260;border-radius:10px;background:#20252d;color:#fff;font:inherit;resize:vertical}
      .zoom-chat-composer{position:sticky;bottom:0;z-index:5;display:flex;align-items:flex-end;gap:9px;margin:18px -4px 0;padding:10px 4px max(10px,env(safe-area-inset-bottom));border-top:1px solid rgba(255,255,255,.08);background:#20242b}
      .zoom-chat-composer .zoom-private-message-input{flex:1;min-width:0;min-height:44px;max-height:132px;padding:12px 15px;border:1px solid #4a5260;border-radius:24px;background:#303640;line-height:1.4;resize:none;overflow-y:auto;outline:none}
      .zoom-chat-composer .zoom-private-message-input:focus{border-color:#8b5cf6;box-shadow:0 0 0 2px rgba(105,1,231,.18)}
      .zoom-chat-send{width:44px;height:44px;flex:none;display:grid;place-items:center;border:0;border-radius:50%;background:#6901e7;color:#fff;cursor:pointer}
      .zoom-chat-send svg{width:21px;height:21px}
      .zoom-chat-send:disabled{background:#555b66;color:#aab0bb;cursor:not-allowed}
      .zoom-info-sheet:has(.zoom-chat-composer){padding-bottom:0;overscroll-behavior:contain}
      @media(max-width:700px){.zoom-chat-composer{margin-top:14px}.zoom-chat-composer .zoom-private-message-input{font-size:16px}}
      .zoom-host-announcement button{min-height:38px;padding:0 14px;border:0;border-radius:9px;background:#6901e7;color:#fff;font-weight:800}
      .zoom-host-announcement button:disabled,.zoom-copy-link:disabled{opacity:.5;cursor:not-allowed}
      .zoom-student-announcements>div{padding:10px;border:1px solid #424a56;border-radius:10px;background:#292e36}
      .zoom-student-announcements p{margin:5px 0 0;color:#d8dee8;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}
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
      }\n      .zoom-top-actions .zoom-screen-share-button{width:38px!important;min-width:38px!important;height:38px!important;padding:0!important;display:grid;place-items:center;border-radius:11px!important}\n      .zoom-screen-share-button svg{width:19px;height:19px}\n      .zoom-top-actions .zoom-screen-share-button.is-sharing{background:#b52f45!important;border-color:#b52f45!important}\n      .zoom-sharing-banner{position:relative;z-index:30;display:flex;align-items:center;justify-content:center;gap:10px;min-height:46px;padding:8px 14px;background:#173d2e;border-bottom:1px solid #347b59;color:#e9fff2;font-size:13px;font-weight:700}\n      .zoom-sharing-indicator{width:9px;height:9px;flex:none;border-radius:50%;background:#38d98a;box-shadow:0 0 0 4px rgba(56,217,138,.16)}\n      .zoom-sharing-banner button{margin-left:8px;min-height:32px;padding:0 13px;border:1px solid #ff8792;border-radius:8px;background:#b52f45;color:#fff;font-size:11px;font-weight:800;cursor:pointer}\n      .zoom-moderation-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;border:1px solid #3c424c;border-radius:12px;background:#292e36;color:#fff}\n      .zoom-moderation-row>span{min-width:0;overflow-wrap:anywhere;font-size:12px}\n      .zoom-moderation-row>div{display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end}\n      .zoom-moderation-row button{min-height:34px;padding:0 11px;border:1px solid #6901e7;border-radius:9px;background:#6901e7;color:#fff;font-size:10px;font-weight:800;cursor:pointer}\n      .zoom-moderation-row button+button{background:#343b46;border-color:#535c69}\n      .zoom-waiting-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:24px 0 12px}\n      .zoom-waiting-header>div{min-width:0}\n      .zoom-waiting-heading{font-size:16px!important;margin:0 0 5px!important}\n      .zoom-waiting-header p{margin:0;color:#aeb6c2;font-size:11px}\n      .zoom-refresh-waiting{width:38px;height:38px;display:grid;place-items:center;margin:0;padding:0;font-size:22px!important;border-radius:11px!important}\n      .zoom-refresh-waiting:disabled{opacity:.55;cursor:wait}\n      .zoom-refresh-waiting span.is-spinning{display:block;animation:zoom-wait-spin .8s linear infinite}\n      @keyframes zoom-wait-spin{to{transform:rotate(360deg)}}\n      .zoom-waiting-list{display:grid;gap:9px}\n      .zoom-waiting-card{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;border:1px solid #3c424c;border-radius:14px;background:#292e36}\n      .zoom-waiting-person{display:flex;align-items:center;gap:10px;min-width:0}\n      .zoom-waiting-avatar{width:39px;height:39px;flex:none;display:grid;place-items:center;border-radius:50%;background:#45346a;color:#d8c2ff;font-weight:800;font-size:15px}\n      .zoom-waiting-person strong,.zoom-waiting-person small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n      .zoom-waiting-person strong{font-size:12px;color:#fff}\n      .zoom-waiting-person small{font-size:10px;color:#aeb6c2;margin-top:4px}\n      .zoom-waiting-actions{display:flex;gap:7px;flex:none}\n      .zoom-waiting-actions button{min-height:36px;padding:0 13px;border:1px solid #535c69;border-radius:9px;background:#343b46;color:#fff;font-size:10px;font-weight:800;cursor:pointer}\n      .zoom-waiting-actions .zoom-waiting-admit{background:#6901e7;border-color:#6901e7}\n      .zoom-waiting-empty{min-height:112px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:20px;border:1px dashed #4a515d;border-radius:14px;background:#292e36;color:#c7ced8;text-align:center;font-size:11px}\n      .zoom-waiting-empty-icon{width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:#1f513e;color:#83e0b2;font-size:17px}\n      .zoom-waiting-empty strong{font-size:12px;color:#fff}\n      .zoom-waiting-empty small{font-size:10px;color:#aeb6c2}\n      @media(max-width:700px){.zoom-top-actions{gap:4px!important}.zoom-top-actions .zoom-screen-share-button{width:30px!important;min-width:30px!important;height:30px!important}.zoom-screen-share-button svg{width:16px;height:16px}.zoom-waiting-card{align-items:flex-start;flex-direction:column}.zoom-waiting-actions{width:100%}.zoom-waiting-actions button{flex:1}.zoom-moderation-row{align-items:flex-start;flex-direction:column}.zoom-moderation-row>div{width:100%;justify-content:stretch}.zoom-moderation-row button{flex:1}}\n      /* Keep the full toolbar inside the visible classroom header. */\n      .zoom-meeting-top{box-sizing:border-box!important;display:flex!important;position:relative!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:68px!important;flex-wrap:nowrap!important;overflow:visible!important;gap:10px!important;padding:6px 10px!important;align-items:center!important;justify-content:flex-start!important}\n      .zoom-primary-controls{position:relative!important;z-index:20!important;display:flex!important;visibility:visible!important;opacity:1!important;flex:0 0 auto!important;width:auto!important;min-width:max-content!important;justify-content:flex-start!important;margin:0!important} .zoom-primary-controls button{visibility:visible!important;opacity:1!important;flex-shrink:0!important}\n      .zoom-top-actions{position:relative!important;z-index:20!important;display:flex!important;visibility:visible!important;opacity:1!important;flex:1 1 auto!important;width:auto!important;min-width:0!important;max-width:100%!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:visible!important;justify-content:flex-end!important}\n      .zoom-top-actions>*{flex:0 0 auto!important}\n      @media(max-width:700px){\n        .zoom-meeting-top{height:auto!important;min-height:0!important;padding:7px 8px!important;display:flex!important;flex-wrap:wrap!important;align-content:flex-start!important;justify-content:flex-start!important;gap:7px!important}\n        .zoom-primary-controls{order:1!important;width:100%!important;flex:0 0 100%!important;justify-content:flex-start!important;gap:7px!important;margin:0!important;padding:0!important}\n        .zoom-primary-controls button.zoom-media-control{width:48px!important;min-width:48px!important;height:42px!important}\n        .zoom-meeting-title{display:none!important}\n        .zoom-top-actions{order:2!important;width:100%!important;flex:0 0 100%!important;justify-content:flex-start!important;gap:9px!important;overflow-x:auto!important;overflow-y:hidden!important;padding:2px 0!important;scrollbar-width:none}\n        .zoom-top-actions::-webkit-scrollbar{display:none}\n        .zoom-top-actions>*{flex:0 0 auto!important}\n        .zoom-top-actions button,.zoom-top-actions select{min-height:32px!important}\n        .zoom-top-actions .zoom-view-mode-select{max-width:125px!important}\n        .zoom-call-stage{height:calc(100% - 104px)!important}\n      }\n
      /* Desktop: reserve a separate grid column for each toolbar region.
         This prevents the right-side actions from wrapping underneath the title
         or being covered by the video stage. */
      @media(min-width:701px){
        .zoom-meeting-top{
          display:grid!important;
          grid-template-columns:max-content minmax(0,1fr) max-content!important;
          grid-template-rows:minmax(54px,auto)!important;
          align-items:center!important;
          justify-content:stretch!important;
          gap:10px!important;
          width:100%!important;
          min-width:0!important;
          height:auto!important;
          min-height:68px!important;
          padding:6px 12px!important;
          overflow:visible!important;
          position:relative!important;
          z-index:5!important;
        }
        .zoom-primary-controls{
          grid-column:1!important;
          grid-row:1!important;
          justify-self:start!important;
          align-self:center!important;
          width:max-content!important;
          min-width:max-content!important;
          max-width:100%!important;
          flex:none!important;
          position:relative!important;
          z-index:30!important;
        }
        .zoom-meeting-title{
          grid-column:2!important;
          grid-row:1!important;
          justify-self:stretch!important;
          align-self:center!important;
          width:100%!important;
          min-width:0!important;
          flex:none!important;
          display:flex!important;
          justify-content:center!important;
          position:relative!important;
          z-index:10!important;
        }
        .zoom-top-actions{
          grid-column:3!important;
          grid-row:1!important;
          justify-self:end!important;
          align-self:center!important;
          display:flex!important;
          flex:none!important;
          width:max-content!important;
          min-width:max-content!important;
          max-width:100%!important;
          flex-wrap:nowrap!important;
          justify-content:flex-end!important;
          align-items:center!important;
          gap:8px!important;
          overflow:visible!important;
          position:relative!important;
          z-index:30!important;
        }
        .zoom-top-actions>*{flex:0 0 auto!important;visibility:visible!important;opacity:1!important}
        .zoom-top-actions button{
          display:inline-flex!important;
          align-items:center!important;
          justify-content:center!important;
          width:38px!important;
          min-width:38px!important;
          height:38px!important;
          min-height:38px!important;
          visibility:visible!important;
          opacity:1!important;
          position:relative!important;
          z-index:31!important;
        }
      }
      @media(min-width:701px) and (max-width:980px){
        .zoom-meeting-top{grid-template-columns:max-content minmax(0,1fr) max-content!important;gap:6px!important;padding-left:7px!important;padding-right:7px!important}
        .zoom-meeting-title{display:none!important}
        .zoom-top-actions{gap:5px!important}
        .zoom-participant-count{display:none!important}
        .zoom-top-actions .zoom-view-mode-select{max-width:105px!important;font-size:10px!important}
      }
      @media(max-width:700px){
        .zoom-meeting-top{
          display:grid!important;
          grid-template-columns:minmax(0,1fr)!important;
          grid-template-rows:auto auto!important;
          align-content:start!important;
          justify-items:stretch!important;
        }
        .zoom-primary-controls{grid-column:1!important;grid-row:1!important}
        .zoom-top-actions{grid-column:1!important;grid-row:2!important;justify-self:start!important}
      }

      .zoom-learner-self-view{position:absolute!important;right:18px!important;bottom:18px!important;z-index:40!important;width:clamp(112px,20vw,220px)!important;aspect-ratio:4/3!important;overflow:hidden!important;border:2px solid rgba(255,255,255,.85)!important;border-radius:12px!important;background:#111!important;box-shadow:0 5px 22px rgba(0,0,0,.45)!important}
      .zoom-learner-self-view [data-lk-participant-tile],.zoom-learner-self-view .lk-participant-tile{width:100%!important;height:100%!important;border-radius:10px!important}
      .zoom-learner-self-view video{object-fit:cover!important}
      .zoom-learner-self-view>span{position:absolute!important;left:7px!important;bottom:6px!important;z-index:3!important;padding:2px 7px!important;border-radius:5px!important;background:rgba(0,0,0,.65)!important;color:#fff!important;font-size:11px!important}
      @media(max-width:700px){.zoom-learner-self-view{right:10px!important;bottom:10px!important;width:108px!important}}
    `}</style>
    {role==="student" && !devicePermissionsReady && !invitationPending && <div className="zoom-permission-backdrop" role="dialog" aria-modal="true" aria-labelledby="zoom-device-permission-title"><section className="zoom-permission-card"><div className="zoom-permission-symbol">●</div><h2 id="zoom-device-permission-title">Set up your microphone and camera</h2><p>Allow LiveLearn to access your devices now. They will remain muted and your video will not be shared unless the teacher invites you and you accept.</p><button type="button" onClick={requestDevicePermissions}>Allow microphone and camera</button><small>You can still watch the lesson if you do not allow access.</small></section></div>}
    {role==="student" && invitationPending && <div className="zoom-permission-backdrop" role="dialog" aria-modal="true" aria-labelledby="zoom-invitation-title"><section className="zoom-permission-card"><div className="zoom-permission-symbol">✦</div><h2 id="zoom-invitation-title">You are invited to participate</h2><p>The teacher has invited you to join the discussion. Accept to turn on your microphone and camera so the class can hear and see you.</p><button type="button" onClick={acceptSpeakingInvitation}>Join discussion · enable mic and camera</button><button type="button" className="zoom-permission-secondary" onClick={declineSpeakingInvitation}>Not now — keep listening</button><small>Your devices will not be shared until you accept.</small></section></div>}
    {role==="teacher" && screenShareOn && <div className="zoom-sharing-banner" role="status" aria-live="polite"><span className="zoom-sharing-indicator" /> <strong>You are sharing your screen</strong><button type="button" onClick={toggleScreenShare}>Stop sharing</button></div>}

    <div className="zoom-meeting-top">
      <div className="zoom-primary-controls" aria-label="Call controls">
        <button type="button" disabled={role==="student" && (!speakingAllowed || !invitationAccepted)} className={"zoom-media-control "+(microphoneOn?"zoom-control-active":"zoom-control-off")} onClick={toggleMicrophone} aria-label={microphoneOn?"Mute microphone":"Turn microphone on"} title={microphoneOn?"Mute microphone":"Turn microphone on"}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>{!microphoneOn && <path d="m4 4 16 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>}</svg><span>{microphoneOn?"Mic on":"Mic off"}</span></button>
        <button type="button" disabled={role==="student" && (!speakingAllowed || !invitationAccepted)} className={"zoom-media-control "+(cameraOn?"zoom-control-active":"zoom-control-off")} onClick={toggleCamera} aria-label={cameraOn?"Turn camera off":"Turn camera on"} title={cameraOn?"Turn camera off":"Turn camera on"}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="m16 10 5-3v10l-5-3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>{!cameraOn && <path d="m4 4 16 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>}</svg><span>{cameraOn?"Cam on":"Cam off"}</span></button>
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
        {role==="teacher" && <button type="button" onClick={()=>{setPanel(panel==="participants"?null:"participants");loadWaitingRoom();}} aria-label="Manage participants">♧{handRaises.length>0 && <span className="zoom-hand-count">{handRaises.length}</span>}</button>}
        {role==="teacher" && <button type="button" onClick={()=>setPanel(panel==="info"?null:"info")} aria-label="Meeting information">ⓘ</button>}
      </div>
    </div>

    {role==="teacher" && !screenShareSupported && screenShareNoticeVisible && <div className="zoom-screen-share-notice" role="status"><span>Screen sharing is not supported by this browser environment. You can still join, watch, use your camera and microphone. To share a screen, open this lesson in desktop Chrome or Edge.</span><button type="button" className="zoom-screen-share-notice-close" aria-label="Dismiss screen sharing message" onClick={()=>setScreenShareNoticeVisible(false)}>×</button></div>}

    <div className={"zoom-call-stage"+(stageScreenShareTracks.length?" zoom-screen-stage":"")}>
      <GridLayout tracks={stageTracks}><ParticipantTile /></GridLayout>
      <div aria-label="LiveLearn" style={{position:"absolute",zIndex:25,left:14,bottom:14,display:"flex",alignItems:"center",gap:8,padding:"6px 10px 6px 6px",borderRadius:12,background:"rgba(5,15,12,.62)",border:"1px solid rgba(200,241,105,.24)",pointerEvents:"none",backdropFilter:"blur(8px)"}}><img src="/livelearn-mark.svg" alt="" style={{width:30,height:30,objectFit:"contain"}}/><span style={{color:"rgba(255,255,255,.9)",fontSize:12,fontWeight:800,letterSpacing:"-.2px"}}>LiveLearn</span></div>
      {learnerSelfViewTracks.length > 0 && <div className="zoom-learner-self-view" aria-label="Your camera preview while sharing"><GridLayout tracks={learnerSelfViewTracks}><ParticipantTile /></GridLayout><span>You</span></div>}
      {reaction && <div className="zoom-reaction-float" aria-live="polite">{reaction}</div>}
      {toast && <div className="zoom-call-toast" role="status">{toast}</div>}
    </div>

    <div className="zoom-quick-reaction" aria-label="Quick reactions">
      {role === "student" && <>
        <button type="button" className="zoom-hand-button" onClick={raiseOrLowerHand} aria-label={handRaised?"Lower hand":"Raise hand"} title={handRaised?"Lower hand":"Raise hand"}>{handRaised?"✋":"✋"}</button>
        
      </>}
      {["🎉","👍","❤️","😂","😮"].map(value=><button type="button" key={value} onClick={()=>sendReaction(value)} aria-label={"Send "+value}>{value}</button>)}
      <button type="button" onClick={()=>setPanel(panel==="reactions"?null:"reactions")} aria-label="More reactions">•••</button>
      {role === "student" && <button type="button" className="zoom-message-button" onClick={()=>setPanel(panel==="info"?null:"info")} aria-label="Message the host" title="Message the host"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 3v-14Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M7.5 9h9M7.5 13h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg></button>}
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
        {handRaises.length>0 && <div className="zoom-hand-raises"><h3>Raised hands · {handRaises.length}</h3>{handRaises.map(item=><div className="zoom-moderation-row" key={item.identity}><span><strong>{item.name}</strong><small style={{display:"block",opacity:.7,marginTop:3}}>Requested to speak</small></span><div><button type="button" onClick={()=>acknowledgeHand(item.identity)}>Acknowledge</button><button type="button" onClick={()=>setSpeakingPermission(item.identity,true)}>Invite to discuss</button></div></div>)}</div>}
        <div className="zoom-moderation-list">
          {participants.filter(p=>!p.isLocal).map(p=><div className="zoom-moderation-row" key={p.identity}>
            <span><strong>{p.name||p.identity}</strong><small style={{display:"block",opacity:.7,marginTop:3}}>{speakerPermissions[p.identity]?"Participating · mic and camera enabled":"Listening · mic and camera locked"}</small></span><div><button type="button" onClick={()=>setSpeakingPermission(p.identity,!speakerPermissions[p.identity])}>{speakerPermissions[p.identity]?"End discussion":"Invite to discuss"}</button><button type="button" onClick={()=>moveToWaitingRoom({identity:p.identity,name:p.name})}>Move to waiting room</button></div>
          </div>)}
          {participants.filter(p=>!p.isLocal).length===0 && <p className="muted">No other participants are connected yet. They will appear here when they join.</p>}
        </div>
        <div className="zoom-waiting-header"><div><h3 className="zoom-waiting-heading">Waiting room</h3><p>{waiting.length} {waiting.length===1?"person":"people"} waiting to join</p></div><button type="button" className="zoom-refresh-waiting" onClick={loadWaitingRoom} disabled={waitingLoading} aria-label="Refresh waiting room" title="Refresh waiting room"><span className={waitingLoading?"is-spinning":""}>↻</span></button></div>
        {waitingLoading && waiting.length===0 ? <div className="zoom-waiting-empty">Checking for people waiting…</div> : waiting.length===0 ? <div className="zoom-waiting-empty"><span className="zoom-waiting-empty-icon">✓</span><strong>No one is waiting</strong><small>New join requests will appear here.</small></div> : <div className="zoom-waiting-list">{waiting.map(entry=><div className="zoom-waiting-card" key={entry.id}><div className="zoom-waiting-person"><span className="zoom-waiting-avatar">{(entry.name||"P").trim().charAt(0).toUpperCase()}</span><div><strong>{entry.name||"Participant"}</strong><small>Waiting for approval</small></div></div><div className="zoom-waiting-actions"><button type="button" className="zoom-waiting-admit" onClick={()=>decideWaiting(entry.id,"admit")}>Admit</button><button type="button" className="zoom-waiting-remove" onClick={()=>decideWaiting(entry.id,"deny")}>Remove</button></div></div>)}</div>}
        <div className="zoom-host-inbox"><h3>Private messages · {privateMessages.length}</h3>
          {privateMessages.length===0?<p className="muted">Private messages from learners will appear here.</p>:privateMessages.map(item=><div className="zoom-moderation-row" key={item.id}><span><strong>{item.from}</strong><small style={{display:"block",marginTop:4,whiteSpace:"normal"}}>{item.text}</small></span><div><button type="button" onClick={()=>sharePrivateMessage(item)}>Share with class</button></div></div>)}
        </div>
        <div className="zoom-host-announcement"><h3>Announcement to everyone</h3><textarea value={announcementDraft} onChange={event=>setAnnouncementDraft(event.target.value)} placeholder="Write an announcement for all participants…" rows={3}/><button type="button" onClick={sendAnnouncement} disabled={!announcementDraft.trim()}>Send announcement</button></div>
        {moderationMessage && <p className="zoom-moderation-message" role="status">{moderationMessage}</p>}
      </section>
    </div>}

    {panel==="info" && <div className="zoom-sheet-backdrop" onClick={()=>setPanel(null)}>
      <section className="zoom-sheet zoom-info-sheet" style={role==="student" ? {bottom: `${keyboardInset + 12}px`, maxHeight: `${Math.max(180, (visualHeight || window.innerHeight) - 24)}px`, overflowY:"auto", scrollPaddingBottom:"24px"} : undefined} onClick={event=>event.stopPropagation()}>
        <div className="zoom-sheet-handle" />
        <button type="button" className="zoom-sheet-close" onClick={()=>setPanel(null)}>×</button>
        {role==="student" ? <>
          <h2>Message the host</h2><p className="zoom-moderation-help">Your message is private and visible only to the host.</p>
          <div className="zoom-chat-composer">
            <textarea className="zoom-private-message-input" value={messageDraft} onChange={event=>setMessageDraft(event.target.value)} placeholder="Message the host…" rows={1} maxLength={1000} aria-label="Message the host"/>
            <button type="button" className="zoom-chat-send" onClick={sendPrivateMessage} disabled={!messageDraft.trim()} aria-label="Send message" title="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
          </div>
          {messageStatus && <p role="status" className="zoom-moderation-message">{messageStatus}</p>}
          {announcements.length>0 && <div className="zoom-student-announcements"><h3>Host announcements</h3>{announcements.map(item=><div key={item.id}><strong>{item.from}</strong><p>{item.text}</p></div>)}</div>}
        </> : <>
        <h2>Meeting info</h2>
        <h3>{title}</h3>
        <button type="button" className="zoom-copy-link" onClick={copyMeetingLink}>Copy meeting link</button>
        <dl>
          <dt>Subject</dt><dd>{subject}</dd>
          
          <dt>Participants</dt><dd>{participants.length}</dd>
          <dt>Platform</dt><dd>LiveLearn Classroom</dd>
        </dl>
        </>}
      </section>
    </div>}
  </>;
}

export default function ZoomLiveRoom(props:Props) {
  const roomElement = useRef<HTMLDivElement>(null);
  const [choiceMade,setChoiceMade] = useState(false);
  const [isFullscreen,setIsFullscreen] = useState(false);
  const [fullscreenError,setFullscreenError] = useState("");
  const [isIOS,setIsIOS] = useState(false);

  useEffect(()=>{
    setIsIOS(/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const sync=()=>setIsFullscreen(document.fullscreenElement===roomElement.current);
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);

  async function toggleFullscreen() {
    setFullscreenError("");
    try {
      if (window.LiveLearnNative?.setFullscreen) {
        const next = !isFullscreen;
        window.LiveLearnNative.setFullscreen(next);
        setIsFullscreen(next);
        return;
      }
      if (isIOS) {
        setIsFullscreen(value => !value);
        setFullscreenError("Expanded classroom view is active. iPhone Safari does not support native webpage fullscreen.");
        return;
      }
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (roomElement.current?.requestFullscreen) {
        await roomElement.current.requestFullscreen();
      } else {
        setIsFullscreen(value => !value);
        setFullscreenError(isIOS ? "Expanded classroom view is active. iPhone Safari does not support native webpage fullscreen." : "");
      }
    } catch {
      setFullscreenError("Your browser did not allow fullscreen. Continue in normal view or use the fullscreen button again.");
    }
  }

  async function chooseFullscreen() {
    await toggleFullscreen();
    setChoiceMade(true);
  }

  return <div ref={roomElement} className={"zoom-live-room"+(isFullscreen?" zoom-is-fullscreen":"")}>
    <LiveKitRoom
      serverUrl={props.serverUrl}
      token={props.token}
      connect
      video={props.role === "teacher"}
      audio={props.role === "teacher"}
      options={{
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: {
          resolution: VideoPresets.h720.resolution,
        },
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        publishDefaults: {
          // Clearer 720p camera video with lower-resolution simulcast layers
          // available to participants on slower mobile connections.
          videoEncoding: { maxBitrate: 2_500_000, maxFramerate: 30 },
          videoSimulcastLayers: [VideoPresets.h360, VideoPresets.h540],
          // Prioritize readable text and slides during screen sharing.
          screenShareEncoding: { maxBitrate: 5_000_000, maxFramerate: 30 },
          degradationPreference: "maintain-resolution",
          // Higher-fidelity voice audio than the default preset.
          audioPreset: AudioPresets.musicHighQuality,
          dtx: true,
          red: true,
        },
      }}
      style={{height:"100%"}}
    >
      <ZoomMeetingChrome title={props.title} subject={props.subject} roomName={props.roomName} lessonId={props.lessonId} role={props.role} teacherIdentity={props.teacherIdentity} onToggleFullscreen={toggleFullscreen} isFullscreen={isFullscreen}/>
      <RoomAudioRenderer />
    </LiveKitRoom>
    {!choiceMade && <div className="zoom-fullscreen-choice" role="dialog" aria-modal="true" aria-labelledby="zoom-fullscreen-title">
      <section className="zoom-fullscreen-card">
        <div className="zoom-fullscreen-icon">⛶</div>
        <h2 id="zoom-fullscreen-title">How would you like to join?</h2>
        <p>{isIOS ? "iPhone Safari does not allow websites to enter native fullscreen. LiveLearn will expand the classroom to fill the available screen instead." : "For the best classroom experience, expand the live lesson. You can change this at any time."}</p>
        <button type="button" className="zoom-fullscreen-primary" onClick={chooseFullscreen}>{isIOS ? "Expand classroom" : "Enter fullscreen"}</button>
        <button type="button" className="zoom-fullscreen-secondary" onClick={()=>setChoiceMade(true)}>Continue in normal view</button>
        {fullscreenError && <small role="status">{fullscreenError}</small>}
      </section>
    </div>}
    {fullscreenError && choiceMade && <div className="zoom-call-toast" role="status">{fullscreenError}</div>}
  </div>;
}
