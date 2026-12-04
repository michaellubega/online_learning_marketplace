"use client";

import { useEffect, useState } from "react";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest } from "@/lib/api";

type PaymentStatus = { payment_id: string; reference: string; status: string; amount: number; currency: string; verified: boolean };
type AccessStatus = { has_access: boolean; is_vip: boolean; subscription: { starts_on: string; ends_on: string; status: string } | null };

export default function SubscriptionPage() {
  const [months, setMonths] = useState<1 | 2>(1);
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState<PaymentStatus | null>(null);
  const [access, setAccess] = useState<AccessStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function refreshAccess() {
    try { setAccess(await apiRequest<AccessStatus>("/payments/subscription/status/", {}, true)); } catch { /* User may need to sign in first. */ }
  }
  useEffect(() => { void refreshAccess(); }, []);
  useEffect(() => {
    if (!payment || payment.status === "completed" || payment.status === "failed" || payment.status === "cancelled") return;
    const timer = window.setInterval(async () => {
      try {
        const next = await apiRequest<PaymentStatus>("/payments/payments/" + payment.payment_id + "/", {}, true);
        setPayment(current => current ? { ...current, ...next } : next);
        if (next.status === "completed") { setMessage("Payment confirmed. Your subscription is now active."); await refreshAccess(); }
        if (next.status === "failed" || next.status === "cancelled") setMessage("Payment " + next.status + ". You can start another attempt.");
      } catch { /* Continue polling; webhook processing may still be underway. */ }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [payment?.payment_id, payment?.status]);

  async function startPayment() {
    setBusy(true); setMessage("");
    try {
      const result = await apiRequest<PaymentStatus & { provider_response?: Record<string, unknown> }>("/payments/subscription/checkout/", {
        method: "POST", body: JSON.stringify({ months, phone_number: phone.trim() || undefined }),
      }, true);
      setPayment(result);
      setMessage("Approve the mobile-money prompt on your phone. Access is activated only after MarzPay confirms the payment.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start payment."); }
    finally { setBusy(false); }
  }

  return <><SiteHeader/><main className="page-shell" style={{maxWidth:900,minHeight:"65vh"}}>
    <div className="page-kicker">SCIENCE HUB MEMBERSHIP</div>
    <h1 className="page-title">Choose your <span>subscription.</span></h1>
    <p className="page-lead">One subscription gives you access to all paid live lessons across the Science Hub subjects. Free lessons remain open to everyone.</p>
    {access?.has_access && <section className="school-level-panel" style={{marginTop:24}}><div><span className="school-panel-kicker">ACCESS STATUS</span><h2>{access.is_vip ? "VIP access is enabled" : "Your subscription is active"}</h2><p>{access.subscription ? "Valid " + access.subscription.starts_on + " to " + access.subscription.ends_on + "." : "You can join all paid lessons."}</p></div></section>}
    <div className="subject-grid" style={{marginTop:28}}>
      <button type="button" onClick={()=>setMonths(1)} aria-pressed={months===1} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:months===1?"2px solid #6d28d9":undefined}}><span className="subject-tag">ONE MONTH</span><h3>UGX 50,000</h3><p>Access all paid live lessons for one subscription period.</p></button>
      <button type="button" onClick={()=>setMonths(2)} aria-pressed={months===2} className="subject-card" style={{textAlign:"left",cursor:"pointer",border:months===2?"2px solid #6d28d9":undefined}}><span className="subject-tag">TWO MONTHS</span><h3>UGX 100,000</h3><p>Access all paid live lessons for two consecutive subscription periods.</p></button>
    </div>
    <section className="science-callout" style={{marginTop:28}}><div style={{width:"100%"}}><div className="page-kicker">MOBILE MONEY</div><h2>Pay with MTN or Airtel.</h2><label htmlFor="subscription-phone">Mobile-money phone number</label><input id="subscription-phone" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="e.g. +2567XXXXXXXX" style={{display:"block",width:"100%",maxWidth:420,padding:14,borderRadius:10,border:"1px solid #d5d5dc",marginTop:8,color:"#171717"}}/><button className="button" type="button" onClick={startPayment} disabled={busy || Boolean(access?.has_access)} style={{marginTop:18,opacity:busy||access?.has_access?0.6:1}}>{busy?"Starting payment…":access?.has_access?"Subscription active":"Continue to mobile money"}</button></div></section>
    {message && <p role="status" style={{marginTop:18,padding:16,borderRadius:12,background:"#f4f0ff"}}>{message}</p>}
    {payment && <section className="school-level-panel" style={{marginTop:18}}><div><span className="school-panel-kicker">PAYMENT STATUS</span><h2>{payment.status.toUpperCase()}</h2><p>Reference: {payment.reference}</p><p>Amount: UGX {payment.amount.toLocaleString("en-UG")}</p><p>{payment.verified?"Verified by MarzPay":"Waiting for provider confirmation"}</p></div></section>}
    <p className="catalog-footnote">Do not close the page while your mobile-money request is pending. The server verifies payment through MarzPay before enabling paid classrooms.</p>
  </main><SiteFooter/></>;
}
