import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { AdminProductManager } from "@/components/AdminProductManager";

export default async function Products() {
  await requireAdmin();
  const [{ data: products }, { data: categories }] = await Promise.all([
    supabaseAdmin().from("products").select("id,product_code,product_name,corporate_price,mrp,category_id,is_published,show_price,is_archived,ready_stock,updated_at,categories(name),product_images(id,url,alt_text,sort_order)").order("updated_at", { ascending:false }).limit(200),
    supabaseAdmin().from("categories").select("id,name").order("name"),
  ]);
  return <main className="admin"><aside className="aside"><div className="aside-logo"><img src="/ifc-pvt-ltd-logo.jpg" alt="" /><strong>IFC Admin</strong></div><nav><Link href="/admin">Dashboard</Link><Link href="/admin/products">Products</Link><Link href="/catalogue">View catalogue</Link></nav></aside><section className="panel"><div className="admin-heading"><div><div className="eyebrow">Product management</div><h1>Products</h1><p className="lead">Create, edit, publish and control public price visibility from one workspace.</p></div><Link href="/admin" className="btn alt">Dashboard</Link></div><AdminProductManager initialProducts={(products ?? []) as any} categories={categories ?? []} /></section></main>;
}
