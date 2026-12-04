import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

const subjects = [
  { code: "01", name: "Mathematics", short: "MTC", description: "Build strong foundations in mathematical reasoning, methods and problem-solving.", times: "Monday–Friday · 9:00 AM–11:00 AM", group: "TR₁ / TR₂" },
  { code: "02", name: "Chemistry", short: "CHEM", description: "Explore matter, chemical reactions and the principles behind laboratory science.", times: "Monday–Friday · 2:00 PM–4:00 PM", group: "TR₁ / TR₂" },
  { code: "03", name: "Biology", short: "BIO", description: "Study living organisms and the biological systems that shape life.", times: "Evening science period · 8:00 PM–10:00 PM", group: "TR₁ / TR₂" },
  { code: "04", name: "Physics", short: "PHY", description: "Understand matter, energy and the physical principles of the world around us.", times: "Evening science period · 8:00 PM–10:00 PM", group: "TR₁ / TR₂" },
];

export default function CoursesPage() {
  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">THE SCIENCE HUB · SECONDARY SCHOOL</div>
    <div className="catalog-heading"><div>
      <h1 className="page-title">Learn science.<br/><span>Build your future.</span></h1>
      <p className="page-lead">Explore the four subjects currently listed on The Science Hub timetable. Choose your class group and follow the weekly lesson schedule.</p>
    </div><div className="catalog-count"><strong>04</strong><span>AVAILABLE<br/>SUBJECTS</span></div></div>
    <section className="school-level-panel">
      <div><span className="school-panel-kicker">THE SCIENCE HUB PROGRAMME</span><h2>Four focused subjects. One learning space.</h2></div>
      <div className="level-switch" aria-label="Programme information"><button className="level-active" type="button">TR₁ & TR₂ <small>Class groups</small></button></div>
    </section>
    <div className="subject-grid">{subjects.map(subject=><article className="subject-card" key={subject.code}>
      <div className="subject-card-top"><span className="subject-index">{subject.code}</span><span className="subject-tag">{subject.short}</span></div>
      <h3>{subject.name}</h3><p>{subject.description}</p>
      <div className="subject-levels"><span>{subject.group}</span></div>
      <p style={{marginTop:12,marginBottom:0,fontWeight:700,color:"#49634f"}}>{subject.times}</p>
    </article>)}</div>
    <section className="science-callout"><div><div className="page-kicker">JOIN A LIVE LESSON</div><h2>Learn together.<br/><em>Ask. Practise. Grow.</em></h2><p>Open the weekly timetable to check your group’s lesson period. Live classrooms include video, audio, class chat and screen sharing.</p></div><div className="science-actions"><a className="button" href="/timetable">View class timetable</a><a className="button button-outline" href="/subscription">View subscriptions</a><a className="button button-outline" href="/register">Join as a learner</a></div></section>
    <p className="catalog-footnote">This catalogue intentionally lists only Mathematics, Chemistry, Biology and Physics shown on the supplied Science Hub timetable. Lesson enrolment and individual group allocations are managed separately.</p>
  </main><SiteFooter/></>;
}
