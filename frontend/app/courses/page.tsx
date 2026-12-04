"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

type Level = "all" | "lower" | "upper";
type Area = "all" | "science" | "humanities" | "languages" | "business" | "technology";

const subjects = [
  { name:"Mathematics", area:"science", levels:["lower","upper"], detail:"Number, algebra, geometry, statistics, calculus and problem-solving.", tag:"Core subject" },
  { name:"Biology", area:"science", levels:["lower","upper"], detail:"Cells, genetics, ecology, human physiology and practical investigations.", tag:"Life science" },
  { name:"Chemistry", area:"science", levels:["lower","upper"], detail:"Atoms, bonding, reactions, acids, organic chemistry and laboratory skills.", tag:"Physical science" },
  { name:"Physics", area:"science", levels:["lower","upper"], detail:"Mechanics, energy, waves, electricity, magnetism and practical experiments.", tag:"Physical science" },
  { name:"Agriculture", area:"science", levels:["lower","upper"], detail:"Crop and animal production, soil science, farm management and agribusiness.", tag:"Applied science" },
  { name:"Computer Studies & ICT", area:"technology", levels:["lower","upper"], detail:"Digital literacy, computer systems, programming, data and responsible technology use.", tag:"Technology" },
  { name:"Geography", area:"science", levels:["lower","upper"], detail:"Physical geography, climate, ecosystems, population and fieldwork.", tag:"Earth & environment" },
  { name:"Environmental Science", area:"science", levels:["lower","upper"], detail:"Biodiversity, conservation, pollution, climate and sustainable development.", tag:"Earth & environment" },
  { name:"General Science", area:"science", levels:["lower"], detail:"Integrated foundations in scientific investigation, matter, energy and living systems.", tag:"Lower secondary" },
  { name:"Food & Nutrition", area:"science", levels:["lower","upper"], detail:"Human nutrition, food science, hygiene and meal planning.", tag:"Applied science" },
  { name:"Technical Drawing", area:"technology", levels:["lower","upper"], detail:"Geometric construction, technical communication and design principles.", tag:"Applied technology" },
  { name:"English Language", area:"languages", levels:["lower","upper"], detail:"Grammar, comprehension, writing, literature skills and communication.", tag:"Language" },
  { name:"Kiswahili", area:"languages", levels:["lower","upper"], detail:"Language skills, comprehension, composition and communication.", tag:"Language" },
  { name:"French", area:"languages", levels:["lower","upper"], detail:"Vocabulary, grammar, listening, speaking, reading and writing.", tag:"Language" },
  { name:"History", area:"humanities", levels:["lower","upper"], detail:"Historical events, societies, source analysis and critical thinking.", tag:"Humanities" },
  { name:"Religious Education", area:"humanities", levels:["lower","upper"], detail:"Religious traditions, ethics, values and society.", tag:"Humanities" },
  { name:"Economics", area:"business", levels:["upper"], detail:"Markets, production, national income, development and economic policy.", tag:"A-level pathway" },
  { name:"Entrepreneurship", area:"business", levels:["lower","upper"], detail:"Business ideas, enterprise skills, financial literacy and innovation.", tag:"Business" },
];

const areas: {id:Area;label:string}[] = [
  {id:"all",label:"All subjects"},{id:"science",label:"Sciences & mathematics"},{id:"technology",label:"Technology"},{id:"languages",label:"Languages"},{id:"humanities",label:"Humanities"},{id:"business",label:"Business"},
];

export default function CoursesPage() {
  const [level,setLevel] = useState<Level>("all");
  const [area,setArea] = useState<Area>("all");
  const [search,setSearch] = useState("");
  const visible = useMemo(() => subjects.filter(subject =>
    (level === "all" || subject.levels.includes(level)) &&
    (area === "all" || subject.area === area) &&
    (subject.name.toLowerCase().includes(search.toLowerCase()) || subject.detail.toLowerCase().includes(search.toLowerCase()))
  ),[level,area,search]);

  return <><SiteHeader/><main className="page-shell">
    <div className="page-kicker">SECONDARY SCHOOL LEARNING</div>
    <div className="catalog-heading"><div>
      <h1 className="page-title">Build confidence.<br/><span>Master your subjects.</span></h1>
      <p className="page-lead">Extra learning support for high-school students, from foundational concepts to advanced subject preparation. Explore lower secondary (S1–S4) and upper secondary (S5–S6) pathways.</p>
    </div><div className="catalog-count"><strong>18</strong><span>SUBJECT<br/>AREAS</span></div></div>

    <section className="school-level-panel">
      <div><span className="school-panel-kicker">CHOOSE YOUR LEVEL</span><h2>Learning at the right stage</h2></div>
      <div className="level-switch" role="group" aria-label="Filter by school level">
        <button className={level==="all"?"level-active":""} onClick={()=>setLevel("all")}>All levels</button>
        <button className={level==="lower"?"level-active":""} onClick={()=>setLevel("lower")}>Lower secondary <small>S1–S4</small></button>
        <button className={level==="upper"?"level-active":""} onClick={()=>setLevel("upper")}>Upper secondary <small>S5–S6</small></button>
      </div>
    </section>

    <div className="subject-toolbar">
      <label className="subject-search"><span aria-hidden="true">⌕</span><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search mathematics, biology, physics..." aria-label="Search subjects"/></label>
      <span className="subject-total">{visible.length} subjects</span>
    </div>
    <div className="subject-filters" aria-label="Filter subjects">
      {areas.map(item=><button key={item.id} className={area===item.id?"subject-filter selected":"subject-filter"} onClick={()=>setArea(item.id)}>{item.label}</button>)}
    </div>

    {visible.length ? <div className="subject-grid">{visible.map((subject,index)=><article className="subject-card" key={subject.name}>
      <div className="subject-card-top"><span className="subject-index">{String(index+1).padStart(2,"0")}</span><span className="subject-tag">{subject.tag}</span></div>
      <h3>{subject.name}</h3><p>{subject.detail}</p>
      <div className="subject-levels">{subject.levels.includes("lower")&&<span>S1–S4</span>}{subject.levels.includes("upper")&&<span>S5–S6</span>}</div>
    </article>)}</div> : <div className="subject-empty"><h3>No matching subjects</h3><p>Try another search or choose a different subject area.</p></div>}

    <section className="science-callout"><div><div className="page-kicker">SCIENCE & MATHEMATICS</div><h2>Understand the ideas.<br/><em>Practise the problems.</em></h2><p>Dedicated support across Mathematics, Biology, Chemistry, Physics, Agriculture, Geography, Computer Studies and related science subjects.</p></div><div className="science-actions"><Link className="button" href="/register">Join as a learner</Link><Link className="button button-outline" href="/lecturer/apply">Teach a subject</Link></div></section>
    <p className="catalog-footnote">These are the subject areas the marketplace is being prepared to support, not a list of currently bookable classes. Subject combinations and availability can vary by school and curriculum. Live class publishing, enrolment and checkout are still being developed.</p>
  </main><SiteFooter/></>;
}
