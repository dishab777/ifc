import { NextRequest, NextResponse } from "next/server";
import { adminFromRequest } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";

const csv = (value:unknown) => { const text=String(value ?? ""); return `"${/^[=+\-@]/.test(text)?"'":""}${text.replaceAll('"','""')}"`; };
export async function GET(request:NextRequest){
  if(!await adminFromRequest(request))return NextResponse.json({error:"Forbidden"},{status:403});
  const db:any=supabaseAdmin(); const {data,error}=await db.from("taxonomy_reconciliation_items").select("product_id,status,owner_confirmed,notes,updated_at,products(product_code,product_name,categories(name)),departments:proposed_department_id(name),categories:proposed_category_id(name)").order("product_id");
  if(error)return NextResponse.json({error:"Apply the owner taxonomy staging migration before downloading this report."},{status:409});
  const lines=["Product ID,Product code,Product name,Current secondary,Proposed primary,Proposed secondary,Status,Owner confirmed,Updated at,Notes"];
  for(const row of data||[]){const product=row.products as any;lines.push([row.product_id,product?.product_code,product?.product_name,product?.categories?.name,(row.departments as any)?.name,(row.categories as any)?.name,row.status,row.owner_confirmed,row.updated_at,row.notes].map(csv).join(","));}
  return new NextResponse(lines.join("\n"),{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":"attachment; filename=ifc-taxonomy-reconciliation.csv","cache-control":"no-store"}});
}
