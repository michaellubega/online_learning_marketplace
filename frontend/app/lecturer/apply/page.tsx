import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";

export default function LecturerApplyPage(){
 return <><SiteHeader/><main className="page-shell narrow"><div className="page-kicker">TEACHER ACCESS</div><h1 className="page-title">Teacher access.</h1><p className="page-lead">Ask your administrator for access.</p><Link className="button" href="/login">Teacher sign in</Link></main><SiteFooter/></>;
}
