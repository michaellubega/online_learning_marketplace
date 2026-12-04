import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

export default function LecturerApplyPage(){
 return <><SiteHeader/><main className="page-shell narrow"><div className="page-kicker">TEACHER ACCESS</div><h1 className="page-title">Teacher accounts are managed by the administrator.</h1><p className="page-lead">Teacher accounts are created and activated manually. If you have been added to Science Hub, sign in using the email and password provided to you by the administrator.</p><Link className="button" href="/login">Teacher sign in</Link></main><SiteFooter/></>;
}
