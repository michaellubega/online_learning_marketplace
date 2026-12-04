import Link from "next/link";
export default function SiteFooter() {
  return <footer className="site-footer"><div className="footer-inner">
    <Link className="brand footer-brand" href="/"><span className="brand-mark">L</span><span>Learn<span className="brand-accent">Live</span></span></Link>
    <p>Live learning, led by people who know their subject.</p>
    <div className="footer-links"><Link href="/courses">Explore classes</Link><Link href="/lecturer/apply">Become a lecturer</Link><Link href="/login">Sign in</Link></div>
    <small>© {new Date().getFullYear()} LearnLive. Built for learners everywhere.</small>
  </div></footer>;
}
