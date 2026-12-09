import type { ReactNode } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="legal-shell">
        <div className="legal-topline">
          <span>LIVELEARN · ORION13 TECHNOLOGIES</span>
          <nav aria-label="Legal pages">
            <Link href="/privacy-policy">Privacy</Link>
            <Link href="/terms-of-service">Terms</Link>
            <Link href="/delete-account">Delete account</Link>
          </nav>
        </div>
        <article className="legal-document">
          <p className="page-kicker">LEGAL</p>
          <h1>{title}<span>.</span></h1>
          <p className="legal-updated">Updated {updated}</p>
          <div className="legal-content">{children}</div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
