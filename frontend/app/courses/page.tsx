import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
const categories=["Technology","Business","Languages","Personal development","Science","Creative skills"];
export default function CoursesPage(){
 return <><SiteHeader/><main className="page-shell"><div className="page-kicker">THE MARKETPLACE</div><div className="catalog-heading"><div><h1 className="page-title">Find a class that<br/><span>moves you forward.</span></h1><p className="page-lead">Explore practical knowledge and live learning experiences from independent lecturers.</p></div><div className="catalog-count"><strong>01</strong><span>MARKETPLACE<br/>FOUNDATION</span></div></div>
 <div className="category-row">{categories.map((category,i)=><span className="category-chip" key={category}>{category}</span>)}</div>
 <section className="empty-catalog"><div className="empty-icon">✦</div><div className="page-kicker">CLASSES ARE COMING</div><h2>The classroom is being prepared.</h2><p>We're completing the class publishing and discovery tools. Once lecturers can publish classes, you'll be able to browse details, schedules and prices here.</p><div className="empty-actions"><Link className="button" href="/register">Join as a learner</Link><Link className="button button-outline" href="/lecturer/apply">Apply to teach</Link></div></section>
 <div className="catalog-footnote">Class catalogue, enrolments and checkout are not yet enabled. No sample classes or prices are being presented as real offers.</div>
 </main><SiteFooter/></>;
}
