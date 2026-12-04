"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type Overview = {
  users:number; students:number; teachers:number; subjects:number; active_subjects:number;
  live_lessons:number; completed_lessons:number; attendance_records:number;
  waiting_participants:number; active_subscriptions:number; vip_students:number;
  pending_payments:number; completed_payments:number;
  active_cycle:{name:string;starts_on:string;ends_on:string}|null;
  generated_at:string;
};
type CurrentUser = { email:string; first_name:string; last_name:string; role:string };

const adminBase = "https://learning-marketplace-api-v2.onrender.com/admin/";
const sections = [
  { title:"People & access", description:"Create teacher accounts, manage students, roles and account access.", links:[
    ["All users","accounts/user/"],["Add a user","accounts/user/add/"]
  ]},
  { title:"Academics", description:"Maintain subjects and review lessons, enrolments and teaching activity.", links:[
    ["Subjects","classrooms/subject/"],["Live lessons","classrooms/livelesson/"],["Subject enrolments","classrooms/subjectenrolment/"]
  ]},
  { title:"Live operations", description:"Monitor attendance, meeting records and waiting-room requests.", links:[
    ["Attendance","classrooms/lessonattendance/"],["Waiting room","classrooms/waitingroomentry/"],["Live meetings","classrooms/livemeeting/"]
  ]},
  { title:"Subscriptions & payments", description:"Set subscription periods, grant VIP access and review payment records.", links:[
    ["Subscription cycles","payments/subscriptioncycle/"],["VIP access","payments/studentaccess/"],["Subscriptions","payments/studentsubscription/"],["Payment ledger","payments/payment/"]
  ]}
];

function Metric({label,value,detail,accent=false}:{label:string;value:number;detail:string;accent?:boolean}) {
  return <article className={"admin-metric " + (accent?"admin-metric-accent":"")}>
    <span>{label}</span><strong>{value.toLocaleString()}</strong><small>{detail}</small>
  </article>;
}

