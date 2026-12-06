"use client";
import { FormEvent,useEffect,useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest,saveTokens,getAccessToken,clearTokens } from "@/lib/api";
export default function LoginPage(){
 const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [showPassword,setShowPassword]=useState(false);const router=useRouter();
 useEffect(()=>{let active=true;const token=getAccessToken();if(token){apiRequest("/auth/me/",{},true).then(()=>{if(active)router.replace((window as Window & {LiveLearnNative?:unknown}).LiveLearnNative?"/mobile":"/dashboard");}).catch(()=>{clearTokens();});}return()=>{active=false;};},[router]);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setError("");setBusy(true);const data=new FormData(e.currentTarget);
 try{const tokens=await apiRequest<{access:string;refresh:string}>("/auth/token/",{method:"POST",body:JSON.stringify({email:data.get("email"),password:data.get("password")})});saveTokens(tokens.access,tokens.refresh);router.push((window as Window & {LiveLearnNative?:unknown}).LiveLearnNative?"/mobile":"/dashboard");}
 catch(err){setError(err instanceof Error?err.message:"Unable to sign in. Check your details.");}finally{setBusy(false);}}
 return <><SiteHeader/><main className="auth-shell"><div className="auth-card"><div className="page-kicker">WELCOME BACK</div><h1>Good to see you again.</h1><p className="muted">Sign in to continue your learning journey.</p>{error&&<div className="alert alert-error">{error}</div>}<form onSubmit={submit} className="auth-form"><label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required/></label><label>Password<div style={{position:"relative"}}><input name="password" type={showPassword?"text":"password"} autoComplete="current-password" placeholder="Your password" required style={{paddingRight:"5rem",width:"100%"}}/><button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword} style={{position:"absolute",right:"0.75rem",top:"50%",transform:"translateY(-50%)",border:0,background:"transparent",cursor:"pointer",fontSize:"0.875rem",fontWeight:600,color:"var(--muted, #666)"}}>{showPassword?"Hide":"Show"}</button></div></label><button className="button button-wide" disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form><p className="auth-switch">New to LiveLearn? <Link href="/register">Create an account</Link></p></div><div className="auth-aside"><span className="aside-symbol">“</span><h2>Every expert<br/>was once a beginner.</h2><p>Show up curious. Leave a little more capable.</p></div></main><SiteFooter/></>;
}
