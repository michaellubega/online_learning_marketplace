"use client";

import { useEffect, useState } from "react";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest } from "@/lib/api";

type AccessStatus = { has_access: boolean; is_vip: boolean; subscription: { starts_on: string; ends_on: string; status: string } | null };

export default function SubscriptionPage() {
  const [months, setMonths] = useState<1 | 2>(1);
  const [access, setAccess] = useState<AccessStatus | null>(null);
  const [message, setMessage] = useState("");

  async function refreshAccess() {
    try { setAccess(await apiRequest<AccessStatus>("/payments/subscription/status/", {}, true)); } catch { /* User may need to sign in first. */ }
  }
  useEffect(() => { void refreshAccess(); }, []);
  return <><SiteHeader/><main className="page-shell" style={{maxWidth:900,minHeight:"65vh"}}>
    <div className="page-kicker">SCIENCE HUB MEMBERSHIP</div>
    <h1 className="page-title">Plans.</h1>
    <p className="page-lead">Paid classes. Free lessons stay open.</p>
    {access?.has_access && <section className="school-level-panel" style={{marginTop:24}}><div><span className="school-panel-kicker">ACCESS STATUS</span><h2>{access.is_vip ? "VIP access is enabled" : "Your subscription is active"}</h2><p>{access.subscription ? "Valid " + access.subscription.starts_on + " to " + access.subscription.ends_on + "." : "You can join all paid lessons."}</p></div></section>}
    <div className="subject-grid" style={{marginTop:28}}>
      <button type="button" onClick={()=>setMonths(1)} aria-pressed={months===1} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:months===1?"2px solid #6d28d9":undefined}}><span className="subject-tag">ONE MONTH</span><h3>UGX 50,000</h3><p>One month of paid classes.</p></button>
      <button type="button" onClick={()=>setMonths(2)} aria-pressed={months===2} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:months===2?"2px solid #6d28d9":undefined}}><span className="subject-tag">TWO MONTHS</span><h3>UGX 100,000</h3><p>Two months of paid classes.</p></button>
    </div>
    <section className="science-callout" style={{marginTop:28}}><div style={{width:"100%"}}><div className="page-kicker">VIP SUBSCRIPTION PAYMENT</div><h2>VIP payment.</h2><p>Pay the selected amount below.</p><div className="subject-card" style={{marginTop:18,textAlign:"left",background:"#fff",color:"#171326"}}><div className="page-kicker">PAYMENT DETAILS</div><h3 style={{fontSize:28,margin:"8px 0"}}>0788996041</h3><p style={{fontWeight:700,marginBottom:8}}>Account name: NTWARANE GIDEON</p><p>Use your full name as payment reference.</p><p style={{marginTop:10}}>Send proof to your teacher. Access starts after verification.</p></div><p style={{marginTop:14,fontWeight:700}}>Never share your password or PIN.</p></div></section>
  </main><SiteFooter/></>;
}
