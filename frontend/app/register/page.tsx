"use client";
import { FormEvent,useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest } from "@/lib/api";
export default function RegisterPage(){
 const [error,setError]=useState("");const [busy,setBusy]=useState(false);const router=useRouter();
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setError("");setBusy(true);const data=new FormData(e.currentTarget);
 if(data.get("password")!==data.get("confirm_password")){setError("The passwords do not match.");setBusy(false);return;}
 try{await apiRequest("/auth/register/",{method:"POST",body:JSON.stringify({email:data.get("email"),phone_number:data.get("phone_number"),password:data.get("password")})});router.push("/login?registered=1");}
 catch(err){setError(err instanceof Error?err.message:"Could not create your account. Please try again.");}finally{setBusy(false);}}
 return <><SiteHeader/><main className="auth-shell"><div className="auth-card"><div className="page-kicker">START LEARNING</div><h1>Create your account.</h1><p className="muted">A learner account is your first step into the marketplace.</p>{error&&<div className="alert alert-error">{error}</div>}<form onSubmit={submit} className="auth-form"><label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required/></label><label>Mobile phone number<input name="phone_number" type="tel" autoComplete="tel" placeholder="+256 7XX XXX XXX" minLength={9} maxLength={20} required/></label><label>Password<input name="password" type="password" autoComplete="new-password" minLength={8} required/></label><label>Confirm password<input name="confirm_password" type="password" autoComplete="new-password" minLength={8} required/></label><button className="button button-wide" disabled={busy}>{busy?"Creating account…":"Create learner account"}</button></form><p className="auth-switch">Already registered? <Link href="/login">Sign in</Link></p><p className="form-note">Your account is created as a student. Lecturer access requires a separate manual verification process.</p></div><div className="auth-aside"><span className="aside-symbol">✳</span><h2>Keep growing.<br/>Keep discovering.</h2><p>Your next opportunity can begin with one lesson.</p></div></main><SiteFooter/></>;
}
