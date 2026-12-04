import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import Link from "next/link";

export default async function Products() {
  await requireAdmin();
  const {data} = await supabaseAdmin().from("products").select("id,product_code,product_name,corporate_price,ready_stock,is_archived").order("updated_at",{ascending:false}).limit(100);
  const rows=data??[];
  return <main className="admin">
    <aside className="aside"><div className="aside-logo"><img src="/ifc-pvt-ltd-logo.jpg" alt="" /><strong>IFC Admin</strong></div><nav><Link href="/admin">Dashboard</Link><Link href="/admin/products">Products</Link><Link href="/catalogue">View catalogue</Link></nav></aside>
    <section className="panel"><div className="admin-heading"><div><div className="eyebrow">Product management</div><h1>Products</h1></div><Link href="/admin" className="btn alt">Dashboard</Link></div>
      <p style={{color:"var(--muted)"}}>CSV/XLSX imports are available through <code>/api/admin/import</code>. This view is server-rendered and protected by administrator authentication.</p>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Code</th><th>Product name</th><th>Corporate price</th><th>Availability</th><th>Status</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td>{p.product_code}</td><td><strong>{p.product_name}</strong></td><td>₹{Number(p.corporate_price).toLocaleString("en-IN")}</td><td>{p.ready_stock?"Ready":"Made to order"}</td><td>{p.is_archived?"Archived":"Published"}</td></tr>)}</tbody></table></div>
    </section>
  </main>;
}
