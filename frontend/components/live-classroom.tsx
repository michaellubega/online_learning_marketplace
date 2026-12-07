"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
  VideoTrack,
} from "@livekit/components-react";
import type { TrackReference } from "@livekit/components-react";
import {
  RoomEvent,
  DisconnectReason,
  Track,
  type Participant,
  type Room,
} from "livekit-client";
import { apiRequest } from "@/lib/api";
import s from "./live-classroom.module.css";

type ClassroomRole = "teacher" | "student";

export type LiveClassroomProps = {
  serverUrl: string;
  token: string;
  title: string;
  subject: string;
  lessonId: string;
  role: ClassroomRole;
  teacherIdentity: string;
  guest?: boolean;
  onLeave: () => void;
};

type ChatMessage = {
  id: string;
  kind: "public" | "private" | "announcement";
  text: string;
  sender_id: string;
  sender_name: string;
  sender_role: ClassroomRole;
  recipient_id: string | null;
  recipient_name: string | null;
  created_at: string;
  is_mine: boolean;
};

type HandRaise = {
  user_id: string;
  name: string;
  raised_at: string;
  acknowledged: boolean;
  is_mine: boolean;
};

type Panel = "chat" | "people" | null;
type ComposerMode = "public" | "private" | "announcement";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function displayName(participant: Participant) {
  return participant.name || participant.identity;
}


function MicrophoneTest({ onClose }: { onClose: () => void }) {
  const [running, setRunning] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState("");
  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void contextRef.current?.close();
    contextRef.current = null;
    setRunning(false);
    setLevel(0);
  }, []);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    void contextRef.current?.close();
  }, []);

  const start = async () => {
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone testing is not supported in this browser. Open LiveLearn in Chrome or another modern browser.");
      }
      stop();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      const AudioContextConstructor = window.AudioContext;
      const context = new AudioContextConstructor();
      await context.resume();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      streamRef.current = stream;
      contextRef.current = context;
      setRunning(true);
      const samples = new Uint8Array(analyser.fftSize);
      const measure = () => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) {
          const value = (sample - 128) / 128;
          sum += value * value;
        }
        const rms = Math.sqrt(sum / samples.length);
        setLevel(Math.min(100, Math.round(rms * 250)));
        frameRef.current = requestAnimationFrame(measure);
      };
      measure();
    } catch (cause) {
      stop();
      setError(cause instanceof Error ? cause.message : "Could not access the microphone. Check browser permissions.");
    }
  };

  return (
    <>
      <div role="dialog" aria-modal="true" aria-label="Microphone test" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(2,6,23,.78)", display: "grid", placeItems: "center", padding: 18 }}>
        <div style={{ width: "min(100%, 420px)", borderRadius: 22, padding: 22, background: "#111827", color: "#F8FAFC", border: "1px solid rgba(148,163,184,.22)", boxShadow: "0 24px 80px rgba(0,0,0,.45)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div>
              <div style={{ fontSize: 18, fontWeight: 750 }}>Test your microphone</div>
              <div style={{ color: "#AAB4C5", fontSize: 13, marginTop: 5 }}>Speak normally to check that your voice is reaching the device.</div>
            </div>
            <button type="button" onClick={() => { stop(); onClose(); }} aria-label="Close" style={{ border: 0, borderRadius: 12, padding: 9, color: "white", background: "#263244", fontSize: 18 }}>×</button>
          </div>
          <div style={{ marginTop: 24, height: 12, borderRadius: 99, background: "#263244", overflow: "hidden" }}>
            <div style={{ width: `${level}%`, height: "100%", borderRadius: 99, background: level > 75 ? "#F59E0B" : "#84CC16", transition: "width 80ms linear" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, color: "#AAB4C5", fontSize: 12 }}>
            <span>{running ? (level > 3 ? "Microphone is picking up sound" : "Speak to test your microphone") : "Microphone is not active"}</span>
            <span>{level}%</span>
          </div>
          {error && <div role="alert" style={{ marginTop: 14, color: "#FCA5A5", fontSize: 13 }}>{error}</div>}
          <div style={{ marginTop: 18, color: "#AAB4C5", fontSize: 13, lineHeight: 1.55 }}>
            Echo cancellation, background-noise suppression and automatic microphone gain are requested for this test. Use headphones for the clearest classroom audio.
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 22 }}>
            <button type="button" onClick={() => void (running ? Promise.resolve(stop()) : start())} style={{ flex: 1, border: 0, borderRadius: 13, padding: "12px 14px", color: "#101827", background: "#C8F169", fontWeight: 750 }}>
              {running ? "Stop test" : "Start test"}
            </button>
            <button type="button" onClick={() => { stop(); onClose(); }} style={{ border: "1px solid #475569", borderRadius: 13, padding: "12px 14px", color: "white", background: "transparent" }}>Done</button>
          </div>
        </div>
      </div>
    </>
  );
}

function isGuestIdentity(identity: string) {
  return identity.startsWith("guest-") || identity.startsWith("science-hub-");
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function LiveClassroom(props: LiveClassroomProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const viewport = window.visualViewport;
    const syncVisibleViewport = () => {
      const height = viewport?.height ?? window.innerHeight;
      const offsetTop = viewport?.offsetTop ?? 0;
      document.documentElement.style.setProperty("--ll-visual-height", `${height}px`);
      document.documentElement.style.setProperty("--ll-visual-offset-top", `${offsetTop}px`);
    };
    syncVisibleViewport();
    viewport?.addEventListener("resize", syncVisibleViewport);
    viewport?.addEventListener("scroll", syncVisibleViewport);
    window.addEventListener("resize", syncVisibleViewport);
    return () => {
      viewport?.removeEventListener("resize", syncVisibleViewport);
      viewport?.removeEventListener("scroll", syncVisibleViewport);
      window.removeEventListener("resize", syncVisibleViewport);
      document.documentElement.style.removeProperty("--ll-visual-height");
      document.documentElement.style.removeProperty("--ll-visual-offset-top");
    };
  }, []);
  if (!mounted) return <div className={s.loading}>Preparing your classroom…</div>;
  return (
    <LiveKitRoom
      serverUrl={props.serverUrl}
      token={props.token}
      connect
      audio={false}
      video={false}
      options={{ adaptiveStream: true, dynacast: true, audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }}
      className={s.shell}
      data-lk-theme="default"
    >
      <ClassroomRoom {...props} />
    </LiveKitRoom>
  );
}

