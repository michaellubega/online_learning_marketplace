"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken, apiRequest } from "@/lib/api";
import { postAuthDestination } from "@/lib/device";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { Icon } from "@/components/ll-icons";

type PublicLesson = {
  id: string;
  title: string;
  subject_name: string;
  teacher_name: string;
  starts_at: string;
  duration_minutes: number;
};

const APK_URL = "/downloads/app-release.apk";

export default function HomePage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const router = useRouter();
  const [liveLessons, setLiveLessons] = useState<PublicLesson[]>([]);

  useEffect(() => {
    setIsNativeApp(Boolean((window as Window & { LiveLearnNative?: unknown }).LiveLearnNative));
    const authenticated = Boolean(getAccessToken());
    setSignedIn(authenticated);
    if (authenticated) router.replace(postAuthDestination());
    apiRequest<PublicLesson[]>("/classrooms/public-lessons/").then(setLiveLessons).catch(() => setLiveLessons([]));
  }, [router]);

  if (signedIn === null || signedIn === true) return null;

  return (
    <div className="ll-page">
      <SiteHeader />
      <main style={{ flex: 1 }}>
        <section className="ll-hero">
          <div className="ll-container ll-hero-inner">
            <div className="ll-hero-copy">
              <span className="ll-chip">
                <Icon name="broadcast" />
                <span>Live classes · Expert teachers</span>
              </span>
              <h1 className="ll-display ll-balance">
                Learn live. <span className="ll-primary-text">Grow together.</span>
              </h1>
              <p className="ll-body-lg ll-balance">
                Interactive classrooms led by expert teachers, built for real-time learning on web and Android.
              </p>
              <div className="ll-hero-actions">
                <Link className="ll-btn ll-btn-primary" href="/courses">
                  Explore classes
                  <Icon name="arrow" />
                </Link>
                {!isNativeApp && (
                  <a className="ll-btn ll-btn-secondary" href={APK_URL}>
                    <Icon name="download" />
                    Android app
                  </a>
                )}
              </div>
            </div>

            <div className="ll-card ll-showcase">
              <div className="ll-card-head">
                <span className="ll-kicker">LiveLearn</span>
                <span className="ll-chip">Live class</span>
              </div>
              <div className="ll-stack" style={{ gap: 8 }}>
                <h2 className="ll-headline">
                  Learn <span className="ll-primary-text">something new.</span>
                </h2>
                <p className="ll-body ll-muted">
                  Step into live sessions and ask questions as you learn.
                </p>
              </div>
              <div className="ll-showcase-grid">
                <div className="ll-showcase-tile">
                  <Icon name="sparkle" />
                  <span>Live classes</span>
                </div>
                <div className="ll-showcase-tile">
                  <Icon name="badge" />
                  <span>Expert teachers</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {liveLessons.length > 0 && (
          <section className="ll-container" style={{ paddingBlock: "48px 8px" }}>
            <div className="ll-section-head" style={{ marginBottom: 20 }}>
              <div className="ll-stack" style={{ gap: 4 }}>
                <p className="ll-kicker">Open classrooms · Today</p>
                <h2 className="ll-headline-md">Join a live lesson.</h2>
              </div>
            </div>
            <div className="ll-grid ll-grid-2">
              {liveLessons.map(lesson => (
                <article className="ll-card ll-subject-card" key={lesson.id}>
                  <div className="ll-card-head">
                    <span className="ll-chip">Free live class</span>
                    <span className="ll-mono ll-muted">
                      {new Date(lesson.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {lesson.duration_minutes} min
                    </span>
                  </div>
                  <h3 className="ll-title-lg">{lesson.title}</h3>
                  <p className="ll-body ll-muted">
                    {lesson.subject_name} · {lesson.teacher_name}
                  </p>
                  <div className="ll-card-foot">
                    <Link
                      className="ll-btn ll-btn-primary ll-btn-sm"
                      href={getAccessToken() ? `/classroom/${lesson.id}` : `/join/${lesson.id}`}
                    >
                      Join lesson
                      <Icon name="arrow" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="ll-container ll-feature-strip" style={{ paddingTop: liveLessons.length > 0 ? 32 : 56 }}>
          <div className="ll-feature-grid">
            <div className="ll-feature">
              <span className="ll-feature-icon"><Icon name="broadcast" /></span>
              <h3 className="ll-title-md">Real-time classrooms</h3>
              <p className="ll-body-sm ll-muted">Join interactive video lessons and ask questions as you learn.</p>
            </div>
            <div className="ll-feature">
              <span className="ll-feature-icon"><Icon name="badge" /></span>
              <h3 className="ll-title-md">Expert teachers</h3>
              <p className="ll-body-sm ll-muted">Learn from experienced teachers across science and beyond.</p>
            </div>
            <div className="ll-feature">
              <span className="ll-feature-icon"><Icon name="video" /></span>
              <h3 className="ll-title-md">Recordings included</h3>
              <p className="ll-body-sm ll-muted">Catch up on lessons with recordings you can revisit anytime.</p>
            </div>
          </div>
        </section>

        {!isNativeApp && (
          <section className="ll-band-section" id="android-app">
            <div className="ll-container">
              <div className="ll-band">
                <div className="ll-stack" style={{ gap: 4 }}>
                  <p className="ll-kicker">Learn on the go</p>
                  <h2 className="ll-headline-md">LiveLearn for Android.</h2>
                  <p className="ll-body ll-muted">Join live classes and receive session alerts directly on your phone.</p>
                </div>
                <a className="ll-btn ll-btn-primary" href={APK_URL}>
                  <Icon name="download" />
                  Download app
                </a>
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
