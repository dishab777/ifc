import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import Link from "next/link";
import { AdminSidebar } from "@/components/AdminSidebar";

export default async function Admin() {
  await requireAdmin();
  const db = supabaseAdmin();
  const [products, published, drafts, archived, withoutImages, hiddenPrices, categories, departments, brands, pendingImports, pendingCandidates] = await Promise.all([
    db.from("products").select("id", { count: "exact", head: true }),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_archived", false).eq("is_published", true),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_archived", false).eq("is_published", false),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_archived", true),
    db.from("products").select("id", { count: "exact", head: true }).is("primary_image_url", null),
    db.from("products").select("id", { count: "exact", head: true }).eq("show_price", false),
    db.from("categories").select("id", { count: "exact", head: true }),
    db.from("departments").select("id", { count: "exact", head: true }).eq("is_archived", false),
    db.from("brands").select("id", { count: "exact", head: true }),
    db.from("catalogue_imports").select("id", { count: "exact", head: true }).in("status", ["uploaded", "processing", "review_required"]),
    db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("review_status", "needs_review"),
  ]);
  const count = (result: { count: number | null; error: unknown }) => result.error ? "Setup required" : result.count ?? 0;
  return <main className="admin">
    <AdminSidebar />
    <section className="panel">
      <div className="admin-heading"><div><div className="eyebrow">Catalogue control</div><h1>Good morning.</h1></div><Link href="/admin/products" className="btn">Manage products</Link></div>
      <div className="stats">
        <div className="stat"><div className="meta">Total products</div><h2>{count(products)}</h2><p>All product records, including drafts.</p></div>
        <div className="stat"><div className="meta">Published products</div><h2>{count(published)}</h2><p>Visible to catalogue customers.</p></div>
        <div className="stat"><div className="meta">Draft products</div><h2>{count(drafts)}</h2><p>Awaiting a separate publishing action.</p></div>
        <div className="stat"><div className="meta">Pending candidates</div><h2>{count(pendingCandidates)}</h2><p>Extracted records awaiting review.</p></div>
        <div className="stat"><div className="meta">PDF imports in progress</div><h2>{count(pendingImports)}</h2><p>Queued, processing or review-required jobs.</p></div>
        <div className="stat"><div className="meta">Categories / departments</div><h2>{count(categories)} / {count(departments)}</h2><p>Available catalogue classification records.</p></div>
      </div>
      <section className="admin-table-wrap" style={{ padding:24 }}><div className="eyebrow">Operations</div><h2 style={{margin:"8px 0"}}>Catalogue workspace</h2><p style={{color:"var(--muted)"}}>Archived: {count(archived)} · products without a primary image: {count(withoutImages)} · hidden prices: {count(hiddenPrices)} · brands: {count(brands)}. A “Setup required” value means its pending migration has not been applied, not that the metric is zero.</p><div style={{display:"flex",gap:10,marginTop:18}}><Link href="/admin/products" className="btn">Open products</Link><Link href="/admin/import" className="btn alt">Review imports</Link><Link href="/catalogue" className="btn alt">Preview public site</Link></div></section>
    </section>
  </main>;
}