function ClassroomRoom({
  lessonId,
  role,
  teacherIdentity,
  title,
  subject,
  guest = false,
  onLeave,
}: LiveClassroomProps) {
  const room = useRoomContext() as Room;
  const connectionState = useConnectionState();
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const tracks = useTracks(
    [Track.Source.Camera, Track.Source.ScreenShare]
  ).filter((track): track is TrackReference => Boolean(track.publication && track.publication.isSubscribed));

  const [panel, setPanel] = useState<Panel>(null);
  const [selectedIdentity, setSelectedIdentity] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationEnabled, setConversationEnabled] = useState(true);
  const [updatingConversations, setUpdatingConversations] = useState(false);
  const [hands, setHands] = useState<HandRaise[]>([]);
  const [subscribedParticipantIds, setSubscribedParticipantIds] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<ComposerMode>("public");
  const [recipientId, setRecipientId] = useState("");
  const [sending, setSending] = useState(false);
  const [endingLesson, setEndingLesson] = useState(false);
  const [screenStageFullscreen, setScreenStageFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<"info" | "error" | "warn">("info");
  const [unread, setUnread] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [showMicTest, setShowMicTest] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [reactionFeed, setReactionFeed] = useState<{ emoji: string; name: string; id: number }[]>([]);
  const [screenShareMessage, setScreenShareMessage] = useState<{ sender: string; text: string; id: number } | null>(null);
  const [inviteVisible, setInviteVisible] = useState(false);
  const [participation, setParticipation] = useState<"viewer" | "participating">("viewer");
  const [, setPermissionTick] = useState(0);

  const chatListRef = useRef<HTMLDivElement | null>(null);
  const lastMessageIdRef = useRef<string | null>(null);
  const hasObservedMessageFeedRef = useRef(false);
  const panelRef = useRef<Panel>(null);
  const leavingRef = useRef(false);
  const hasMessagesRef = useRef(false);

  useEffect(() => {
    if (!participants.length) {
      setSubscribedParticipantIds(new Set());
      return;
    }
    let active = true;
    const refreshSubscriptions = async () => {
      const ids = participants.map((participant) => participant.identity).filter((identity) => /^[0-9a-f-]{36}$/i.test(identity));
      if (!ids.length) {
        if (active) setSubscribedParticipantIds(new Set());
        return;
      }
      const query = ids.map((identity) => `identity=${encodeURIComponent(identity)}`).join("&");
      try {
        const result = await apiRequest<{ subscribed_users: string[] }>(`/classrooms/lessons/${lessonId}/participant-subscriptions/?${query}`, {}, true);
        if (active) setSubscribedParticipantIds(new Set(result.subscribed_users));
      } catch {
        // Keep the last verified badge state if a refresh briefly fails.
      }
    };
    void refreshSubscriptions();
    const timer = window.setInterval(() => void refreshSubscriptions(), 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [lessonId, participants]);

  const teacherParticipant = useMemo(
    () => participants.find((participant) => participant.identity === teacherIdentity),
    [participants, teacherIdentity]
  );

  const canPublish = Boolean(
    role === "teacher" || localParticipant?.permissions?.canPublish
  );
  const canUseMedia =
    role === "teacher" || (canPublish && participation === "participating");

  const micOn = Boolean(localParticipant?.isMicrophoneEnabled);
  const camOn = Boolean(localParticipant?.isCameraEnabled);
  const screenOn = Boolean(localParticipant?.isScreenShareEnabled);
  const screenShareActive = screenOn || tracks.some((track) => track.source === Track.Source.ScreenShare);
  const handRaised = hands.some((hand) => hand.is_mine);
  const screenShareSupported =
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function";

  const showNotice = useCallback(
    (text: string, tone: "info" | "error" | "warn" = "info") => {
      setNotice(text);
      setNoticeTone(tone);
    },
    []
  );

  useEffect(() => {
    const syncFullscreen = () => {
      const active = document.fullscreenElement === stageRef.current;
      setScreenStageFullscreen(active);
      if (!active && typeof screen !== "undefined") {
        const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
        orientation.unlock?.();
      }
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const toggleScreenStageFullscreen = async () => {
    const stage = stageRef.current;
    if (!stage) return;
    try {
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen();
        return;
      }
      if (!stage.requestFullscreen) {
        showNotice("Full-screen viewing is not supported by this browser. Try opening LiveLearn in Chrome.", "warn");
        return;
      }
      await stage.requestFullscreen();
      // Orientation locking is supported by most Android browsers only after
      // entering fullscreen and from this user-initiated button action.
      if (typeof screen !== "undefined") {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (value: "landscape") => Promise<void>;
        };
        try {
          await orientation.lock?.("landscape");
        } catch {
          showNotice("Full screen is on. Rotate your device to landscape for a wider view.", "info");
        }
      }
    } catch {
      showNotice("Could not enter full-screen mode. Rotate your device to landscape instead.", "warn");
    }
  };

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const loadMessages = useCallback(async () => {
    try {
      const result = await apiRequest<{ messages: ChatMessage[]; conversation_enabled?: boolean }>(
        `/classrooms/lessons/${lessonId}/messages/`,
        {},
        true
      );
      setMessages(result.messages);
      if (typeof result.conversation_enabled === "boolean") setConversationEnabled(result.conversation_enabled);
      hasMessagesRef.current = result.messages.length > 0;
    } catch (error) {
      if (!hasMessagesRef.current) {
        showNotice(
          error instanceof Error ? error.message : "Could not load classroom messages.",
          "error"
        );
      }
    }
  }, [lessonId, showNotice]);

  const loadHands = useCallback(async () => {
    try {
      const result = await apiRequest<{ hand_raises: HandRaise[]; is_raised: boolean }>(
        `/classrooms/lessons/${lessonId}/hand-raise/`,
        {},
        true
      );
      setHands(result.hand_raises);
    } catch {
      // Raised hands are a convenience; a transient poll failure is silent.
    }
  }, [lessonId]);

  useEffect(() => {
    if (guest) return;
    void loadMessages();
    const timer = window.setInterval(() => void loadMessages(), 4000);
    return () => window.clearInterval(timer);
  }, [guest, loadMessages]);

  useEffect(() => {
    if (guest) return;
    void loadHands();
    const timer = window.setInterval(() => void loadHands(), 6000);
    return () => window.clearInterval(timer);
  }, [guest, loadHands]);

  useEffect(() => {
    panelRef.current = panel;
    if (panel === "chat") setUnread(0);
  }, [panel]);

  useEffect(() => {
    if (!hasObservedMessageFeedRef.current) {
      hasObservedMessageFeedRef.current = true;
      if (messages.length) lastMessageIdRef.current = messages[messages.length - 1].id;
      return;
    }
    if (!messages.length) return;
    const newest = messages[messages.length - 1];
    if (newest.id !== lastMessageIdRef.current) {
      lastMessageIdRef.current = newest.id;
      if (!newest.is_mine) {
        if (panelRef.current !== "chat") setUnread((value) => value + 1);
        if (screenShareActive) {
          setScreenShareMessage({ sender: newest.sender_name || "A participant", text: newest.text, id: Date.now() });
        }
      }
    }
    if (panelRef.current === "chat" && chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [messages, screenShareActive]);

  useEffect(() => {
    if (!screenShareMessage) return;
    const timer = window.setTimeout(() => setScreenShareMessage(null), 6000);
    return () => window.clearTimeout(timer);
  }, [screenShareMessage]);

  useEffect(() => {
    const update = () => setAudioBlocked(!room.canPlaybackAudio);
    update();
    const eventBus = room as unknown as {
      on: (event: string, handler: () => void) => void;
      off: (event: string, handler: () => void) => void;
    };
    const eventName = (RoomEvent as unknown as Record<string, string | undefined>)
      .AudioPlaybackStatusChanged;
    if (eventName) eventBus.on(eventName, update);
    return () => {
      if (eventName) eventBus.off(eventName, update);
    };
  }, [room]);

  useEffect(() => {
    const handleRoomDisconnected = (reason?: DisconnectReason) => {
      // Deleting the LiveKit room is how the teacher ends a lesson for everyone.
      // Send learners back to their workspace instead of leaving a dead reconnect screen.
      if (reason === DisconnectReason.ROOM_DELETED && !leavingRef.current) {
        leavingRef.current = true;
        onLeave();
      }
    };
    room.on(RoomEvent.Disconnected, handleRoomDisconnected);
    return () => {
      room.off(RoomEvent.Disconnected, handleRoomDisconnected);
    };
  }, [room, onLeave]);

  useEffect(() => {
    const eventName = (RoomEvent as unknown as Record<string, string | undefined>)
      .ParticipantPermissionsChanged;
    if (!eventName) return;
    const eventBus = room as unknown as {
      on: (event: string, handler: () => void) => void;
      off: (event: string, handler: () => void) => void;
    };
    const handler = () => setPermissionTick((value) => value + 1);
    eventBus.on(eventName, handler);
    return () => {
      eventBus.off(eventName, handler);
    };
  }, [room]);

  // A learner only publishes after the teacher grants permission. When that
  // permission is revoked, stop every local publication immediately.
  useEffect(() => {
    if (role !== "student" || canPublish) return;
    setParticipation("viewer");
    setInviteVisible(false);
    void localParticipant?.setMicrophoneEnabled(false).catch(() => undefined);
    void localParticipant?.setCameraEnabled(false).catch(() => undefined);
    if (localParticipant?.isScreenShareEnabled) {
      void localParticipant.setScreenShareEnabled(false).catch(() => undefined);
    }
  }, [role, canPublish, localParticipant]);

  useEffect(() => {
    if (role === "student" && canPublish && participation === "viewer") {
      setInviteVisible(true);
    }
  }, [role, canPublish, participation]);

  useEffect(() => {
    const handler = (payload: Uint8Array) => {
      try {
        const text = new TextDecoder().decode(payload);
        const signal = JSON.parse(text) as { type?: string; action?: string; allow?: boolean; enabled?: boolean; reaction?: string; name?: string };
        if (signal.type === "classroom_message") {
          void loadMessages();
        } else if (signal.type === "classroom_conversations" && typeof signal.enabled === "boolean") {
          setConversationEnabled(signal.enabled);
          showNotice(signal.enabled ? "Classroom conversations are enabled." : "The teacher disabled classroom conversations.", signal.enabled ? "info" : "warn");
        } else if (signal.type === "hand_raise") {
          void loadHands();
        } else if (signal.type === "speaking_permission") {
          setPermissionTick((value) => value + 1);
          if (signal.allow) {
            setInviteVisible(true);
            showNotice("The teacher invited you to participate.");
          } else {
            showNotice("Your speaking permission was revoked by the teacher.", "warn");
          }
        } else if (signal.type === "livelearn-reaction" && typeof signal.reaction === "string") {
          const name = typeof signal.name === "string" && signal.name ? signal.name : "A participant";
          const id = Date.now() + Math.random();
          setReactionFeed((items) => [...items.slice(-5), { emoji: signal.reaction as string, name, id }]);
          window.setTimeout(() => {
            setReactionFeed((items) => items.filter((item) => item.id !== id));
          }, 4000);
        } else if (signal.type === "media_control") {
          if (signal.action === "mute_audio") {
            void localParticipant?.setMicrophoneEnabled(false).catch(() => undefined);
            showNotice("The teacher muted your microphone.", "warn");
          } else if (signal.action === "stop_video") {
            void localParticipant?.setCameraEnabled(false).catch(() => undefined);
            showNotice("The teacher stopped your camera.", "warn");
          } else if (signal.action === "stop_screen_share") {
            void localParticipant?.setScreenShareEnabled(false).catch(() => undefined);
            showNotice("The teacher stopped your screen sharing.", "warn");
          }
        }
      } catch {
        // Ignore non-JSON or unrelated data packets.
      }
    };
    room.on(RoomEvent.DataReceived, handler);
    return () => {
      room.off(RoomEvent.DataReceived, handler);
    };
  }, [room, loadMessages, loadHands, localParticipant, showNotice]);

  const cameraTrackFor = useCallback(
    (identity: string) =>
      tracks.find(
        (track) =>
          track.source === Track.Source.Camera && track.participant.identity === identity
      ),
    [tracks]
  );

  // Never render our own screen-share publication in the stage. When the
  // sharer captures the LiveLearn tab/window, showing that local track inside
  // the captured tab creates a recursive video feedback loop. Remote viewers
  // still receive and render the teacher's screen-share track normally.
  const remoteScreenTrack = tracks.find(
    (track) =>
      track.source === Track.Source.ScreenShare && !track.participant.isLocal
  );
  const teacherTrack = teacherIdentity
    ? tracks.find(
        (track) =>
          track.source === Track.Source.Camera &&
          track.participant.identity === teacherIdentity &&
          !track.participant.isLocal
      )
    : undefined;
  const selectedTrack = selectedIdentity
    ? tracks.find(
        (track) =>
          track.source === Track.Source.Camera &&
          track.participant.identity === selectedIdentity &&
          !track.participant.isLocal
      )
    : undefined;
  const anyRemoteCamera = tracks.find(
    (track) => track.source === Track.Source.Camera && !track.participant.isLocal
  );
  const localCameraTrack = localParticipant
    ? cameraTrackFor(localParticipant.identity)
    : undefined;
  // Teachers see their own live camera as the main stage when no remote
  // screen share or learner camera has been selected. This avoids the
  // misleading "Waiting for the teacher" placeholder in the teacher view.
  const stageTrack =
    remoteScreenTrack ??
    selectedTrack ??
    teacherTrack ??
    anyRemoteCamera ??
    (role === "teacher" ? localCameraTrack : undefined);

  const privateRecipients = useMemo(() => {
    if (role === "teacher") {
      return participants
        .filter(
          (participant) =>
            participant.identity !== teacherIdentity &&
            !isGuestIdentity(participant.identity)
        )
        .map((participant) => ({
          id: participant.identity,
          name: displayName(participant),
        }));
    }
    return teacherIdentity
      ? [
          {
            id: teacherIdentity,
            name: teacherParticipant ? displayName(teacherParticipant) : "Teacher",
          },
        ]
      : [];
  }, [role, participants, teacherIdentity, teacherParticipant]);

  useEffect(() => {
    if (mode !== "private") return;
    if (recipientId) return;
    if (privateRecipients.length) setRecipientId(privateRecipients[0].id);
  }, [mode, recipientId, privateRecipients]);

  const sendMessage = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    if (!conversationEnabled && role !== "teacher") {
      showNotice("The teacher has temporarily disabled classroom conversations.", "warn");
      return;
    }
    if (mode === "private" && !recipientId) {
      showNotice("Choose who should receive this private message.", "error");
      return;
    }
    setSending(true);
    try {
      const kind = mode === "announcement" ? "announcement" : mode;
      await apiRequest(
        `/classrooms/lessons/${lessonId}/messages/`,
        {
          method: "POST",
          body: JSON.stringify({
            text,
            kind,
            ...(kind === "private" ? { recipient_id: recipientId } : {}),
          }),
        },
        true
      );
      setDraft("");
      await loadMessages();
    } catch (error) {
      showNotice(
        error instanceof Error ? error.message : "Could not send that message.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  const toggleConversations = async () => {
    if (updatingConversations) return;
    const next = !conversationEnabled;
    setUpdatingConversations(true);
    try {
      const result = await apiRequest<{ conversation_enabled: boolean }>(
        `/classrooms/lessons/${lessonId}/messages/`,
        {
          method: "POST",
          body: JSON.stringify({ action: "set_conversations", enabled: next }),
        },
        true
      );
      setConversationEnabled(result.conversation_enabled);
      showNotice(result.conversation_enabled ? "Students can now send classroom messages." : "Student conversations have been disabled.", result.conversation_enabled ? "info" : "warn");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Could not update classroom conversations.", "error");
    } finally {
      setUpdatingConversations(false);
    }
  };

  const sendReaction = async (reaction: string) => {
    try {
      await localParticipant.publishData(
        new TextEncoder().encode(JSON.stringify({
          type: "livelearn-reaction",
          reaction,
          name: localParticipant.name || localParticipant.identity,
        }))
      );
      setShowReactionPicker(false);
      const id = Date.now() + Math.random();
      setReactionFeed((items) => [...items.slice(-5), { emoji: reaction, name: "You", id }]);
      window.setTimeout(() => {
        setReactionFeed((items) => items.filter((item) => item.id !== id));
      }, 4000);
    } catch {
      showNotice("Could not send your reaction. Please try again.", "error");
    }
  };

  const toggleHand = async () => {
    try {
      await apiRequest(
        `/classrooms/lessons/${lessonId}/hand-raise/`,
        {
          method: "POST",
          body: JSON.stringify({ raised: !handRaised }),
        },
        true
      );
      await loadHands();
      showNotice(handRaised ? "Your hand is lowered." : "Your hand is raised. The teacher has been notified.");
    } catch (error) {
      showNotice(
        error instanceof Error ? error.message : "Could not update your hand.",
        "error"
      );
    }
  };

  const dismissHand = async (userId: string) => {
    try {
      await apiRequest(
        `/classrooms/lessons/${lessonId}/hand-raise/`,
        { method: "POST", body: JSON.stringify({ user_id: userId }) },
        true
      );
      await loadHands();
    } catch (error) {
      showNotice(
        error instanceof Error ? error.message : "Could not dismiss that hand.",
        "error"
      );
    }
  };

  const setSpeaking = async (identity: string, allow: boolean) => {
    try {
      await apiRequest(
        `/classrooms/lessons/${lessonId}/participants/speaking-permission/`,
        {
          method: "POST",
          body: JSON.stringify({ participant_identity: identity, allow }),
        },
        true
      );
      showNotice(
        allow
          ? "Speaking permission granted. The learner can unmute whenever ready."
          : "Speaking permission revoked."
      );
      return true;
    } catch (error) {
      showNotice(
        error instanceof Error ? error.message : "Could not update speaking permission.",
        "error"
      );
      return false;
    }
  };

  const speakableParticipants = participants.filter(
    (participant) => !participant.isLocal && !isGuestIdentity(participant.identity)
  );
  const everyoneCanSpeak =
    speakableParticipants.length > 0 &&
    speakableParticipants.every((participant) => Boolean(participant.permissions?.canPublish));
  const [updatingEveryone, setUpdatingEveryone] = useState(false);

  const toggleEveryoneSpeaking = async () => {
    if (updatingEveryone || !speakableParticipants.length) return;
    const allow = !everyoneCanSpeak;
    setUpdatingEveryone(true);
    const results = await Promise.all(
      speakableParticipants.map((participant) => setSpeaking(participant.identity, allow))
    );
    const succeeded = results.filter(Boolean).length;
    const failed = results.length - succeeded;
    showNotice(
      failed
        ? `Updated ${succeeded} participant(s); ${failed} could not be updated.`
        : allow
          ? "Everyone can now speak. Learners can unmute when ready."
          : "Speaking permission has been disabled for everyone."
    , failed ? "warn" : "info");
    setUpdatingEveryone(false);
  };

  const moderate = async (identity: string, action: string) => {
    const labels: Record<string, string> = {
      mute_audio: "Microphone muted.",
      stop_video: "Camera stopped.",
      stop_screen_share: "Screen sharing stopped.",
      remove: "Participant removed from the classroom.",
    };
    try {
      await apiRequest(
        `/classrooms/lessons/${lessonId}/participants/moderate/`,
        {
          method: "POST",
          body: JSON.stringify({ participant_identity: identity, action }),
        },
        true
      );
      showNotice(labels[action] || "Participant updated.");
    } catch (error) {
      showNotice(
        error instanceof Error ? error.message : "Could not complete that action.",
        "error"
      );
    }
  };

  const toggleMic = async () => {
    if (!canUseMedia) {
      if (canPublish && role === "student") setInviteVisible(true);
      else showNotice("The teacher has not invited you to participate.", "warn");
      return;
    }
    try {
      const next = !micOn;
      await localParticipant.setMicrophoneEnabled(next, next ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } : undefined);
      if (next && role === "student") setParticipation("participating");
    } catch {
      showNotice("Microphone permission is required to speak.", "error");
    }
  };

  const toggleCamera = async () => {
    if (!canUseMedia) {
      if (canPublish && role === "student") setInviteVisible(true);
      else showNotice("The teacher has not invited you to participate.", "warn");
      return;
    }
    try {
      const next = !camOn;
      await localParticipant.setCameraEnabled(next);
      if (next && role === "student") setParticipation("participating");
    } catch {
      showNotice("Camera permission is required to turn on your video.", "error");
    }
  };

  const toggleScreenShare = async () => {
    if (!canUseMedia) {
      if (canPublish && role === "student") setInviteVisible(true);
      else showNotice("The teacher has not invited you to share your screen.", "warn");
      return;
    }
    if (!screenShareSupported) {
      showNotice("Screen sharing is not supported in this browser.", "warn");
      return;
    }
    try {
      const next = !screenOn;
      await localParticipant.setScreenShareEnabled(next);
      if (next && role === "student") setParticipation("participating");
      if (!next) showNotice("Screen sharing stopped.");
    } catch {
      showNotice("Screen sharing was cancelled.", "warn");
    }
  };

  const acceptInvite = async () => {
    setParticipation("participating");
    setInviteVisible(false);
    try {
      await localParticipant.setMicrophoneEnabled(true, { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 });
      showNotice("You are now participating. You can turn your camera on when ready.");
    } catch {
      showNotice("Microphone permission is required to speak.", "error");
    }
  };

  const handleLeave = async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    try {
      await apiRequest(
        `/classrooms/lessons/${lessonId}/leave/`,
        { method: "POST" },
        true
      );
    } catch {
      // Leaving locally must still work when the backend is unreachable.
    }
    try {
      await room.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    onLeave();
  };


  const handleEndLesson = async () => {
    if (endingLesson || leavingRef.current) return;
    if (!window.confirm("End this lesson for everyone now? Students will be disconnected and cannot rejoin.")) return;
    setEndingLesson(true);
    try {
      await apiRequest(
        `/classrooms/lessons/${lessonId}/end/`,
        { method: "POST" },
        true
      );
      leavingRef.current = true;
      try {
        await room.disconnect();
      } catch {
        // The backend has already ended the room; local navigation must continue.
      }
      onLeave();
    } catch (error) {
      setEndingLesson(false);
      showNotice(
        error instanceof Error ? error.message : "Could not end the lesson. Please try again.",
        "error"
      );
    }
  };

  const rawState = String(connectionState);
  const isConnected = rawState === "connected";
  const isReconnecting = rawState.includes("reconnect");
  const isConnecting = rawState === "connecting";
  const connLabel = isConnected
    ? "Connected"
    : isReconnecting
      ? "Reconnecting"
      : isConnecting
        ? "Connecting"
        : "Disconnected";
  const connTone = isConnected ? "" : isReconnecting ? s.warn : s.bad;
  const localAudioQuality = String(localParticipant?.connectionQuality ?? "").toLowerCase();

  const activeTab: "chat" | "people" = panel === "people" ? "people" : "chat";
  const stageName = stageTrack ? displayName(stageTrack.participant) : "";
  const stageIsScreen = stageTrack?.source === Track.Source.ScreenShare;
  const localName = localParticipant ? displayName(localParticipant) : "You";

  const orderedParticipants = useMemo(() => {
    return [...participants].sort((a, b) => {
      if (a.identity === teacherIdentity) return -1;
      if (b.identity === teacherIdentity) return 1;
      if (a.isLocal) return -1;
      if (b.isLocal) return 1;
      return displayName(a).localeCompare(displayName(b));
    });
  }, [participants, teacherIdentity]);

  return (
    <div className={s.shell}>
      <header className={s.topbar}>
        <div className={s.brand}>
          <div className={s.brandMark} />
          <span>LiveLearn</span>
        </div>
        <div className={s.titleBlock}>
          <div className={s.title}>{title}</div>
          <div className={s.subtitle}>
            {subject || "Live classroom"} · {role === "teacher" ? "Teacher" : "Student"}
          </div>
        </div>
        <div className={s.spacer} />
        <span className={s.livePill}>
          <span className={s.liveDot} /> Live
        </span>
        <span className={s.countPill}>👥 {participants.length}</span>
        <span className={s.connPill}>
          <span className={`${s.connDot} ${connTone}`} /> {connLabel}
        </span>
        {localAudioQuality && <span className={s.connPill} title="LiveKit connection quality">Network: {localAudioQuality}</span>}
        <>{role === "teacher" && (
          <button type="button" className={s.leaveTop} onClick={() => void handleEndLesson()} disabled={endingLesson}>
            {endingLesson ? "Ending…" : "■ End lesson"}
          </button>
        )}
        <button type="button" className={s.leaveTop} onClick={() => void handleLeave()}>
          ✕ <span>Leave</span>
        </button></>
      </header>

      <div className={s.body}>
        <div className={s.stageWrap}>
          <div ref={stageRef} className={s.stage}>
            {role === "student" && canPublish && participation === "viewer" && inviteVisible && (
              <div className={s.banner}>
                <div className={s.bannerText}>
                  <span className={s.bannerTitle}>The teacher invited you to speak</span>
                  Accept to turn on your microphone. You can keep watching without joining.
                </div>
                <button type="button" className={s.bannerBtn} onClick={() => void acceptInvite()}>
                  Accept
                </button>
                <button
                  type="button"
                  className={`${s.bannerBtn} ${s.bannerGhost}`}
                  onClick={() => setInviteVisible(false)}
                >
                  Not now
                </button>
              </div>
            )}

            {screenShareMessage && <div key={screenShareMessage.id} role="status" aria-live="polite" style={{ position: "absolute", zIndex: 40, top: 16, left: "50%", transform: "translateX(-50%)", width: "min(92%, 520px)", padding: "12px 16px", borderRadius: 14, background: "rgba(15,23,42,.94)", border: "1px solid rgba(200,241,105,.65)", color: "white", boxShadow: "0 12px 32px rgba(0,0,0,.35)", pointerEvents: "none", animation: "livelearn-message-pop .22s ease-out" }}><div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 800, color: "#C8F169", letterSpacing: ".04em" }}> <span aria-hidden="true">💬</span> NEW CLASS MESSAGE</div><div style={{ marginTop: 4, fontWeight: 700 }}>{screenShareMessage.sender}</div><div style={{ marginTop: 2, fontSize: 14, lineHeight: 1.4, overflowWrap: "anywhere" }}>{screenShareMessage.text}</div></div>}\n            {reactionFeed.length > 0 && <div aria-live="polite" aria-label="Class reactions" style={{ position: "absolute", zIndex: 30, left: 16, bottom: 18, display: "grid", gap: 7, maxWidth: "min(80%, 300px)", pointerEvents: "none" }}>{reactionFeed.map((reaction) => <div key={reaction.id} style={{ display: "flex", alignItems: "center", gap: 9, padding: "8px 12px", borderRadius: 999, background: "rgba(7,10,18,.84)", border: "1px solid rgba(200,241,105,.35)", color: "white", boxShadow: "0 5px 18px rgba(0,0,0,.28)" }}><span style={{ fontSize: 25, lineHeight: 1 }}>{reaction.emoji}</span><span style={{ fontSize: 12, fontWeight: 700 }}>{reaction.name}</span></div>)}</div>}
            <style>{`@keyframes livelearn-message-pop { from { opacity: 0; transform: translate(-50%, -10px) scale(.97); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }`}</style>
            {stageTrack ? (
              <VideoTrack
                trackRef={stageTrack}
                className={`${s.stageVideo} ${stageIsScreen ? "" : s.stageVideoCover}`}
                muted={stageTrack.participant.isLocal}
              />
            ) : (
              <div className={s.stagePlaceholder}>
                <div className={s.stageAvatar}>{initials(stageName || title)}</div>
                <div className={s.stageName}>{stageName || "Waiting for the teacher"}</div>
                <div className={s.stageHint}>
                  {role === "teacher"
                    ? isConnected
                      ? "Turn on your camera to show your live video here, or start sharing your screen."
                      : "Connecting to your classroom…"
                    : isConnected
                      ? "The classroom is ready. Video and screen sharing will appear here."
                      : "Connecting to the classroom…"}
                </div>
              </div>
            )}

            {stageTrack && (
              <div className={s.stageBadge}>
                <span>{stageIsScreen ? "🖥️" : "🎥"}</span>
                <span className={s.stageBadgeText}>
                  {stageName}
                  {stageIsScreen ? " · screen" : ""}
                </span>
              </div>
            )}

            {localCameraTrack && !screenOn && role !== "teacher" && (
              <div className={s.localPreview}>
                <VideoTrack
                  trackRef={localCameraTrack}
                  className={s.stageVideo}
                  muted
                />
                <div className={s.localPreviewLabel}>{localName}</div>
              </div>
            )}

            {!isConnected && (
              <div className={s.overlay}>
                <div className={s.overlayTitle}>
                  {isReconnecting
                    ? "Reconnecting to the classroom…"
                    : isConnecting
                      ? "Connecting to the classroom…"
                      : "Connection lost"}
                </div>
                <div className={s.overlayText}>
                  {isReconnecting || isConnecting
                    ? "Your place is preserved. Audio and video will resume automatically."
                    : "Check your internet connection and rejoin. Your lesson context is kept."}
                </div>
                {!isConnecting && !isReconnecting && (
                  <button
                    type="button"
                    className={s.overlayBtn}
                    onClick={() => window.location.reload()}
                  >
                    Reconnect
                  </button>
                )}
              </div>
            )}

            {stageIsScreen && (
              <button
                type="button"
                className={s.stageExpand}
                onClick={() => void toggleScreenStageFullscreen()}
                aria-label={screenStageFullscreen ? "Exit full-screen screen share" : "View shared screen full screen"}
                title={screenStageFullscreen ? "Exit full screen" : "Full screen · landscape"}
              >
                {screenStageFullscreen ? "✕ Exit full screen" : "⛶ Full screen"}
              </button>
            )}

            {audioBlocked && (
              <button
                type="button"
                className={`${s.overlayBtn} ${s.overlayBtnGhost}`}
                style={{ position: "absolute", right: 14, top: 14, zIndex: 6 }}
                onClick={() => void room.startAudio()}
              >
                🔊 Enable sound
              </button>
            )}
          </div>

          <div className={s.thumbs}>
            {orderedParticipants.map((participant) => {
              const camera = cameraTrackFor(participant.identity);
              const name = displayName(participant);
              const isTeacher = participant.identity === teacherIdentity;
              const participantHand = hands.find(
                (hand) => hand.user_id === participant.identity
              );
              return (
                <button
                  type="button"
                  key={participant.identity}
                  className={`${s.thumb} ${
                    selectedIdentity === participant.identity ? s.thumbActive : ""
                  }`}
                  onClick={() =>
                    setSelectedIdentity((current) =>
                      current === participant.identity ? null : participant.identity
                    )
                  }
                  title={`Show ${name}`}
                >
                  {camera ? (
                    <VideoTrack
                      trackRef={camera}
                      className={s.stageVideo}
                      muted={participant.isLocal}
                    />
                  ) : (
                    <span className={s.thumbAvatar}>{initials(name)}</span>
                  )}
                  <span className={s.thumbName}>
                    {name}
                    {isTeacher ? " · Teacher" : ""}
                  </span>
                  <span className={s.thumbBadges}>
                    {isTeacher && <span className={`${s.miniBadge} ${s.miniBadgeTeacher}`}>T</span>}
                    {participantHand && (
                      <span className={`${s.miniBadge} ${s.miniBadgeHand}`}>✋</span>
                    )}
                    <span
                      className={`${s.miniBadge} ${
                        participant.isMicrophoneEnabled ? "" : s.miniBadgeMuted
                      }`}
                    >
                      {participant.isMicrophoneEnabled ? (
                        <svg className={s.miniMediaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5 11.5a7 7 0 0 0 14 0" /></svg>
                      ) : (
                        <svg className={s.miniMediaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 3 18 18M9 9v3a3 3 0 0 0 5.1 2.1M15 9V5.5a3 3 0 0 0-5.7-1.3" /></svg>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <aside className={`${s.side} ${panel ? s.sideOpen : ""}`}>
          <div className={s.sideHeader}>
            <span className={s.sideTitle}>
              {activeTab === "people" ? `Participants (${participants.length})` : "Classroom chat"}
            </span>
            <button
              type="button"
              className={s.closeSide}
              aria-label="Close panel"
              onClick={() => setPanel(null)}
            >
              ✕
            </button>
          </div>

          <div className={s.sideTabs}>
            <button
              type="button"
              className={`${s.sideTab} ${activeTab === "chat" ? s.sideTabActive : ""}`}
              onClick={() => setPanel("chat")}
            >
                </button>
            <button
              type="button"
              className={`${s.sideTab} ${activeTab === "people" ? s.sideTabActive : ""}`}
              onClick={() => setPanel("people")}
            >
              People {hands.length ? `· ${hands.length} ✋` : ""}
            </button>
          </div>

          {role === "teacher" && activeTab === "people" && (
            <div className={s.bulkSpeaking}>
              <button
                type="button"
                className={everyoneCanSpeak ? s.bulkSpeakingOff : s.bulkSpeakingOn}
                onClick={() => void toggleEveryoneSpeaking()}
                disabled={updatingEveryone || speakableParticipants.length === 0}
              >
                {updatingEveryone
                  ? "Updating speaking access…"
                  : everyoneCanSpeak
                    ? "Disallow everyone to speak"
                    : "Allow everyone to speak"}
              </button>
            </div>
          )}

          {notice && (
            <div
              className={`${s.notice} ${
                noticeTone === "error" ? s.noticeError : noticeTone === "warn" ? s.noticeWarn : ""
              }`}
            >
              {notice}
            </div>
          )}

          {activeTab === "chat" ? (
            <>
              <div className={s.chatList} ref={chatListRef}>
                {messages.length === 0 ? (
                  <div className={s.chatEmpty}>
                    No messages yet.
                    <br />
                    {guest
                      ? "Sign in to take part in the classroom conversation."
                      : role === "teacher"
                        ? "Send an announcement or start the conversation."
                        : "Ask a question or send a private message to the teacher."}
                  </div>
                ) : (
                  messages.map((message) => {
                    const announcement = message.kind === "announcement";
                    const privateMessage = message.kind === "private";
                    return (
                      <div
                        key={message.id}
                        className={`${s.msg} ${message.is_mine ? s.msgMine : ""} ${
                          announcement ? s.msgAnnouncement : ""
                        } ${privateMessage ? s.msgPrivate : ""}`}
                      >
                        <div className={s.msgMeta}>
                          <strong>{message.sender_name}</strong>
                          {message.sender_role === "teacher" && (
                            <span className={s.msgTag}>Teacher</span>
                          )}
                          {announcement && <span className={s.msgTag}>Announcement</span>}
                          {privateMessage && (
                            <span className={s.msgTag}>
                              {message.is_mine
                                ? `Private → ${message.recipient_name || "Teacher"}`
                                : "Private → you"}
                            </span>
                          )}
                          <span>{formatTime(message.created_at)}</span>
                        </div>
                        <div className={s.msgBubble}>{message.text}</div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className={s.composer}>
                {!conversationEnabled && role !== "teacher" && (
                  <div className={s.conversationNotice}>The teacher has temporarily disabled conversations.</div>
                )}
                {guest && (
                  <div className={s.chatEmpty} style={{ padding: "2px 0" }}>
                    Sign in to send messages and join the class discussion.
                  </div>
                )}
                <div className={s.composerRow}>
                  <button
                    type="button"
                    className={`${s.modeBtn} ${mode === "public" ? s.modeBtnActive : ""}`}
                    onClick={() => setMode("public")}
                  >
                    Everyone
                  </button>
                  <button
                    type="button"
                    className={`${s.modeBtn} ${mode === "private" ? s.modeBtnActive : ""}`}
                    onClick={() => setMode("private")}
                  >
                    Private
                  </button>
                  {role === "teacher" && (
                    <button
                      type="button"
                      className={`${s.modeBtn} ${
                        mode === "announcement" ? s.modeBtnActive : ""
                      }`}
                      onClick={() => setMode("announcement")}
                    >
                      Announcement
                    </button>
                  )}
                </div>
                {mode === "private" && (
                  <select
                    className={s.recipientSelect}
                    value={recipientId}
                    onChange={(event) => setRecipientId(event.target.value)}
                  >
                    {privateRecipients.length === 0 && (
                      <option value="">No recipient available</option>
                    )}
                    {privateRecipients.map((recipient) => (
                      <option key={recipient.id} value={recipient.id}>
                        {recipient.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className={s.inputRow}>
                  <textarea
                    className={s.textarea}
                    rows={1}
                    placeholder={
                      mode === "announcement"
                        ? "Send an announcement to the whole class…"
                        : mode === "private"
                          ? "Send a private message…"
                          : "Message everyone in the classroom…"
                    }
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    disabled={guest || (!conversationEnabled && role !== "teacher")}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void sendMessage();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className={s.sendBtn}
                    disabled={sending || guest || (!conversationEnabled && role !== "teacher") || !draft.trim()}
                    onClick={() => void sendMessage()}
                  >
                    {sending ? "…" : "Send"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className={s.peopleList}>
              {orderedParticipants.map((participant) => {
                const name = displayName(participant);
                const isTeacher = participant.identity === teacherIdentity;
                const participantHand = hands.find(
                  (hand) => hand.user_id === participant.identity
                );
                const isSelf = participant.isLocal;
                const canModerate = role === "teacher" && !isTeacher && !isSelf;
                return (
                  <div key={participant.identity} className={s.person}>
                    <div className={s.personTop}>
                      <span className={s.personAvatar}>{initials(name)}</span>
                      <div className={s.personInfo}>
                        <div className={s.personName}>
                          {name}
                          {subscribedParticipantIds.has(participant.identity) && <span title="Active subscriber or VIP" aria-label="Subscribed learner" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 16, height: 16, marginLeft: 6, borderRadius: "50%", background: "#168FE5", color: "#FFFFFF", fontSize: 11, fontWeight: 800, lineHeight: 1 }}>✓</span>}
                          {isSelf ? " (you)" : ""}
                        </div>
                        <div className={s.personRole}>
                          {isTeacher ? "Teacher" : "Student"}
                        </div>
                        <span
                          className={s.flag}
                          title={`Network quality: ${String(participant.connectionQuality || "unknown")}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            marginTop: 5,
                            background: participant.connectionQuality === "excellent" || participant.connectionQuality === "good" ? "rgba(34,197,94,.14)" : participant.connectionQuality === "poor" || participant.connectionQuality === "lost" ? "rgba(239,68,68,.14)" : "rgba(148,163,184,.14)",
                            color: participant.connectionQuality === "excellent" || participant.connectionQuality === "good" ? "#86EFAC" : participant.connectionQuality === "poor" || participant.connectionQuality === "lost" ? "#FCA5A5" : "#CBD5E1",
                          }}
                        >
                          <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "flex-end", gap: 2, height: 14 }}>
                            {[5, 8, 11, 14].map((height, index) => {
                              const quality = String(participant.connectionQuality || "unknown").toLowerCase();
                              const active = quality === "excellent" ? 4 : quality === "good" ? 3 : quality === "poor" ? 2 : quality === "lost" ? 0 : 1;
                              return <span key={height} style={{ width: 3, height, borderRadius: "2px 2px 0 0", background: index < active ? "currentColor" : "rgba(148,163,184,.35)" }} />;
                            })}
                          </span>
                          {String(participant.connectionQuality || "unknown").replace(/^./, (c) => c.toUpperCase())}
                        </span>
                      </div>
                      <div className={s.personFlags}>
                        {isTeacher && <span className={`${s.flag} ${s.flagTeacher}`}>Teacher</span>}
                        {participantHand && (
                          <span className={`${s.flag} ${s.flagHand}`}>✋ Hand</span>
                        )}
                        {!participant.isMicrophoneEnabled && (
                          <span className={`${s.flag} ${s.flagMuted}`}>Muted</span>
                        )}
                      </div>
                    </div>

                    {canModerate && (
                      <div className={s.personActions}>
                        <button
                          type="button"
                          className={`${s.personBtn} ${s.personBtnPrimary}`}
                          onClick={() => void setSpeaking(participant.identity, true)}
                        >
                          Invite to speak
                        </button>
                        <button
                          type="button"
                          className={s.personBtn}
                          onClick={() => void setSpeaking(participant.identity, false)}
                        >
                          Revoke
                        </button>
                        <button
                          type="button"
                          className={s.personBtn}
                          onClick={() => void moderate(participant.identity, "mute_audio")}
                        >
                          Mute
                        </button>
                        <button
                          type="button"
                          className={s.personBtn}
                          onClick={() => void moderate(participant.identity, "stop_video")}
                        >
                          Stop video
                        </button>
                        <button
                          type="button"
                          className={s.personBtn}
                          onClick={() => void moderate(participant.identity, "stop_screen_share")}
                        >
                          Stop screen
                        </button>
                        <button
                          type="button"
                          className={`${s.personBtn} ${s.personBtnDanger}`}
                          onClick={() => void moderate(participant.identity, "remove")}
                        >
                          Remove
                        </button>
                        {participantHand && (
                          <button
                            type="button"
                            className={s.personBtn}
                            onClick={() => void dismissHand(participant.identity)}
                          >
                            Dismiss hand
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      <div className={s.controls}>
        <button
          type="button"
          className={`${s.control} ${showReactionPicker ? s.controlActive : ""}`}
          onClick={() => setShowReactionPicker((visible) => !visible)}
          aria-expanded={showReactionPicker}
          title="Send a classroom reaction"
        >
          <span className={s.controlIcon} aria-hidden="true">☺</span>
          React
        </button>
        {showReactionPicker && (
          <div role="group" aria-label="Choose a reaction" style={{ display: "flex", alignItems: "center", gap: 6, padding: 8, borderRadius: 14, background: "#172033", border: "1px solid rgba(148,163,184,.25)" }}>
            {["👍", "👎", "👏", "❤️", "🎉"].map((emoji) => (
              <button key={emoji} type="button" onClick={() => void sendReaction(emoji)} aria-label={`Send ${emoji} reaction`} style={{ border: 0, borderRadius: 10, padding: "8px 10px", background: "#263244", color: "white", fontSize: 22, cursor: "pointer" }}>{emoji}</button>
            ))}
          </div>
        )}
        {role === "teacher" && (
          <button
            type="button"
            className={`${s.control} ${conversationEnabled ? "" : s.controlDanger}`}
            onClick={() => void toggleConversations()}
            disabled={updatingConversations}
            title={conversationEnabled ? "Disable student conversations" : "Enable student conversations"}
          >
            <span className={s.controlIcon} aria-hidden="true">
              <svg className={s.mediaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.5A2.5 2.5 0 0 1 3 14V5.5" />
                {!conversationEnabled && <path d="m4 4 16 16" />}
              </svg>
            </span>
            {updatingConversations ? "Updating…" : conversationEnabled ? "Disable chat" : "Enable chat"}
          </button>
        )}
        <button
          type="button"
          className={`${s.control} ${micOn ? s.controlOn : s.controlOff} ${
            !canUseMedia ? s.controlDisabled : ""
          }`}
          onClick={() => void toggleMic()}
          title={
            canUseMedia
              ? micOn
                ? "Mute microphone"
                : "Turn on microphone"
              : "The teacher must invite you to speak"
          }
        >
          <span className={s.controlIcon} aria-hidden="true">
            <svg className={s.mediaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {micOn ? <><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22M8.5 22h7" /></> : <><path d="m3 3 18 18M9 9v3a3 3 0 0 0 5.1 2.1M15 9V5.5a3 3 0 0 0-5.7-1.3M5 11.5a7 7 0 0 0 11.7 5.2M19 11.5a7 7 0 0 1-.6 2.8M12 18.5V22M8.5 22h7" /></>}
            </svg>
          </span>
        </button>

        <button type="button" className={s.control} onClick={() => setShowMicTest(true)} title="Check microphone input and permission">
          <span className={s.controlIcon} aria-hidden="true">🎙️</span>
        </button>

        <button
          type="button"
          className={`${s.control} ${camOn ? s.controlOn : s.controlOff} ${
            !canUseMedia ? s.controlDisabled : ""
          }`}
          onClick={() => void toggleCamera()}
          title={canUseMedia ? (camOn ? "Turn off camera" : "Turn on camera") : "The teacher must invite you to participate"}
        >
          <span className={s.controlIcon} aria-hidden="true">
            <svg className={s.mediaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {camOn ? <><rect x="3" y="6" width="13" height="12" rx="2.5" /><path d="m16 10 5-3v10l-5-3z" /></> : <><path d="m3 3 18 18M10.5 6H14a2 2 0 0 1 2 2v.5l5-3v13l-5-3V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 1-1.7" /></>}
            </svg>
          </span>
        </button>

        <button
          type="button"
          className={`${s.control} ${screenOn ? s.controlActive : ""} ${
            !canUseMedia || !screenShareSupported ? s.controlDisabled : ""
          }`}
          onClick={() => void toggleScreenShare()}
          title={screenShareSupported ? "Share your screen" : "Screen sharing is not supported in this browser"}
        >
          <span className={s.controlIcon}>🖥️</span>
        </button>

        {role === "student" && !guest && (
          <button
            type="button"
            className={`${s.control} ${handRaised ? s.controlActive : ""}`}
            onClick={() => void toggleHand()}
            title={handRaised ? "Lower your hand" : "Raise your hand"}
          >
            <span className={s.controlIcon}>✋</span>
          </button>
        )}

        <button
          type="button"
          className={`${s.control} ${activeTab === "people" && panel ? s.controlActive : ""}`}
          onClick={() => setPanel(activeTab === "people" && panel ? null : "people")}
          title="People"
          aria-label="People"
        >
          <span className={s.controlIcon}>👥</span>
        </button>

        <button
          type="button"
          className={`${s.control} ${activeTab === "chat" && panel ? s.controlActive : ""}`}
          onClick={() => setPanel(activeTab === "chat" && panel ? null : "chat")}
          title="Chat"
          aria-label="Chat"
        >
          <span className={s.controlIcon} aria-hidden="true">
            <svg className={s.mediaIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z" />
              <path d="M8 11h8M8 14.5h5" />
            </svg>
          </span>
          Chat
          {unread > 0 && <span className={s.badgeDot}>{unread > 9 ? "9+" : unread}</span>}
        </button>
      </div>

      {showMicTest && <MicrophoneTest onClose={() => setShowMicTest(false)} />}
      <RoomAudioRenderer />
    </div>
  );
}
