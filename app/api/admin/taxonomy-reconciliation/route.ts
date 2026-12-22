import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminFromRequest } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";
import { canChangeOwnerConfirmation, taxonomyReconciliationStatuses } from "@/lib/taxonomy-reconciliation";

const statusSchema=z.enum(taxonomyReconciliationStatuses);
const updateSchema = z.object({ product_id:z.string().uuid(), proposed_department_id:z.string().uuid().nullable(), proposed_category_id:z.string().uuid().nullable(), status:statusSchema, notes:z.string().max(2000).nullable().optional(), owner_confirmed:z.boolean().optional(), expected_updated_at:z.string().datetime().optional() });
const missing = (error:any) => error?.code === "42P01" || /taxonomy_reconciliation_items/i.test(error?.message || "");

export async function GET(request:NextRequest) {
  const admin=await adminFromRequest(request); if(!admin)return NextResponse.json({error:"Forbidden"},{status:403});
  const query=request.nextUrl.searchParams, page=Math.max(1,Number(query.get("page")||1)), size=Math.min(100,Math.max(1,Number(query.get("size")||50))), q=(query.get("q")||"").trim(), status=query.get("status")||"", existingCategory=query.get("existing_category")||"", proposedPrimary=query.get("proposed_primary")||"", proposedCategory=query.get("proposed_category")||"";
  const db:any=supabaseAdmin(); let products=db.from("products").select("id,product_code,product_name,category_id,department_id,categories(name,slug)",{count:"exact"}).eq("is_archived",false).order("product_code").range((page-1)*size,page*size-1); if(q)products=products.or(`product_code.ilike.%${q.replace(/[%_,()]/g,"")}%,product_name.ilike.%${q.replace(/[%_,()]/g,"")}%`);
  const [{data:rows,count,error},{data:items,itemError},{data:primaries, error:primaryError},{data:categories,error:categoryError}]=await Promise.all([products,db.from("taxonomy_reconciliation_items").select("product_id,proposed_department_id,proposed_category_id,status,owner_confirmed,notes,updated_at"),db.from("departments").select("id,name,slug").eq("is_archived",false).order("display_order"),db.from("categories").select("id,name,slug,department_id").eq("is_published",true).order("display_order")]);
  if(missing(itemError))return NextResponse.json({setupRequired:true,error:"Apply migration 20261219163450_owner_defined_taxonomy_staging.sql before using reconciliation."},{status:409});
  if(error||primaryError||categoryError||itemError)return NextResponse.json({error:(error||primaryError||categoryError||itemError).message},{status:400});
  const itemMap=new Map((items||[]).map((item:any)=>[item.product_id,item])); const merged=(rows||[]).map((product:any)=>({...product,reconciliation:itemMap.get(product.id)||null})).filter((product:any)=>!status||product.reconciliation?.status===status).filter((product:any)=>!existingCategory||product.category_id===existingCategory).filter((product:any)=>!proposedPrimary||product.reconciliation?.proposed_department_id===proposedPrimary).filter((product:any)=>!proposedCategory||product.reconciliation?.proposed_category_id===proposedCategory).map((product:any)=>admin.role==="owner"?product:{...product,reconciliation:product.reconciliation?{...product.reconciliation,owner_confirmed:undefined}:null});
  const counts={pending:0,in_progress:0,ready_for_approval:0,needs_clarification:0};(items||[]).forEach((item:any)=>{if(item.status in counts)counts[item.status as keyof typeof counts]++}); return NextResponse.json({rows:merged,total:count||0,page,size,primaries,categories,counts});
}

export async function PATCH(request:NextRequest) {
  const admin=await adminFromRequest(request); if(!admin)return NextResponse.json({error:"Forbidden"},{status:403}); const parsed=updateSchema.safeParse(await request.json()); if(!parsed.success)return NextResponse.json({error:parsed.error.flatten()},{status:422}); const input=parsed.data;
  if(Boolean(input.proposed_department_id)!==Boolean(input.proposed_category_id))return NextResponse.json({error:"Select both a primary and a secondary category, or neither."},{status:422});
  const db:any=supabaseAdmin(); if(input.proposed_category_id){const {data:category,error}=await db.from("categories").select("department_id").eq("id",input.proposed_category_id).maybeSingle();if(error||!category||category.department_id!==input.proposed_department_id)return NextResponse.json({error:"The secondary category must belong to the selected primary category."},{status:422});}
  if(!canChangeOwnerConfirmation(admin.role, input.owner_confirmed !== undefined))return NextResponse.json({error:"Only an owner can change proposed product confirmation."},{status:403});
  if(input.status==="ready_for_approval"&&(!input.proposed_department_id||!input.proposed_category_id))return NextResponse.json({error:"A complete valid mapping is required before a product is ready for approval."},{status:422});
  const changes:any={...input,updated_at:new Date().toISOString()};delete changes.expected_updated_at;let update=db.from("taxonomy_reconciliation_items").update(changes).eq("product_id",input.product_id);if(input.expected_updated_at)update=update.eq("updated_at",input.expected_updated_at);const {data,error}=await update.select().maybeSingle(); if(error)return NextResponse.json({error:error.message},{status:400});if(!data)return NextResponse.json({error:"This review changed elsewhere. Refresh before saving again."},{status:409}); return NextResponse.json(data);
}
