"use client";

import { useEffect, useState } from "react";

type BuildInfo = {
  versionName: string;
  versionCode: number;
  publishedAt: string | null;
  sizeBytes: number | null;
  releaseUrl: string | null;
};

function formatSize(bytes: number | null) {
  if (!bytes) return "APK";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB APK`;
}

export default function DownloadPage() {
  const [build, setBuild] = useState<BuildInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/download/latest?info=1", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("The latest Android build is not available right now.");
        return response.json();
      })
      .then((data: BuildInfo) => {
        if (active) setBuild(data);
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message || "Could not check the latest build.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const updated = build?.publishedAt
    ? new Intl.DateTimeFormat("en-UG", { dateStyle: "long", timeZone: "Africa/Kampala" }).format(new Date(build.publishedAt))
    : "";

  return (
    <main className="download-page">
      <div className="download-glow" />
      <header className="download-header">
        <a className="download-brand" href="/" aria-label="LiveLearn home">
          <img src="/livelearn-mark.svg" alt="" />
          <span>LiveLearn</span>
        </a>
        <span className="download-header-label">OFFICIAL ANDROID DOWNLOAD</span>
      </header>

      <section className="download-card">
        <div className="download-app-icon"><img src="/livelearn-mark.svg" alt="LiveLearn app icon" /></div>
        <p className="download-eyebrow">LEARN LIVE. GROW TOGETHER.</p>
        <h1>LiveLearn for Android</h1>
        <p className="download-description">
          Get the latest LiveLearn Android app to join live science lessons, interact with teachers and continue learning from your phone.
        </p>

        <div className="download-version">
          {loading ? (
            <><span className="download-dot loading" /> Checking the latest release…</>
          ) : build ? (
            <><span className="download-dot" /> Version {build.versionName} · {formatSize(build.sizeBytes)}{updated ? ` · Updated ${updated}` : ""}</>
          ) : (
            <><span className="download-dot unavailable" /> {error || "Latest release unavailable."}</>
          )}
        </div>

        <a className={`download-action${!build || loading ? " disabled" : ""}`} href={build && !loading ? "/api/download/latest" : undefined} aria-disabled={!build || loading}>
          Download Android APK
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M10 3v9m0 0 3.5-3.5M10 12 6.5 8.5M4 15v1.5h12V15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </a>

        <div className="download-notes">
          <p>Android devices only. The APK is downloaded from LiveLearn’s official GitHub release channel.</p>
          <p>When Android asks, allow installation from this browser, then open the downloaded file to install or update LiveLearn.</p>
          {build?.releaseUrl && <a href={build.releaseUrl} target="_blank" rel="noreferrer">View release details</a>}
        </div>
      </section>

      <footer className="download-footer">
        <span>© {new Date().getFullYear()} LiveLearn</span>
        <a href="/">Back to LiveLearn</a>
      </footer>

      <style jsx>{`
        .download-page{--purple:#a77aff;position:relative;isolation:isolate;min-height:100svh;display:flex;flex-direction:column;align-items:center;padding:26px 22px 20px;overflow:hidden;background:#101827;color:#f7f9fc;font-family:Arial,Helvetica,sans-serif}
        .download-glow{position:absolute;z-index:-1;top:-320px;left:50%;width:720px;height:720px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,#6901e74a 0,transparent 68%)}
        .download-header,.download-footer{width:min(100%,960px);display:flex;align-items:center;justify-content:space-between;gap:14px}
        .download-brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-size:19px;font-weight:800;letter-spacing:-.6px}
        .download-brand img{width:36px;height:36px}
        .download-header-label{color:#8e9bb0;font-size:9px;font-weight:800;letter-spacing:1.4px}
        .download-card{width:min(100%,540px);margin:auto 0;padding:42px 38px;text-align:center;border:1px solid #ffffff20;border-radius:25px;background:linear-gradient(145deg,#ffffff12,#ffffff06);box-shadow:0 28px 90px #0005;backdrop-filter:blur(16px)}
        .download-app-icon{width:76px;height:76px;margin:0 auto 23px;display:grid;place-items:center;border:1px solid #c39bff45;border-radius:23px;background:#6901e72b}
        .download-app-icon img{width:51px;height:51px}
        .download-eyebrow{margin:0;color:#c39bff;font-size:9px;font-weight:800;letter-spacing:2px}
        .download-card h1{margin:12px 0;color:#fff;font-size:clamp(30px,6vw,42px);line-height:1.1;letter-spacing:-1.8px}
        .download-description{margin:0 auto;max-width:420px;color:#aebbd0;font-size:13px;line-height:1.8}
        .download-version{min-height:42px;margin:26px 0 16px;padding:12px 14px;display:flex;align-items:center;justify-content:center;gap:9px;border:1px solid #ffffff18;border-radius:12px;background:#ffffff08;color:#c5cfdd;font-size:10px;line-height:1.5}
        .download-dot{width:7px;height:7px;flex:none;border-radius:50%;background:#b8e986;box-shadow:0 0 0 4px #b8e98620}
        .download-dot.loading{background:#c39bff;box-shadow:0 0 0 4px #c39bff20}
        .download-dot.unavailable{background:#f0a36d;box-shadow:0 0 0 4px #f0a36d20}
        .download-action{min-height:49px;display:flex;align-items:center;justify-content:center;gap:10px;border-radius:12px;background:#b58aff;color:#170b2a;text-decoration:none;font-size:13px;font-weight:800;box-shadow:0 10px 28px #6901e744;transition:transform .18s ease,opacity .18s ease}
        .download-action:hover{transform:translateY(-2px)}
        .download-action svg{width:18px;height:18px}
        .download-action.disabled{pointer-events:none;opacity:.4}
        .download-notes{margin-top:22px;color:#8391a6;font-size:10px;line-height:1.7}
        .download-notes p{margin:7px 0}
        .download-notes a,.download-footer a{color:#c6a8ff;text-decoration:none}
        .download-notes a:hover,.download-footer a:hover{text-decoration:underline}
        .download-footer{padding-top:17px;border-top:1px solid #ffffff16;color:#7e8ba0;font-size:10px}
        @media(max-width:520px){.download-page{padding:20px 16px 16px}.download-header-label{font-size:7px;letter-spacing:.8px}.download-card{padding:34px 20px;border-radius:20px}.download-card h1{font-size:34px}.download-description{font-size:12px}.download-version{font-size:9px}}
      `}</style>
    </main>
  );
}
