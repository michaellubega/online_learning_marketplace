"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import LiveClassroom from "@/components/live-classroom";
import "@livekit/components-styles";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest } from "@/lib/api";

type GuestConnection = {
  server_url: string;
  room_name: string;
  token: string;
  teacher_identity: string;
  lesson: { title: string; subject_name: string | null };
};

export default function GuestLessonJoinPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [name, setName] = useState("");
  const [connection, setConnection] = useState<GuestConnection | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function requestEntry(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const result = await apiRequest<GuestConnection>(
        "/classrooms/public-lessons/" + lessonId + "/join-token/",
        { method: "POST", body: JSON.stringify({ name: name.trim() }) }
      );
      setConnection(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join the meeting.");
    } finally {
      setSending(false);
    }
  }

  if (connection) {
    return (
      <div style={{minHeight:"100vh"}}>
        <div role="status" style={{padding:"9px 16px",background:"#fff7e6",color:"#704d00",fontSize:13,textAlign:"center"}}>
          Recording notice: this lesson is recorded automatically and will be available in the LiveLearn lesson library after processing.
        </div>
      <LiveClassroom
        serverUrl={connection.server_url}
        token={connection.token}
        title={connection.lesson.title}
        subject={connection.lesson.subject_name || "General Meeting"}
        lessonId={lessonId}
        role="student"
        teacherIdentity={connection.teacher_identity}
        guest
        onLeave={() => setConnection(null)}
      />
      </div>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="page-shell">
        <div className="page-kicker">SCIENCE HUB · GUEST ACCESS</div>
        <section className="panel" style={{ maxWidth: 620, margin: "30px auto" }}>
          <h1 className="page-title" style={{ fontSize: 30 }}>
            Join the live lesson
          </h1>
          <p className="page-lead">
            Enter your name to join the meeting. Lessons are recorded automatically and made available in the learning library after processing.
          </p>
          <form onSubmit={requestEntry} style={{ display: "grid", gap: 14 }}>
            <label>
              Your name
              <input
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter your name"
                style={{ display: "block", width: "100%", marginTop: 6 }}
              />
            </label>
            <button className="button" type="submit" disabled={sending}>
              {sending ? "Joining…" : "Join meeting"}
            </button>
          </form>
          {error && <p className="notice">{error}</p>}
          <p className="muted" style={{ marginTop: 18 }}>
            <Link href="/">Return to Science Hub</Link>
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
