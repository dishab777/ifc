import {requireAdmin} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabase";
import {AdminCategoryManager} from "@/components/AdminCategoryManager";
import {AdminSidebar} from "@/components/AdminSidebar";
export default async function Categories(){await requireAdmin();const db:any=supabaseAdmin();const [categories,primaries]=await Promise.all([db.from("categories").select("id,name,slug,department_id,short_description,display_order,is_published,is_featured").order("display_order").order("name"),db.from("departments").select("id,name").eq("is_archived",false).order("display_order").order("name")]);return <main className="admin"><AdminSidebar/><section className="panel"><div className="eyebrow">Customer-facing hierarchy</div><h1>Secondary categories</h1><AdminCategoryManager initial={(categories.data??[]) as any} primaries={primaries.data??[]}/></section></main>}
