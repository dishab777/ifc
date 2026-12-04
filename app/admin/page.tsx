import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import Link from "next/link";

export default async function Admin() {
  await requireAdmin();
  const [products, ready, exports] = await Promise.all([
    supabaseAdmin().from("products").select("id",{count:"exact",head:true}).eq("is_archived",false),
    supabaseAdmin().from("products").select("id",{count:"exact",head:true}).eq("is_archived",false).eq("ready_stock",true),
    supabaseAdmin().from("export_logs").select("id",{count:"exact",head:true}),
  ]);
  return <main className="admin">
    <aside className="aside"><div className="aside-logo"><img src="/ifc-pvt-ltd-logo.jpg" alt="" /><strong>IFC Admin</strong></div><nav><Link href="/admin">Dashboard</Link><Link href="/admin/products">Products</Link><Link href="/catalogue">View catalogue</Link></nav></aside>
    <section className="panel">
      <div className="admin-heading"><div><div className="eyebrow">Catalogue control</div><h1>Good morning.</h1></div><Link href="/admin/products" className="btn">Manage products</Link></div>
      <div className="stats">
        <div className="stat"><div className="meta">Active products</div><h2>{products.count ?? 0}</h2><p>Visible in the public catalogue.</p></div>
        <div className="stat"><div className="meta">Ready stock</div><h2>{ready.count ?? 0}</h2><p>Products with immediate availability.</p></div>
        <div className="stat"><div className="meta">Catalogue exports</div><h2>{exports.count ?? 0}</h2><p>Server-side PDF generation activity.</p></div>
      </div>
      <section className="admin-table-wrap" style={{ padding:24 }}><div className="eyebrow">Operations</div><h2 style={{margin:"8px 0"}}>Catalogue workspace</h2><p style={{color:"var(--muted)"}}>Manage product records, availability, catalogue images and validated batch imports.</p><div style={{display:"flex",gap:10,marginTop:18}}><Link href="/admin/products" className="btn">Open products</Link><Link href="/catalogue" className="btn alt">Preview public site</Link></div></section>
    </section>
  </main>;
}
