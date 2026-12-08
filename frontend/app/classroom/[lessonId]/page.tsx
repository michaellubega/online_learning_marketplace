"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import LiveClassroom from "@/components/live-classroom";
import "@livekit/components-styles";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, getAccessToken } from "@/lib/api";
import { postAuthDestination } from "@/lib/device";

type JoinDetails = {
  provider: "livekit";
  server_url: string;
  room_name: string;
  token: string;
  role: "teacher" | "student";
  teacher_identity?: string;
  can_publish?: boolean;
  lesson: {
    title: string;
    subject_name: string | null;
    starts_at: string;
    duration_minutes: number;
    is_free?: boolean;
    teacher: string;
  };
};

export default function ClassroomPage() {
  const params = useParams<{ lessonId: string }>();
  const router = useRouter();
  const [details, setDetails] = useState<JoinDetails | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getAccessToken()) {
      setError("Please sign in before joining this classroom.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    apiRequest<JoinDetails>(
      `/classrooms/lessons/${params.lessonId}/join-token/`,
      { method: "POST" },
      true
    )
      .then(setDetails)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Unable to join this classroom.")
      )
      .finally(() => setLoading(false));
  }, [params.lessonId]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="page-shell">
          <div className="page-kicker">LIVE CLASSROOM</div>
          <div className="notice">This lesson is recorded automatically. Preparing your secure classroom connection…</div>
        </main>
        <SiteFooter />
      </>
    );
  }

  if (error || !details) {
    return (
      <>
        <SiteHeader />
        <main className="page-shell">
          <div className="page-kicker">LIVE CLASSROOM</div>
          <section className="panel">
            <h1 className="page-title">Unable to join</h1>
            <p className="muted">{error || "This classroom is not available right now."}</p>
            <Link className="button" href={postAuthDestination()}>
              Return to dashboard
            </Link>
          </section>
        </main>
        <SiteFooter />
      </>
    );
  }

  return (
    <div style={{minHeight:"100vh"}}>
      <div role="status" style={{padding:"9px 16px",background:"#fff7e6",color:"#704d00",fontSize:13,textAlign:"center"}}>
        Recording notice: this lesson is recorded automatically and will be available in the LiveLearn lesson library after processing.
      </div>
      <LiveClassroom
      serverUrl={details.server_url}
      token={details.token}
      title={details.lesson.title}
      subject={details.lesson.subject_name || "General meeting"}
      lessonId={params.lessonId}
      isFree={details.lesson.is_free !== false}
      role={details.role}
      teacherIdentity={details.teacher_identity || details.lesson.teacher}
      onLeave={() => router.push(postAuthDestination())}
      />
    </div>
  );
}
