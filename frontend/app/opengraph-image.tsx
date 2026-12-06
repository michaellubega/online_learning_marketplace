import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "LiveLearn — live online learning. Learn live. Grow together.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "66px 78px",
          color: "white",
          background:
            "radial-gradient(circle at 82% 18%, #6d28d9 0, transparent 34%), linear-gradient(125deg, #100b2d 0%, #21105a 56%, #4c1d95 100%)",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="66" height="66" viewBox="0 0 64 64" style={{ borderRadius: 18, flexShrink: 0 }}>
            <defs>
              <linearGradient id="logoGradient" x1="8" y1="5" x2="56" y2="59" gradientUnits="userSpaceOnUse">
                <stop stopColor="#8B5CF6" /><stop offset="1" stopColor="#5B21B6" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="17" fill="#171044" />
            <path d="M10 19.5c8-3.5 15.3-2.8 22 2.2v28c-6.7-5-14-5.7-22-2.2z" fill="url(#logoGradient)" stroke="#C4B5FD" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M54 19.5c-8-3.5-15.3-2.8-22 2.2v28c6.7-5 14-5.7 22-2.2z" fill="url(#logoGradient)" stroke="#C4B5FD" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M28 29.5 42 37l-14 7.5z" fill="#fff" />
            <path d="M24 13c4.8-4 11.2-4 16 0M27 17c3-2.4 7-2.4 10 0" fill="none" stroke="#DDD6FE" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-1px" }}>
            LiveLearn
          </div>
          <div
            style={{
              marginLeft: 10,
              padding: "9px 16px",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,.28)",
              color: "#ddd6fe",
              fontSize: 15,
              letterSpacing: 2,
            }}
          >
            LIVE ONLINE LEARNING
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 850 }}>
          <div style={{ fontSize: 68, lineHeight: 1.08, fontWeight: 800, letterSpacing: "-2px" }}>
            Learn live.
            <br />
            <span style={{ color: "#c4b5fd" }}>Grow together.</span>
          </div>
          <div style={{ marginTop: 26, fontSize: 25, lineHeight: 1.45, color: "#e9e4ff", maxWidth: 760 }}>
            Discover live online classes led by experienced teachers. Build skills, ask questions and learn with purpose.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#ddd6fe", fontSize: 19 }}>
          <span>Knowledge is closer than you think.</span>
          <span style={{ color: "white", fontWeight: 700 }}>learn.orion13.us</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
