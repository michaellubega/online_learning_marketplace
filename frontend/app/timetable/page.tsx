import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const rows = [
  { time: "9:00 AM – 11:00 AM", subject: "MTC – Mathematics", groups: [["TR₁"], ["TR₂"], ["TR₁"], ["TR₂"], ["TR₁"]] },
  { time: "2:00 PM – 4:00 PM", subject: "Chemistry", groups: [["TR₁"], ["TR₂"], ["TR₁"], ["TR₂"], ["TR₁"]] },
  { time: "8:00 PM – 10:00 PM", subject: "Biology / Physics", groups: [["TR₁","TR₂"], ["TR₂","TR₂"], ["TR₁","TR₂"], ["TR₂","TR₂"], ["TR₁","TR₂"]] },
];
const classCodes = ["P / MTR₁", "P / MTR₂", "CTR₁", "CTR₂", "BTR₁", "BTR₂"];

export default function TimetablePage() {
  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">THE SCIENCE HUB · ONLINE CLASS</div>
    <div className="catalog-heading"><div><h1 className="page-title">Weekly class timetable</h1><p className="page-lead">Mathematics, Chemistry, Biology and Physics. All times are East Africa Time (EAT).</p></div><div className="catalog-count"><strong>03</strong><span>DAILY<br/>PERIODS</span></div></div>
    <section className="panel" style={{overflowX:"auto"}}>
      <table style={{width:"100%",minWidth:720,borderCollapse:"collapse",textAlign:"center"}}>
        <thead><tr><th style={{textAlign:"left",padding:14,background:"#f1c928",color:"#101b49"}}>TIME / SUBJECT</th>{days.map(day=><th key={day} style={{padding:14,background:"#f1c928",color:"#101b49"}}>{day}</th>)}</tr></thead>
        <tbody>{rows.map(row=><tr key={row.time}><th scope="row" style={{textAlign:"left",padding:16,borderBottom:"1px solid #dce1eb",color:"#101b49"}}><div>{row.time}</div><small style={{display:"block",marginTop:6,color:"#59647a"}}>{row.subject}</small></th>{row.groups.map((groups,i)=><td key={days[i]} style={{padding:14,borderBottom:"1px solid #dce1eb",fontSize:18,fontWeight:750,color:"#17265d"}}>{groups.map((group,index)=><div key={index} style={{lineHeight:1.55}}>{group}</div>)}</td>)}</tr>)}</tbody>
      </table>
    </section>
    <div className="dashboard-grid" style={{marginTop:24}}>
      <section className="panel"><h2>Class codes</h2><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:12,marginTop:16}}>{classCodes.map(code=><div key={code} style={{fontWeight:750,color:"#17265d",padding:"10px 12px",background:"#f4f6fb",borderRadius:8}}>✓ &nbsp;{code}</div>)}</div></section>
      <section className="panel"><h2>Join your lesson</h2><p className="muted">Check the day, time and group shown above, then open the live lesson link shared for your class.</p><Link className="button" href="/courses">Explore the four subjects</Link></section>
    </div>
    <p className="catalog-footnote">The evening timetable displays the TR₁ and TR₂ group entries exactly as shown in the supplied timetable. It does not specify which of Biology or Physics is assigned to each individual evening group.</p>
  </main><SiteFooter/></>;
}
