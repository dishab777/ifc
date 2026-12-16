import Link from "next/link";
import {requireAdmin} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabase";
import {DepartmentManager} from "@/components/DepartmentManager";
import {AdminSidebar} from "@/components/AdminSidebar";
export default async function Departments(){await requireAdmin();const {data}=await supabaseAdmin().from("departments").select("id,name,slug,description,icon,display_order,is_published").eq("is_archived",false).order("display_order");return <main className="admin"><AdminSidebar/><section className="panel"><div className="eyebrow">Institutional hierarchy</div><h1>Departments</h1><DepartmentManager initial={data??[]}/></section></main>}