export default function AdminDashboardPage(){
  const [user,setUser]=useState<CurrentUser|null>(null);
  const [overview,setOverview]=useState<Overview|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);

  useEffect(()=>{
    if(!getAccessToken()){setError("Sign in with your administrator account to continue.");setLoading(false);return;}
    Promise.all([
      apiRequest<CurrentUser>("/auth/me/",{},true),
      apiRequest<Overview>("/auth/admin/overview/",{},true)
    ]).then(([current,stats])=>{
      setUser(current);setOverview(stats);
    }).catch(err=>{
      if(String(err.message).toLowerCase().includes("administrator")){
        setError("This account does not have administrator privileges. Sign in with an authorized Science Hub admin account.");
      }else{
        setError(err.message||"The administrator dashboard could not be loaded.");
      }
      if(String(err.message).toLowerCase().includes("token")) clearTokens();
    }).finally(()=>setLoading(false));
  },[]);

  const openAdmin=(path:string)=>window.open(adminBase+path,"_blank","noopener,noreferrer");

  return <main className="science-admin">
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand"><span className="admin-brand-mark">S</span><span>SCIENCE HUB<small>CONTROL CENTRE</small></span></Link>
      <div className="admin-nav-label">WORKSPACE</div>
      <a className="admin-nav-item active" href="#overview"><span>▦</span> Overview</a>
      {sections.map((section,i)=><a key={section.title} className="admin-nav-item" href={"#section-" + i}><span>{["♙","▤","◉","＄"][i]}</span>{section.title}</a>)}
      <div className="admin-sidebar-bottom"><div className="admin-online-dot"/> Platform administration<br/><small>Restricted access</small></div>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><div><span className="admin-breadcrumb">SCIENCE HUB /</span> ADMINISTRATION</div><div className="admin-user-chip"><span className="admin-avatar">{(user?.first_name||user?.email||"A").slice(0,1).toUpperCase()}</span><span>{user?.first_name||"Administrator"}<small>{user?.email||"Checking account…"}</small></span></div></header>
      <div className="admin-content" id="overview">
        <div className="admin-welcome"><div><div className="admin-eyebrow">PLATFORM OVERVIEW</div><h1>{"Good to see you" + (user?.first_name?", " + user.first_name:"") + "."}</h1><p>Manage your learning platform from one central workspace.</p></div><button className="admin-primary-button" onClick={()=>openAdmin("")}>Open full management <span>↗</span></button></div>
        {loading&&<div className="admin-state">Loading live platform statistics…</div>}
        {error&&<div className="admin-error"><strong>Dashboard access</strong><p>{error}</p>{error.includes("Sign in")&&<Link href="/login">Go to login →</Link>}</div>}
        {overview&&<>
          <div className="admin-section-heading"><div><h2>Platform at a glance</h2><p>Live totals from the Science Hub database</p></div><span className="admin-live-tag"><i/> LIVE DATA</span></div>
          <div className="admin-metrics-grid">
            <Metric label="Total accounts" value={overview.users} detail="All registered accounts"/>
            <Metric label="Students" value={overview.students} detail="Student accounts"/>
            <Metric label="Teachers" value={overview.teachers} detail="Teacher accounts"/>
            <Metric label="Active subjects" value={overview.active_subjects} detail={overview.subjects + " subjects in total"}/>
            <Metric label="Live lessons" value={overview.live_lessons} detail="Currently scheduled"/>
            <Metric label="Active subscriptions" value={overview.active_subscriptions} detail="Valid today" accent/>
            <Metric label="VIP students" value={overview.vip_students} detail="Full lesson access"/>
            <Metric label="Waiting room" value={overview.waiting_participants} detail="Awaiting admission"/>
          </div>
          <div className="admin-lower-grid">
            <section className="admin-cycle-card"><div className="admin-section-heading"><div><h2>Subscription cycle</h2><p>Current platform-wide billing period</p></div><span className="admin-cycle-icon">◷</span></div>
              {overview.active_cycle?<><strong className="admin-cycle-name">{overview.active_cycle.name}</strong><div className="admin-cycle-dates">{overview.active_cycle.starts_on} <span>→</span> {overview.active_cycle.ends_on}</div></>:<div className="admin-empty-cycle">No active subscription cycle has been configured.</div>}
              <button className="admin-text-button" onClick={()=>openAdmin("payments/subscriptioncycle/")}>Manage subscription cycle →</button>
            </section>
            <section className="admin-activity-card"><div className="admin-section-heading"><div><h2>Operations snapshot</h2><p>Recent platform totals</p></div></div>
              <div className="admin-activity-row"><span>Completed lessons</span><strong>{overview.completed_lessons}</strong></div>
              <div className="admin-activity-row"><span>Attendance records</span><strong>{overview.attendance_records}</strong></div>
              <div className="admin-activity-row"><span>Completed payments</span><strong>{overview.completed_payments}</strong></div>
              <div className="admin-activity-row"><span>Pending payments</span><strong className={overview.pending_payments?"admin-warning-number":""}>{overview.pending_payments}</strong></div>
            </section>
          </div>
          <div className="admin-section-heading admin-management-heading"><div><h2>Management areas</h2><p>Choose an area to manage its records and settings</p></div></div>
          <div className="admin-management-grid">
            {sections.map((section,i)=><article className="admin-management-card" id={"section-" + i} key={section.title}>
              <div className="admin-management-icon">{["♙","▤","◉","＄"][i]}</div><h3>{section.title}</h3><p>{section.description}</p>
              <div className="admin-management-links">{section.links.map(([label,path])=><button key={path} onClick={()=>openAdmin(path)}>{label}<span>↗</span></button>)}</div>
            </article>)}
          </div>
          <footer className="admin-footer"><span>SCIENCE HUB · ADMINISTRATOR WORKSPACE</span><span>Updated {new Date(overview.generated_at).toLocaleString()}</span></footer>
        </>}
      </div>
    </section>
  </main>;
}
