export default function HomePage() {
  return <main className="container">
    <nav className="nav"><a className="brand" href="/">Learning Marketplace</a><div className="navlinks"><a href="/courses">Explore classes</a><a href="/login">Log in</a><a className="btn" href="/register">Get started</a></div></nav>
    <section className="hero"><div className="eyebrow">Learn live. Learn from anywhere.</div><h1>Find your next class. Learn from people who know.</h1><p className="muted">Discover live online classes from independent lecturers and training institutions. Choose a class, pay securely with Mobile Money and get access to your lesson.</p><div className="actions"><a className="btn" href="/courses">Explore classes</a><a className="btn secondary" href="/register">Become a lecturer</a></div></section>
    <section className="cards"><article className="card"><h3>Discover classes</h3><p className="muted">Explore subjects, courses and upcoming live sessions.</p></article><article className="card"><h3>Pay with Mobile Money</h3><p className="muted">Purchase eligible classes using supported local payment methods.</p></article><article className="card"><h3>Join your lesson</h3><p className="muted">Access the meeting link after your payment and enrollment are confirmed.</p></article></section>
  </main>;
}
