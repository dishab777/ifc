import Link from "next/link";
import {requireAdmin} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabase";
import {AdminCategoryManager} from "@/components/AdminCategoryManager";
import {AdminSidebar} from "@/components/AdminSidebar";
export default async function Categories(){await requireAdmin();const {data}=await supabaseAdmin().from("categories").select("id,name,slug,short_description,display_order,is_published,is_featured").order("display_order").order("name");return <main className="admin"><AdminSidebar/><section className="panel"><div className="eyebrow">Collection management</div><h1>Categories & collections</h1><AdminCategoryManager initial={(data??[]) as any}/></section></main>}
