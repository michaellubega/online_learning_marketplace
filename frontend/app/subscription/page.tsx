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
    <section className="science-callout" style={{marginTop:28}}><div style={{width:"100%"}}><div className="page-kicker">VIP SUBSCRIPTION PAYMENT</div><h2>Pay to activate your VIP access.</h2><p>Deposit the amount for your selected subscription plan using the payment number below. Make sure the payment is made in the recipient's name shown here.</p><div className="subject-card" style={{marginTop:18,textAlign:"left",background:"#fff",color:"#171326"}}><div className="page-kicker">PAYMENT DETAILS</div><h3 style={{fontSize:28,margin:"8px 0"}}>0788996041</h3><p style={{fontWeight:700,marginBottom:8}}>Account name: NTWARANE GIDEON</p><p>When making the deposit, enter <strong>your own full name</strong> as the payment reason/reference so we can identify your payment.</p><p style={{marginTop:10}}>After depositing, contact your teacher and share your payment confirmation and selected plan. The teacher will verify that the money has been received before activating your VIP access.</p></div><ol style={{marginTop:18,paddingLeft:22}}><li>Select your subscription duration above.</li><li>Deposit the corresponding subscription amount to <strong>0788996041</strong> in the name of <strong>NTWARANE GIDEON</strong>.</li><li>Use your full name as the payment reason/reference.</li><li>Send your payment confirmation to your teacher.</li><li>Your VIP access will be activated after the payment is verified.</li></ol><p style={{marginTop:14,fontWeight:700}}>Important: Do not send your password or PIN. A payment screenshot alone does not activate access; the payment must be confirmed as received.</p></div></section>
  </main><SiteFooter/></>;
}
