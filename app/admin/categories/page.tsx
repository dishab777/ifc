import Link from "next/link";
import {requireAdmin} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabase";
import {AdminCategoryManager} from "@/components/AdminCategoryManager";
export default async function Categories(){await requireAdmin();const {data}=await supabaseAdmin().from("categories").select("id,name,slug,short_description,display_order,is_published,is_featured").order("display_order").order("name");return <main className="admin"><aside className="aside"><div className="aside-logo"><img src="/ifc-pvt-ltd-logo.jpg" alt=""/><strong>IFC Admin</strong></div><nav><Link href="/admin">Dashboard</Link><Link href="/admin/products">Products</Link><Link href="/admin/categories">Collections</Link><Link href="/catalogue">View catalogue</Link></nav></aside><section className="panel"><div className="eyebrow">Collection management</div><h1>Categories & collections</h1><AdminCategoryManager initial={(data??[]) as any}/></section></main>}
