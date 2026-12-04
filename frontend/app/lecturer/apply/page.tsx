"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { apiRequest, getAccessToken } from "@/lib/api";

export default function LecturerApplyPage(){
 const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [success,setSuccess]=useState("");
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setError("");setSuccess("");
  if(!getAccessToken()){setError("Please create a student account or sign in before applying.");return;}
  const form=e.currentTarget;const data=new FormData(form);setBusy(true);
  try{const result=await apiRequest<{status_display:string}>("/lecturers/applications/me/",{method:"POST",body:data},true);setSuccess("Your application has been submitted. Status: "+(result.status_display||"Pending review")+". Our team will review it manually.");form.reset();}
  catch(err){setError(err instanceof Error?err.message:"Could not submit your application.");}finally{setBusy(false);}
 }
 return <><SiteHeader/><main className="page-shell narrow"><div className="page-kicker">LECTURER COMMUNITY</div><h1 className="page-title">Teach what you know.</h1><p className="page-lead">Apply to become a verified lecturer. Our team reviews every application manually before granting lecturer access.</p>
 {error&&<div className="alert alert-error">{error} {!getAccessToken()&&<Link href="/login"> Sign in</Link>}</div>}{success&&<div className="alert alert-success">{success}</div>}
 <form className="form-card" onSubmit={submit}><div className="form-grid">
 <label>First name<input name="first_name" required maxLength={80}/></label><label>Last name<input name="last_name" required maxLength={80}/></label>
 <label className="full">Professional headline<input name="headline" required maxLength={160} placeholder="e.g. Mathematics educator and exam coach"/></label>
 <label className="full">Short biography<textarea name="biography" required rows={5} placeholder="Tell learners about your teaching experience and approach."/></label>
 <label className="full">Subjects and areas of expertise<input name="expertise" required maxLength={500} placeholder="e.g. Mathematics, Python, Accounting"/></label>
 <label>Highest qualification<input name="highest_qualification" required maxLength={160}/></label><label>Years of experience<input name="years_experience" type="number" min="0" max="60" defaultValue="0" required/></label>
 <label className="full">Verification document type<select name="document_type" required defaultValue=""><option value="" disabled>Select document type</option><option value="national_id">National ID</option><option value="passport">Passport</option><option value="academic_certificate">Academic certificate</option><option value="professional_certificate">Professional certificate</option></select></label>
 <label className="full">Upload verification document (PDF, JPG or PNG; max 5 MB)<input name="verification_document" type="file" accept=".pdf,.jpg,.jpeg,.png" required/></label>
 </div><button className="button button-wide" disabled={busy}>{busy?"Submitting…":"Submit lecturer application"}</button><p className="form-note">Your verification document is private and is only accessible to authorized platform staff.</p></form>
 </main><SiteFooter/></>;
}
