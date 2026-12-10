"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { Icon } from "@/components/ll-icons";
import { apiRequest, getAccessToken } from "@/lib/api";

type Viewer = { first_name?: string; last_name?: string; email?: string; role?: string };

const subjects = [
  { code: "01", name: "Mathematics", short: "MTC", description: "Algebra, geometry, calculus and exam-ready problem solving.", times: "Monday–Friday · 9:00 AM–11:00 AM", group: "TR₁ / TR₂" },
  { code: "02", name: "Chemistry", short: "CHEM", description: "Organic, inorganic and physical chemistry with live lab walkthroughs.", times: "Monday–Friday · 2:00 PM–4:00 PM", group: "TR₁ / TR₂" },
  { code: "03", name: "Biology", short: "BIO", description: "Cells, systems and ecology explained with interactive diagrams.", times: "Evening science period · 8:00 PM–10:00 PM", group: "TR₁ / TR₂" },
  { code: "04", name: "Physics", short: "PHY", description: "Mechanics, waves, electricity and practical demonstrations.", times: "Evening science period · 8:00 PM–10:00 PM", group: "TR₁ / TR₂" },
];

export default function CoursesPage() {
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!getAccessToken()) {
      setReady(true);
      return;
    }
    apiRequest<Viewer>("/auth/me/", {}, true)
      .then(current => setViewer(current))
      .catch(() => setViewer(null))
      .finally(() => setReady(true));
  }, []);

  const filtered = useMemo(
    () => subjects.filter(subject => `${subject.name} ${subject.short} ${subject.description}`.toLowerCase().includes(query.toLowerCase())),
    [query],
  );

  const fullName = [viewer?.first_name, viewer?.last_name].filter(Boolean).join(" ") || viewer?.email || "LiveLearn learner";
  const initials = [viewer?.first_name, viewer?.last_name].filter(Boolean).map(part => part![0]).join("").toUpperCase() || "LL";
  const roleLabel = viewer?.role === "lecturer" ? "Teacher" : viewer?.role === "admin" ? "Administrator" : "Student";

  const catalog = (
    <>
      <div className="ll-catalog-head">
        <div className="ll-stack" style={{ gap: 8 }}>
          <p className="ll-kicker">The Science Hub · Secondary school</p>
          <h1 className="ll-headline ll-balance">
            Classes &amp; subjects.<br />
            <span className="ll-primary-text">Build your future.</span>
          </h1>
          <p className="ll-body ll-muted">Four core science subjects, taught live by expert teachers.</p>
        </div>
        <div className="ll-search">
          <Icon name="search" />
          <input
            className="ll-input"
            type="search"
            aria-label="Search classes"
            placeholder="Search classes..."
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </div>
      </div>

      <div className="ll-row" role="group" aria-label="Filter by subject">
        <span className="ll-pill is-active">All classes</span>
        <span className="ll-pill">4 subjects</span>
        <span className="ll-pill">TR₁ / TR₂</span>
      </div>

      <div className="ll-catalog-grid">
        {filtered.map(subject => (
          <article className="ll-subject-card" key={subject.code}>
            <div className="ll-subject-meta">
              <span className="ll-chip">{subject.short}</span>
              <span className="ll-subject-index">{subject.code} / SCIENCE HUB</span>
            </div>
            <h2 className="ll-title-lg">{subject.name}</h2>
            <p className="ll-body ll-muted">{subject.description}</p>
            <div className="ll-detail-row" style={{ borderBottom: 0, paddingBottom: 0 }}>
              <span className="ll-body-sm ll-muted">{subject.times}</span>
              <span className="ll-chip ll-chip-neutral">{subject.group}</span>
            </div>
            <div className="ll-card-foot" style={{ marginTop: 4 }}>
              <Link className="ll-btn ll-btn-soft ll-btn-sm" href="/live-lessons">
                Join a live lesson
                <Icon name="arrow" />
              </Link>
            </div>
          </article>
        ))}
        {filtered.length === 0 && (
          <div className="ll-empty" style={{ gridColumn: "1 / -1" }}>
            <Icon name="search" size={28} />
            <p className="ll-body">No subjects match “{query}”.</p>
          </div>
        )}
      </div>

      {viewer ? (
        <section className="ll-callout">
          <div className="ll-stack" style={{ gap: 4 }}>
            <p className="ll-kicker">Your classroom</p>
            <h2 className="ll-headline-md">Ready when you are.</h2>
            <p className="ll-body ll-muted">Open your live lessons or revisit a recorded class.</p>
          </div>
          <div className="ll-row">
            <Link className="ll-btn ll-btn-primary" href="/live-lessons">
              View live lessons
              <Icon name="arrow" />
            </Link>
            <Link className="ll-btn ll-btn-secondary" href="/recordings">Recordings</Link>
          </div>
        </section>
      ) : (
        <section className="ll-callout">
          <div className="ll-stack" style={{ gap: 4 }}>
            <p className="ll-kicker">Join a live lesson</p>
            <h2 className="ll-headline-md">Ready when you are.</h2>
            <p className="ll-body ll-muted">Create a free account and step into your first classroom.</p>
          </div>
          <div className="ll-row">
            <Link className="ll-btn ll-btn-primary" href="/register">
              Get started
              <Icon name="arrow" />
            </Link>
            <Link className="ll-btn ll-btn-secondary" href="/login">Sign in</Link>
          </div>
        </section>
      )}
    </>
  );

  // Avoid flashing the public header while the saved session is checked.
  if (!ready) return null;

  if (viewer) {
    return (
      <AppShell active="classes" title="Classes" user={{ name: fullName, role: roleLabel, initials }}>
        {catalog}
      </AppShell>
    );
  }

  return (
    <div className="ll-page">
      <SiteHeader />
      <main className="ll-container ll-catalog">{catalog}</main>
      <SiteFooter />
    </div>
  );
}
