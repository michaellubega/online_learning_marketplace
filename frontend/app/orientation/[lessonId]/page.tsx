"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LiveKitRoom, VideoConference, RoomAudioRenderer } from "@livekit/components-react";
import "@livekit/components-styles";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest } from "@/lib/api";

type Connection = {
  provider: "livekit";
  server_url: string;
  room_name: string;
  token: string;
  role: "host" | "student";
  lesson: { title: string; subject_name: string; starts_at: string; duration_minutes: number };
};

function formatLessonTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Live learning session";
  return new Intl.DateTimeFormat("en", {
    weekday: "long", day: "numeric", month: "long",
    hour: "numeric", minute: "2-digit", timeZoneName: "short",
  }).format(date);
}

export default function PublicOrientationPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [hostCode, setHostCode] = useState("");
  const [connection, setConnection] = useState<Connection | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function join(host: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<Connection>(
        host
          ? `/classrooms/public-lessons/${lessonId}/host-token/`
          : `/classrooms/public-lessons/${lessonId}/join-token/`,
        { method: "POST", body: JSON.stringify(host ? { host_code: hostCode } : {}) },
      );
      setConnection(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't connect you. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Your browser couldn't copy the link. Copy it from the address bar instead.");
    }
  }

  if (connection) {
    const isHost = connection.role === "host";
    return (
      <main className="classroom-app">
        <header className="classroom-topbar">
          <Link href="/" className="classroom-brand">
            <span className="classroom-brand-mark">S</span>
            <span>Science Hub <small>LIVE CLASSROOM</small></span>
          </Link>
          <div className="classroom-top-meta">
            <span className="live-indicator"><i /> LIVE SESSION</span>
            <span className={`role-chip ${isHost ? "role-host" : "role-student"}`}>{isHost ? "HOST / PRESENTER" : "STUDENT / GUEST"}</span>
            <button type="button" className="classroom-copy" onClick={copyInvite}>{copied ? "Link copied" : "Copy invite link"}</button>
            <button type="button" className="classroom-exit" onClick={() => setConnection(null)}>Leave classroom</button>
          </div>
        </header>

        <section className="classroom-heading">
          <div>
            <div className="classroom-eyebrow">{connection.lesson.subject_name || "SCIENCE HUB"} <span>·</span> VIRTUAL CLASSROOM</div>
            <h1>{connection.lesson.title}</h1>
            <p>{formatLessonTime(connection.lesson.starts_at)} <span>·</span> {connection.lesson.duration_minutes} minute session</p>
          </div>
          <div className="classroom-secure"><span>✓</span><div><strong>You're connected</strong><small>Audio and video are ready</small></div></div>
        </section>

        <div className="classroom-workspace">
          <section className="classroom-stage" aria-label="Live video classroom">
            <div className="stage-label"><span><i /> CLASS IN PROGRESS</span><span>Powered by LiveKit</span></div>
            <div className="livekit-stage">
              <LiveKitRoom
                serverUrl={connection.server_url}
                token={connection.token}
                connect
                audio
                video
                options={{ adaptiveStream: true, dynacast: true }}
                onDisconnected={() => setConnection(null)}
              >
                <VideoConference />
                <RoomAudioRenderer />
              </LiveKitRoom>
            </div>
          </section>

          <aside className="classroom-sidebar">
            <div className="sidebar-card">
              <div className="sidebar-card-title"><span className="sidebar-icon">✦</span><div><strong>{isHost ? "Presenter workspace" : "Your learning space"}</strong><small>{isHost ? "Tools for leading this session" : "Tools for participating"}</small></div></div>
              {isHost ? (
                <>
                  <div className="host-tip"><strong>Present with confidence</strong><p>Use the classroom toolbar to control your microphone and camera, share slides or your screen, open class chat, and manage the participant list. Host moderation controls are reserved for the presenter.</p></div>
                  <div className="tool-row"><span>▣</span><div><strong>Share your screen</strong><small>Present slides, demonstrations or apps in every live lesson</small></div></div>
                  <div className="tool-row"><span>☷</span><div><strong>Participants & host controls</strong><small>View attendees and use available room moderation controls</small></div></div>
                  <div className="tool-row"><span>▤</span><div><strong>Class chat</strong><small>Answer questions and share messages</small></div></div>
                </>
              ) : (
                <>
                  <div className="host-tip student-tip"><strong>Make the most of the lesson</strong><p>Keep your microphone muted while listening. Use class chat to ask questions, turn on your camera when you want to participate, and share your screen when presenting is needed.</p></div>
                  <div className="tool-row"><span>◉</span><div><strong>Microphone & camera</strong><small>Choose when to speak or be seen</small></div></div>
                  <div className="tool-row"><span>▤</span><div><strong>Ask a question</strong><small>Open chat to message the presenter</small></div></div>
                  <div className="tool-row"><span>▣</span><div><strong>Share your screen</strong><small>Available to students and hosts in every live lesson</small></div></div>
                </>
              )}
            </div>
            <div className="sidebar-card classroom-help">
              <strong>Need help?</strong>
              <p>Check that your browser has permission to use your microphone and camera. Use headphones for clearer audio.</p>
              <a href="https://support.google.com/chrome/answer/2693767" target="_blank" rel="noreferrer">Camera and microphone help ↗</a>
            </div>
          </aside>
        </div>
        <footer className="classroom-footer"><span>Science Hub · Learn together, grow together</span><span>Keep your classroom link private and respectful.</span></footer>
      </main>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="join-page">
        <div className="join-background-shape join-shape-one" />
        <div className="join-background-shape join-shape-two" />
        <div className="join-container">
          <div className="join-brandline"><span className="classroom-brand-mark">S</span><span>SCIENCE HUB <i>LEARNING PLATFORM</i></span></div>
          <div className="join-grid">
            <section className="join-intro">
              <div className="join-live-pill"><i /> OPEN CLASSROOM</div>
              <p className="join-overline">WELCOME TO YOUR NEXT LESSON</p>
              <h1>Learning works<br />better <em>together.</em></h1>
              <p className="join-description">Step into a welcoming online classroom. Meet your tutor, take part in the discussion and learn alongside other students.</p>
              <div className="join-benefits">
                <div><span>✓</span> Live video and audio</div>
                <div><span>✓</span> Interactive class chat</div>
                <div><span>✓</span> Screen sharing and presentations</div>
              </div>
              <div className="join-trust">SECURE CLASSROOM <span>·</span> POWERED BY LIVEKIT</div>
            </section>

            <section className="join-card">
              <div className="join-card-heading"><div className="join-card-icon">↗</div><div><p>YOU'RE INVITED</p><h2>Join the classroom</h2></div></div>
              <p className="join-card-copy">Choose how you'd like to enter today's free Science Hub session.</p>
              <button className="join-student-button" type="button" disabled={busy} onClick={() => join(false)}>
                <span className="join-button-icon">◉</span><span><strong>{busy ? "Connecting…" : "Join as a student / guest"}</strong><small>Enter the lesson and take part</small></span><b>→</b>
              </button>
              <div className="join-divider"><span>OR</span></div>
              <div className="host-access-heading"><span>♙</span><div><strong>Are you the host?</strong><small>Enter your private presenter access code.</small></div></div>
              <label className="host-code-label" htmlFor="host-code">HOST ACCESS CODE</label>
              <input id="host-code" className="host-code-input" type="password" autoComplete="current-password" value={hostCode} onChange={e => setHostCode(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && hostCode.trim() && !busy) void join(true); }} placeholder="Enter your secure code" />
              <button className="host-join-button" type="button" disabled={busy || !hostCode.trim()} onClick={() => join(true)}>{busy ? "Verifying access…" : "Continue as host"} <span>→</span></button>
              {error && <p className="join-error" role="alert">{error}</p>}
              <div className="join-privacy">Your connection is private. Never share the host access code.</div>
            </section>
          </div>
          <div className="join-bottom"><span>© Science Hub Learning</span><span>Need help? Allow camera and microphone access when prompted.</span></div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
