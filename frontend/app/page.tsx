"use client";

import { useEffect, useState } from "react";

const MAINTENANCE_STARTED_AT = new Date("2026-12-09T13:57:00+03:00").getTime();

function getElapsedParts(now: number) {
  const totalSeconds = Math.max(0, Math.floor((now - MAINTENANCE_STARTED_AT) / 1000));
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export default function HomePage() {
  const [now, setNow] = useState(MAINTENANCE_STARTED_AT);
  const [latestBuild, setLatestBuild] = useState<{ versionName: string; publishedAt: string } | null>(null);
  const [buildLoading, setBuildLoading] = useState(true);

  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/download/latest?info=1", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Latest build unavailable");
        return response.json();
      })
      .then((data: { versionName?: string; publishedAt?: string }) => {
        if (active && data.versionName) {
          setLatestBuild({
            versionName: data.versionName,
            publishedAt: data.publishedAt || "",
          });
        }
      })
      .catch(() => {
        if (active) setLatestBuild(null);
      })
      .finally(() => {
        if (active) setBuildLoading(false);
      });
    return () => { active = false; };
  }, []);

  const elapsed = getElapsedParts(now);
  const startedAt = new Intl.DateTimeFormat("en-UG", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Africa/Kampala",
  }).format(MAINTENANCE_STARTED_AT);

  return (
    <main className="maintenance-page">
      <div className="maintenance-glow maintenance-glow-one" />
      <div className="maintenance-glow maintenance-glow-two" />

      <header className="maintenance-brand" aria-label="LiveLearn">
        <span className="maintenance-logo">L</span>
        <span>Live<span>Learn</span></span>
      </header>

      <section className="maintenance-content" aria-labelledby="maintenance-title">
        <div className="maintenance-status">
          <span className="maintenance-status-dot" />
          PLATFORM TEMPORARILY UNAVAILABLE
        </div>

        <div className="maintenance-symbol" aria-hidden="true">
          <svg viewBox="0 0 64 64" fill="none">
            <path d="M25 12h14M28 12v13L14 48a5 5 0 0 0 4.3 7.5h27.4A5 5 0 0 0 50 48L36 25V12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M21 43h22M25 35h14M27 49h10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
            <path d="m43 17 4 4 7-8" stroke="#B8E986" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>

        <p className="maintenance-eyebrow">WE’LL BE BACK SOON</p>
        <h1 id="maintenance-title">We’re making<br /><span>LiveLearn better.</span></h1>
        <p className="maintenance-description">
          LiveLearn is temporarily down while we carry out maintenance and improvements.
          We’re working to restore the learning experience as soon as possible.
        </p>

        <div className="maintenance-timer-card">
          <div className="maintenance-timer-heading">
            <span className="maintenance-live-indicator" />
            <span>MAINTENANCE IN PROGRESS</span>
          </div>
          <p className="maintenance-timer-label">Time since maintenance started</p>
          <div className="maintenance-timer" aria-live="off" aria-label={`${elapsed.days} days, ${elapsed.hours} hours, ${elapsed.minutes} minutes and ${elapsed.seconds} seconds`}>
            <div className="maintenance-time-unit"><strong>{pad(elapsed.days)}</strong><span>DAYS</span></div>
            <i>:</i>
            <div className="maintenance-time-unit"><strong>{pad(elapsed.hours)}</strong><span>HOURS</span></div>
            <i>:</i>
            <div className="maintenance-time-unit"><strong>{pad(elapsed.minutes)}</strong><span>MINUTES</span></div>
            <i>:</i>
            <div className="maintenance-time-unit"><strong>{pad(elapsed.seconds)}</strong><span>SECONDS</span></div>
          </div>
          <div className="maintenance-started">
            <span>Maintenance started</span>
            <strong>{startedAt} EAT</strong>
          </div>
        </div>

        <section className="maintenance-download" aria-label="LiveLearn Android app">
          <div className="maintenance-download-copy">
            <span className="maintenance-download-kicker">ANDROID APP</span>
            <strong>Get the latest LiveLearn app</strong>
            <span className="maintenance-download-detail">
              {buildLoading
                ? "Checking for the latest release…"
                : latestBuild
                  ? `Version ${latestBuild.versionName}${latestBuild.publishedAt ? ` · Updated ${new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeZone: "Africa/Kampala" }).format(new Date(latestBuild.publishedAt))}` : ""}`
                  : "The latest APK is temporarily unavailable. Please try again shortly."}
            </span>
          </div>
          <a
            className={`maintenance-download-button${!latestBuild || buildLoading ? " is-disabled" : ""}`}
            href={latestBuild && !buildLoading ? "/api/download/latest" : undefined}
            aria-disabled={!latestBuild || buildLoading}
            onClick={(event) => {
              if (!latestBuild || buildLoading) event.preventDefault();
            }}
          >
            Download APK
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M10 3.5v9m0 0 3.5-3.5M10 12.5 6.5 9M4 15.5v1h12v-1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </a>
        </section>

        <p className="maintenance-download-note">Android only · Download directly from LiveLearn’s official release channel.</p>
        <p className="maintenance-thanks">Thank you for your patience while we improve LiveLearn.</p>
      </section>

      <footer className="maintenance-footer">
        <span>© {new Date().getFullYear()} LiveLearn</span>
        <span>Learn live. Grow together.</span>
      </footer>

      <style jsx global>{`
        .maintenance-page{--m-ink:#17243a;--m-muted:#a7b3c5;position:relative;isolation:isolate;min-height:100svh;overflow:hidden;display:flex;flex-direction:column;align-items:center;padding:28px 24px 20px;background:#101827;color:#f7f9fc;font-family:Arial,Helvetica,sans-serif}
        .maintenance-glow{position:absolute;z-index:-1;pointer-events:none;border-radius:50%;filter:blur(2px)}
        .maintenance-glow-one{width:540px;height:540px;top:-310px;left:-180px;background:radial-gradient(circle,#6901e74a 0,transparent 68%)}
        .maintenance-glow-two{width:620px;height:620px;right:-290px;bottom:-370px;background:radial-gradient(circle,#176b5240 0,transparent 68%)}
        .maintenance-brand{width:min(100%,980px);display:flex;align-items:center;gap:11px;font-size:19px;font-weight:800;letter-spacing:-.7px}
        .maintenance-brand>span:last-child>span{color:#c39bff}
        .maintenance-logo{width:36px;height:36px;display:grid;place-items:center;border-radius:12px;background:#6901e7;color:#fff;font-size:19px;box-shadow:0 8px 24px #6901e744}
        .maintenance-content{width:min(100%,620px);flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:56px 0 48px}
        .maintenance-status{display:inline-flex;align-items:center;gap:9px;padding:9px 13px;border:1px solid #ffffff1b;border-radius:99px;background:#ffffff08;color:#d0c0f4;font-size:9px;font-weight:800;letter-spacing:1.5px}
        .maintenance-status-dot,.maintenance-live-indicator{width:7px;height:7px;border-radius:50%;background:#c39bff;box-shadow:0 0 0 4px #c39bff20}
        .maintenance-symbol{width:76px;height:76px;margin:31px 0 21px;display:grid;place-items:center;border:1px solid #c39bff35;border-radius:24px;background:linear-gradient(145deg,#6901e72b,#ffffff08);color:#d9c3ff}
        .maintenance-symbol svg{width:43px;height:43px}
        .maintenance-eyebrow{margin:0;color:#c39bff;font-size:10px;font-weight:800;letter-spacing:2.4px}
        .maintenance-content h1{margin:15px 0 15px;font-size:clamp(42px,7vw,66px);line-height:1.04;letter-spacing:-3.8px;font-weight:800}
        .maintenance-content h1 span{color:#c39bff}
        .maintenance-description{max-width:490px;margin:0;color:#b5c0d0;font-size:15px;line-height:1.8}
        .maintenance-timer-card{width:min(100%,520px);margin-top:34px;padding:23px 25px 18px;border:1px solid #ffffff20;border-radius:19px;background:linear-gradient(145deg,#ffffff12,#ffffff06);box-shadow:0 22px 70px #0003;backdrop-filter:blur(16px)}
        .maintenance-timer-heading{display:flex;align-items:center;justify-content:center;gap:9px;color:#d5dbea;font-size:9px;font-weight:800;letter-spacing:1.6px}
        .maintenance-live-indicator{background:#b8e986;box-shadow:0 0 0 4px #b8e98620}
        .maintenance-timer-label{margin:19px 0 12px;color:#91a0b5;font-size:11px}
        .maintenance-timer{display:grid;grid-template-columns:1fr auto 1fr auto 1fr auto 1fr;align-items:center;gap:9px}
        .maintenance-time-unit{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0}
        .maintenance-time-unit strong{font-variant-numeric:tabular-nums;font-size:clamp(25px,5vw,39px);line-height:1;font-weight:700;letter-spacing:-1.5px;color:#fff}
        .maintenance-time-unit span{font-size:8px;letter-spacing:1.3px;color:#94a2b5;font-weight:700}
        .maintenance-timer>i{align-self:start;margin-top:2px;color:#7f8ca0;font-size:24px;font-style:normal}
        .maintenance-started{display:flex;justify-content:space-between;gap:12px;margin-top:22px;padding-top:15px;border-top:1px solid #ffffff17;text-align:left;font-size:10px}
        .maintenance-started span{color:#91a0b5}
        .maintenance-started strong{color:#e4e8f1;font-weight:700;text-align:right}
        .maintenance-download{width:min(100%,520px);margin-top:22px;padding:17px 18px;display:flex;align-items:center;justify-content:space-between;gap:15px;text-align:left;border:1px solid #c39bff45;border-radius:17px;background:linear-gradient(120deg,#6901e72b,#ffffff08);box-shadow:0 15px 40px #0002}
        .maintenance-download-copy{min-width:0;display:flex;flex-direction:column;gap:5px}
        .maintenance-download-kicker{color:#c39bff;font-size:8px;font-weight:800;letter-spacing:1.6px}
        .maintenance-download-copy strong{color:#f7f9fc;font-size:14px;letter-spacing:-.2px}
        .maintenance-download-detail{color:#9eacc0;font-size:10px;line-height:1.5}
        .maintenance-download-button{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 14px;border-radius:11px;background:#a77aff;color:#170b2a;text-decoration:none;font-size:11px;font-weight:800;box-shadow:0 7px 20px #6901e744;transition:transform .18s ease,opacity .18s ease}
        .maintenance-download-button:hover{transform:translateY(-1px)}
        .maintenance-download-button svg{width:16px;height:16px}
        .maintenance-download-button.is-disabled{opacity:.45;cursor:not-allowed;pointer-events:none}
        .maintenance-download-note{margin:9px 0 0;color:#77869b;font-size:9px;line-height:1.5;text-align:center}
        .maintenance-thanks{margin:22px 0 0;color:#8795a9;font-size:11px;line-height:1.6}
        .maintenance-footer{width:min(100%,980px);display:flex;justify-content:space-between;gap:15px;padding-top:17px;border-top:1px solid #ffffff16;color:#7e8ba0;font-size:10px}
        @media(max-width:520px){.maintenance-page{padding:20px 17px 16px}.maintenance-content{padding:43px 0 38px}.maintenance-content h1{font-size:43px;letter-spacing:-2.5px}.maintenance-description{font-size:13px}.maintenance-timer-card{padding:20px 13px 16px;border-radius:16px}.maintenance-download{align-items:stretch;flex-direction:column;padding:15px}.maintenance-download-button{width:100%}.maintenance-timer{gap:5px}.maintenance-time-unit strong{font-size:27px}.maintenance-time-unit span{font-size:7px;letter-spacing:.8px}.maintenance-timer>i{font-size:19px}.maintenance-started{font-size:9px}.maintenance-footer{font-size:9px}}
        @media(prefers-reduced-motion:no-preference){.maintenance-status-dot,.maintenance-live-indicator{animation:maintenance-pulse 2s ease-in-out infinite}@keyframes maintenance-pulse{50%{box-shadow:0 0 0 7px #c39bff0c;opacity:.65}}}
      `}</style>
    </main>
  );
}
