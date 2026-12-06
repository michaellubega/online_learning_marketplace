"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { apiRequest, clearTokens, getAccessToken } from "@/lib/api";

type Overview = { users:number; students:number; teachers:number; subjects:number; active_subjects:number; live_lessons:number; completed_lessons:number; attendance_records:number; waiting_participants:number; active_subscriptions:number; vip_students:number; pending_payments:number; completed_payments:number; active_cycle:{name:string;starts_on:string;ends_on:string}|null; generated_at:string };
type CurrentUser = { email:string; first_name:string; last_name:string; role:string };
type ManagedUser = { id:string; email:string; first_name:string; last_name:string; phone_number:string; role:"student"|"lecturer"|"admin"; is_active:boolean; is_vip:boolean; subscription:{starts_on:string;ends_on:string;status:string}|null };

function Metric({label,value,detail,accent=false}:{label:string;value:number;detail:string;accent?:boolean}) {
  return <article className={"admin-metric " + (accent?"admin-metric-accent":"")}><span>{label}</span><strong>{value.toLocaleString()}</strong><small>{detail}</small></article>;
}

export default function AdminDashboardPage(){
  const [user,setUser]=useState<CurrentUser|null>(null);
  const [overview,setOverview]=useState<Overview|null>(null);
  const [records,setRecords]=useState<ManagedUser[]>([]);
  const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  const [loading,setLoading]=useState(true); const [busy,setBusy]=useState("");
  const [search,setSearch]=useState(""); const [tab,setTab]=useState<"teachers"|"students">("students");
  const [teacher,setTeacher]=useState({first_name:"",last_name:"",email:"",phone_number:"",password:""});

  const refresh=useCallback(async()=>{
    const [stats,management]=await Promise.all([
      apiRequest<Overview>("/auth/admin/overview/",{},true),
      apiRequest<{users:ManagedUser[]}>("/auth/admin/manage/",{},true)
    ]);
    setOverview(stats); setRecords(management.users);
  },[]);

  useEffect(()=>{
    if(!getAccessToken()){setError("Sign in with the administrator account to continue.");setLoading(false);return;}
    Promise.all([apiRequest<CurrentUser>("/auth/me/",{},true),refresh()])
      .then(([current])=>setUser(current))
      .catch(err=>{setError(err.message||"The administrator workspace could not be loaded.");if(String(err.message).toLowerCase().includes("token"))clearTokens();})
      .finally(()=>setLoading(false));
  },[refresh]);

  async function runAction(key:string,payload:Record<string,unknown>,success:string){
    setBusy(key);setError("");setNotice("");
    try{await apiRequest("/auth/admin/manage/",{method:"POST",body:JSON.stringify(payload)},true);setNotice(success);await refresh();}
    catch(err){setError(err instanceof Error?err.message:"The action could not be completed.");}
    finally{setBusy("");}
  }

  async function createTeacher(event:FormEvent){
    event.preventDefault();
    await runAction("create-teacher",{action:"create_teacher",...teacher},"Teacher account created successfully.");
    setTeacher({first_name:"",last_name:"",email:"",phone_number:"",password:""});
  }

  const visible=records.filter(item=>item.role===(tab==="teachers"?"lecturer":"student") &&
    [item.first_name,item.last_name,item.email,item.phone_number].join(" ").toLowerCase().includes(search.toLowerCase()));

  return <main className="science-admin">
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand"><span className="admin-brand-mark">S</span><span>SCIENCE HUB<small>CONTROL CENTRE</small></span></Link>
      <div className="admin-nav-label">ADMINISTRATION</div>
      <a className="admin-nav-item active" href="#overview"><span>▦</span> Overview</a>
      <a className="admin-nav-item" href="#teacher-management"><span>♙</span> Teachers</a>
      <a className="admin-nav-item" href="#student-access"><span>✦</span> VIP & subscriptions</a>
      <div className="admin-sidebar-bottom"><div className="admin-online-dot"/> Platform administration<br/><small>Restricted access</small></div>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><div><span className="admin-breadcrumb">SCIENCE HUB /</span> ADMIN WORKSPACE</div><div className="admin-user-chip"><span className="admin-avatar">{(user?.first_name||user?.email||"A").slice(0,1).toUpperCase()}</span><span>{user?.first_name||"Administrator"}<small>{user?.email||"Checking account…"}</small></span></div></header>
      <div className="admin-content" id="overview">
        <div className="admin-welcome"><div><div className="admin-eyebrow">PLATFORM CONTROL</div><h1>Administrator workspace</h1><p>Manage teacher accounts, student VIP access and subscriptions here.</p></div><button className="admin-primary-button" onClick={()=>refresh().catch(e=>setError(e.message))}>Refresh data ↻</button></div>
        {loading&&<div className="admin-state">Loading administrator workspace…</div>}
        {error&&<div className="admin-error"><strong>Action required</strong><p>{error}</p>{error.toLowerCase().includes("sign in")&&<Link href="/login">Go to login →</Link>}</div>}
        {notice&&<div className="notice" role="status">{notice}</div>}
        {overview&&<>
          <div className="admin-section-heading"><div><h2>Platform overview</h2><p>Current totals from the learning platform</p></div><span className="admin-live-tag"><i/> LIVE DATA</span></div>
          <div className="admin-metrics-grid">
            <Metric label="Total accounts" value={overview.users} detail="Registered users"/>
            <Metric label="Students" value={overview.students} detail="Student accounts"/>
            <Metric label="Teachers" value={overview.teachers} detail="Teacher accounts"/>
            <Metric label="Live lessons" value={overview.live_lessons} detail="Currently scheduled"/>
            <Metric label="Active subscriptions" value={overview.active_subscriptions} detail="Valid today" accent/>
            <Metric label="VIP students" value={overview.vip_students} detail="Full lesson access"/>
          </div>
          <section className="admin-management-card" id="teacher-management" style={{marginTop:26}}>
            <div className="admin-section-heading"><div><h2>Teacher management</h2><p>Create teacher accounts and control their sign-in access.</p></div></div>
            <form onSubmit={createTeacher} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12,margin:"18px 0 24px"}}>
              <label>First name<input required value={teacher.first_name} onChange={e=>setTeacher({...teacher,first_name:e.target.value})} placeholder="First name"/></label>
              <label>Last name<input required value={teacher.last_name} onChange={e=>setTeacher({...teacher,last_name:e.target.value})} placeholder="Last name"/></label>
              <label>Email address<input required type="email" value={teacher.email} onChange={e=>setTeacher({...teacher,email:e.target.value})} placeholder="teacher@example.com"/></label>
              <label>Phone number<input required value={teacher.phone_number} onChange={e=>setTeacher({...teacher,phone_number:e.target.value})} placeholder="+256…"/></label>
              <label>Temporary password<input required type="password" minLength={8} value={teacher.password} onChange={e=>setTeacher({...teacher,password:e.target.value})} placeholder="At least 8 characters"/></label>
              <div style={{display:"flex",alignItems:"end"}}><button className="admin-primary-button" type="submit" disabled={busy==="create-teacher"}>{busy==="create-teacher"?"Creating…":"Create teacher account"}</button></div>
            </form>
            <div className="admin-section-heading"><div><h3>Teacher accounts ({records.filter(r=>r.role==="lecturer").length})</h3><p>Enable or suspend teacher sign-in.</p></div></div>
            <div style={{display:"grid",gap:10,marginTop:14}}>
              {records.filter(r=>r.role==="lecturer").map(t=><article key={t.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",padding:13,border:"1px solid #e5e7eb",borderRadius:12}}>
                <div><strong>{[t.first_name,t.last_name].filter(Boolean).join(" ")||"Teacher"}</strong><div className="muted">{t.email} · {t.phone_number}</div><span className="status-pill" style={{marginTop:6,display:"inline-flex"}}>{t.is_active?"Account active":"Account suspended"}</span></div>
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  <button className="admin-primary-button" disabled={!!busy} onClick={()=>{if(window.confirm("Promote "+(t.first_name||t.email)+" to administrator? This grants access to the administrator workspace and platform management tools.")){runAction("admin-"+t.id,{action:"promote_teacher_to_admin",user_id:t.id},"Teacher promoted to administrator successfully.");}}}>Promote to admin</button>
                  <button className="admin-text-button" disabled={!!busy} onClick={()=>runAction("teacher-"+t.id,{action:"set_teacher_active",user_id:t.id,is_active:!t.is_active},t.is_active?"Teacher account suspended.":"Teacher account reactivated.")}>{t.is_active?"Suspend access":"Reactivate access"}</button>
                </div>
              </article>)}
              {!records.some(r=>r.role==="lecturer")&&<p className="muted">No teacher accounts have been created yet.</p>}
            </div>
            <div className="admin-section-heading" style={{marginTop:24}}><div><h3>Administrators ({records.filter(r=>r.role==="admin").length})</h3><p>Accounts with administrator privileges.</p></div></div>
            <div style={{display:"grid",gap:10,marginTop:14}}>
              {records.filter(r=>r.role==="admin").map(admin=><article key={admin.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",padding:13,border:"1px solid #e5e7eb",borderRadius:12}}>
                <div><strong>{[admin.first_name,admin.last_name].filter(Boolean).join(" ")||"Administrator"}</strong><div className="muted">{admin.email} · {admin.phone_number}</div><span className="status-pill" style={{marginTop:6,display:"inline-flex"}}>Administrator access</span></div>
              </article>)}
              {!records.some(r=>r.role==="admin")&&<p className="muted">No additional administrators have been appointed.</p>}
            </div>
          </section>
          <section className="admin-management-card" id="student-access" style={{marginTop:22}}>
            <div className="admin-section-heading"><div><h2>VIP access & subscriptions</h2><p>Grant or remove VIP access and manually activate subscription plans for students.</p></div></div>
            <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",margin:"16px 0"}}>
              <button className={tab==="teachers"?"admin-primary-button":"admin-text-button"} onClick={()=>setTab("teachers")}>Teachers</button>
              <button className={tab==="students"?"admin-primary-button":"admin-text-button"} onClick={()=>setTab("students")}>Students</button>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, email or phone" style={{marginLeft:"auto",maxWidth:320,width:"100%"}}/>
            </div>
            <div style={{display:"grid",gap:10}}>
              {visible.map(s=><article key={s.id} style={{padding:14,border:"1px solid #e5e7eb",borderRadius:12,display:"grid",gap:12}}>
                <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
                  <div><strong>{[s.first_name,s.last_name].filter(Boolean).join(" ")||s.email}</strong><div className="muted">{s.email} · {s.phone_number}</div></div>
                  <span className="status-pill">{s.role==="lecturer"?"Teacher":s.is_vip?"VIP access":"Standard access"}</span>
                </div>
                {s.role==="student"&&<div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
                  <button className="admin-primary-button" disabled={!!busy} onClick={()=>{if(window.confirm("Promote "+(s.first_name||s.email)+" to teacher? This will give the account teacher privileges and access to the teacher workspace.")){runAction("promote-"+s.id,{action:"promote_student_to_teacher",user_id:s.id},"Student promoted to teacher. Teacher privileges are now active.");}}}>Make teacher</button>
                  <button className="admin-text-button" disabled={!!busy} onClick={()=>runAction("vip-"+s.id,{action:"set_vip",user_id:s.id,is_vip:!s.is_vip},s.is_vip?"VIP access removed.":"VIP access granted.")}>{s.is_vip?"Remove VIP access":"Grant VIP access"}</button>
                  <select id={"plan-"+s.id} defaultValue="1" aria-label={"Subscription duration for "+s.email}><option value="1">1 month · UGX 50,000</option><option value="2">2 months · UGX 100,000</option></select>
                  <button className="admin-primary-button" disabled={!!busy} onClick={()=>{const el=document.getElementById("plan-"+s.id) as HTMLSelectElement|null;runAction("sub-"+s.id,{action:"grant_subscription",user_id:s.id,months:Number(el?.value||1)},"Subscription access granted.");}}>Grant subscription</button>
                  <button className="admin-text-button" disabled={!!busy||!s.subscription} onClick={()=>runAction("revoke-"+s.id,{action:"revoke_subscription",user_id:s.id},"Active subscription revoked.")}>Revoke subscription</button>
                </div>}
                {s.role==="student"&&<div className="muted">{s.subscription?"Subscription active: "+s.subscription.starts_on+" to "+s.subscription.ends_on:"No active subscription"}</div>}
              </article>)}
              {!visible.length&&<p className="muted">No matching {tab==="students"?"students":"teachers"} found.</p>}
            </div>
          </section>
          <footer className="admin-footer"><span>SCIENCE HUB · ADMINISTRATOR WORKSPACE</span><span>Updated {new Date(overview.generated_at).toLocaleString()}</span></footer>
        </>}
      </div>
    </section>
  </main>;
}
