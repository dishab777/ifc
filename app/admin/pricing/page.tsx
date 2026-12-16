import Link from "next/link";
import {requireAdmin} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabase";
import {PricingManager} from "@/components/PricingManager";
import {AdminSidebar} from "@/components/AdminSidebar";
export default async function Pricing(){await requireAdmin();const {data}=await supabaseAdmin().from("products").select("id,product_code,product_name,corporate_price,show_price,categories(name)").eq("is_archived",false).order("product_name").limit(500);return <main className="admin"><AdminSidebar/><section className="panel"><div className="eyebrow">Pricing management</div><h1>Product pricing</h1><p className="lead">Select products, review the affected records, then confirm one controlled bulk change. All updates are recorded in the activity log.</p><PricingManager initial={(data??[]) as any}/></section></main>}
