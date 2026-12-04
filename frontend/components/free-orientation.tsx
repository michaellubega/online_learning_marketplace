"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";

type PublicLesson = { id:string; title:string; description:string; starts_at:string; duration_minutes:number; subject_name:string; is_free:boolean; is_public:boolean };
type PublicLessonResponse = PublicLesson[] | { results?: PublicLesson[]; data?: PublicLesson[] };
export default function FreeOrientation() {
 const router = useRouter();
 const [lesson,setLesson]=useState<PublicLesson|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const loadLesson=useCallback(async():Promise<PublicLesson|null>=>{
  setLoading(true);setError("");
  try {
   const payload=await apiRequest<PublicLessonResponse>("/classrooms/public-lessons/");
   // Django REST Framework may return a paginated object instead of a bare array.
   const items=Array.isArray(payload)?payload:(payload.results??payload.data??[]);
   const found=items[0]||null;
   setLesson(found);
   if(!found) setError("The free orientation link is being prepared. Please try again in a moment.");
   return found;
  } catch {
   setLesson(null);
   setError("We couldn't load the classroom link just now. Please try again.");
   return null;
  } finally { setLoading(false); }
 },[]);
 useEffect(()=>{void loadLesson();},[loadLesson]);
 return <section style={{padding:"34px 20px",background:"linear-gradient(125deg,#071d62,#064fc5)",color:"white"}}>
  <div style={{maxWidth:1120,margin:"0 auto",display:"flex",gap:28,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}>
   <div style={{maxWidth:680}}>
    <div style={{fontWeight:800,letterSpacing:2,fontSize:12,color:"#ffdf31"}}>THE SCIENCE HUB · FREE PUBLIC SESSION</div>
    <h2 style={{fontSize:"clamp(28px,4vw,42px)",lineHeight:1.08,margin:"12px 0"}}>You're invited to our orientation meeting</h2>
    <p style={{fontSize:16,lineHeight:1.65,color:"#e5efff",margin:0}}>Meet our tutors, understand the class structure and schedule, explore learning resources and ask your questions. Everyone is welcome — no payment or account required.</p>
    <p style={{fontWeight:800,color:"#ffdf31",marginTop:16}}>Today · Friday 4 December · 2:30 PM–3:30 PM EAT</p>
   </div>
   <div style={{minWidth:220}}>
    {lesson ? <Link href={`/orientation/${lesson.id}`} className="button button-light" style={{display:"inline-flex",minHeight:50,alignItems:"center",justifyContent:"center",padding:"0 22px"}}>Join free orientation →</Link> :
     <div>
      <button type="button" className="button button-light" onClick={async()=>{const found=await loadLesson();if(found)router.push(`/orientation/${found.id}`);}} disabled={loading} style={{minHeight:50,padding:"0 22px"}}>{loading?"Checking classroom…":"Retry & open classroom →"}</button>
      {error&&<p role="status" style={{fontSize:13,color:"#fff",marginTop:10,maxWidth:260}}>{error}</p>}
     </div>}
    <div style={{fontSize:12,color:"#d7e5ff",marginTop:10}}>Free entry · Live online · Open to all</div>
   </div>
  </div>
 </section>;
}
