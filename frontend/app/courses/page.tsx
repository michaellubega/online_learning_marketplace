import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

const subjects = [
  { code: "01", name: "Mathematics", short: "MTC", description: "", times: "Monday–Friday · 9:00 AM–11:00 AM", group: "TR₁ / TR₂" },
  { code: "02", name: "Chemistry", short: "CHEM", description: "", times: "Monday–Friday · 2:00 PM–4:00 PM", group: "TR₁ / TR₂" },
  { code: "03", name: "Biology", short: "BIO", description: "", times: "Evening science period · 8:00 PM–10:00 PM", group: "TR₁ / TR₂" },
  { code: "04", name: "Physics", short: "PHY", description: "", times: "Evening science period · 8:00 PM–10:00 PM", group: "TR₁ / TR₂" },
];

export default function CoursesPage() {
  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">THE SCIENCE HUB · SECONDARY SCHOOL</div>
    <div className="catalog-heading"><div>
      <h1 className="page-title">Learn science.<br/><span>Build your future.</span></h1>

    </div><div className="catalog-count"><strong>04</strong><span>AVAILABLE<br/>SUBJECTS</span></div></div>
    <section className="school-level-panel">
      <div><span className="school-panel-kicker">THE SCIENCE HUB PROGRAMME</span><h2>Four subjects.</h2></div>
      <div className="level-switch" aria-label="Programme information"><button className="level-active" type="button">TR₁ & TR₂ <small>Class groups</small></button></div>
    </section>
    <div className="subject-grid">{subjects.map(subject=><article className="subject-card" key={subject.code}>
      <div className="subject-card-top"><span className="subject-index">{subject.code}</span><span className="subject-tag">{subject.short}</span></div>
      <h3>{subject.name}</h3>
      <div className="subject-levels"><span>{subject.group}</span></div>
      <p style={{marginTop:12,marginBottom:0,fontWeight:700,color:"#49634f"}}>{subject.times}</p>
    </article>)}</div>
    <section className="science-callout"><div><div className="page-kicker">JOIN A LIVE LESSON</div><h2>Join a class.</h2></div><div className="science-actions"><a className="button" href="/timetable">Timetable</a><a className="button button-outline" href="/subscription">Plans</a><a className="button button-outline" href="/register">Sign up</a></div></section>

  </main><SiteFooter/></>;
}
