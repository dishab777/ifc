import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminFromRequest } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";

const updateSchema = z.object({ product_id:z.string().uuid(), proposed_department_id:z.string().uuid().nullable(), proposed_category_id:z.string().uuid().nullable(), status:z.enum(["pending","reviewed","unresolved"]), notes:z.string().max(2000).nullable().optional(), owner_confirmed:z.boolean().optional() });
const missing = (error:any) => error?.code === "42P01" || /taxonomy_reconciliation_items/i.test(error?.message || "");

export async function GET(request:NextRequest) {
  if (!await adminFromRequest(request)) return NextResponse.json({error:"Forbidden"},{status:403});
  const query=request.nextUrl.searchParams, page=Math.max(1,Number(query.get("page")||1)), size=Math.min(100,Math.max(1,Number(query.get("size")||50))), q=(query.get("q")||"").trim(), status=query.get("status")||"";
  const db:any=supabaseAdmin(); let products=db.from("products").select("id,product_code,product_name,category_id,department_id,categories(name,slug)",{count:"exact"}).eq("is_archived",false).order("product_code").range((page-1)*size,page*size-1); if(q)products=products.or(`product_code.ilike.%${q.replace(/[%_,()]/g,"")}%,product_name.ilike.%${q.replace(/[%_,()]/g,"")}%`);
  const [{data:rows,count,error},{data:items,itemError},{data:primaries, error:primaryError},{data:categories,error:categoryError}]=await Promise.all([products,db.from("taxonomy_reconciliation_items").select("product_id,proposed_department_id,proposed_category_id,status,owner_confirmed,notes"),db.from("departments").select("id,name,slug").eq("is_archived",false).order("display_order"),db.from("categories").select("id,name,slug,department_id").eq("is_published",true).order("display_order")]);
  if(missing(itemError))return NextResponse.json({setupRequired:true,error:"Apply migration 20261219163450_owner_defined_taxonomy_staging.sql before using reconciliation."},{status:409});
  if(error||primaryError||categoryError||itemError)return NextResponse.json({error:(error||primaryError||categoryError||itemError).message},{status:400});
  const itemMap=new Map((items||[]).map((item:any)=>[item.product_id,item])); const merged=(rows||[]).map((product:any)=>({...product,reconciliation:itemMap.get(product.id)||null})).filter((product:any)=>!status||product.reconciliation?.status===status);
  return NextResponse.json({rows:merged,total:count||0,page,size,primaries,categories});
}

export async function PATCH(request:NextRequest) {
  const admin=await adminFromRequest(request); if(!admin)return NextResponse.json({error:"Forbidden"},{status:403}); const parsed=updateSchema.safeParse(await request.json()); if(!parsed.success)return NextResponse.json({error:parsed.error.flatten()},{status:422}); const input=parsed.data;
  if(Boolean(input.proposed_department_id)!==Boolean(input.proposed_category_id))return NextResponse.json({error:"Select both a primary and a secondary category, or neither."},{status:422});
  const db:any=supabaseAdmin(); if(input.proposed_category_id){const {data:category,error}=await db.from("categories").select("department_id").eq("id",input.proposed_category_id).maybeSingle();if(error||!category||category.department_id!==input.proposed_department_id)return NextResponse.json({error:"The secondary category must belong to the selected primary category."},{status:422});}
  if(input.owner_confirmed&&admin.role!=="owner")return NextResponse.json({error:"Only an owner can confirm a proposed product mapping."},{status:403});
  const {data,error}=await db.from("taxonomy_reconciliation_items").update({...input,updated_at:new Date().toISOString()}).eq("product_id",input.product_id).select().single(); if(error)return NextResponse.json({error:error.message},{status:400}); return NextResponse.json(data);
}
