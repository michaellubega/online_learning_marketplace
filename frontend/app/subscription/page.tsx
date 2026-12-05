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
    <h1 className="page-title">Choose your <span>subscription.</span></h1>
    <p className="page-lead">One subscription gives you access to all paid live lessons across the Science Hub subjects. Free lessons remain open to everyone.</p>
    {access?.has_access && <section className="school-level-panel" style={{marginTop:24}}><div><span className="school-panel-kicker">ACCESS STATUS</span><h2>{access.is_vip ? "VIP access is enabled" : "Your subscription is active"}</h2><p>{access.subscription ? "Valid " + access.subscription.starts_on + " to " + access.subscription.ends_on + "." : "You can join all paid lessons."}</p></div></section>}
    <div className="subject-grid" style={{marginTop:28}}>
      <button type="button" onClick={()=>setMonths(1)} aria-pressed={months===1} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:months===1?"2px solid #6d28d9":undefined}}><span className="subject-tag">ONE MONTH</span><h3>UGX 50,000</h3><p>Access all paid live lessons for one subscription period.</p></button>
      <button type="button" onClick={()=>setMonths(2)} aria-pressed={months===2} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:months===2?"2px solid #6d28d9":undefined}}><span className="subject-tag">TWO MONTHS</span><h3>UGX 100,000</h3><p>Access all paid live lessons for two consecutive subscription periods.</p></button>
    </div>
    <section className="science-callout" style={{marginTop:28}}><div style={{width:"100%"}}><div className="page-kicker">SUBSCRIPTION ACTIVATION</div><h2>Contact your teacher to subscribe.</h2><p>To get a subscription, contact your teacher and let them know which plan you have selected. The teacher will guide you through payment. Once your payment has been received and confirmed, the teacher will activate your access to paid live lessons.</p><p style={{marginTop:12,fontWeight:600}}>Your access will only be enabled after the teacher confirms receipt of your payment.</p></div></section>
  </main><SiteFooter/></>;
}
