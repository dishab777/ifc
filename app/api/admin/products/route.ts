import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";
import { productSchema } from "@/lib/validation";

function refreshPublicPages() { revalidatePath("/"); revalidatePath("/catalogue"); }
async function syncTaxonomy(productId:string, input:any){const db:any=supabaseAdmin();if(input.subcategory_ids!==undefined){await db.from("product_subcategories").delete().eq("product_id",productId);if(input.subcategory_ids.length)await db.from("product_subcategories").insert(input.subcategory_ids.map((subcategory_id:string)=>({product_id:productId,subcategory_id})));}if(input.attribute_ids!==undefined||input.user_type_ids!==undefined){await db.from("product_taxonomy_attributes").delete().eq("product_id",productId);const ids=[...(input.attribute_ids||[]),...(input.user_type_ids||[])];if(ids.length)await db.from("product_taxonomy_attributes").insert(ids.map((taxonomy_attribute_id:string)=>({product_id:productId,taxonomy_attribute_id})));}}
function productFields(input:any){const {subcategory_ids,attribute_ids,user_type_ids,...fields}=input;return fields;}

export async function GET(request: NextRequest) {
  if (!await adminFromRequest(request)) return NextResponse.json({ error:"Forbidden" }, { status:403 });
  const { data, error } = await supabaseAdmin().from("products").select("id,product_code,product_name,corporate_price,mrp,category_id,is_published,show_price,is_archived,ready_stock,stock_quantity,inventory_status,low_stock_threshold,updated_at,product_images(id,url,alt_text,sort_order,is_primary),categories(name)").order("updated_at", { ascending:false }).limit(200);
  return error ? NextResponse.json({ error:error.message }, { status:400 }) : NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const admin = await adminFromRequest(request); if (!admin) return NextResponse.json({ error:"Forbidden" }, { status:403 });
  const parsed = productSchema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error:parsed.error.flatten() }, { status:422 });
  const { data, error } = await supabaseAdmin().from("products").insert({ ...productFields(parsed.data), show_price:false }).select().single();
  if (error) return NextResponse.json({ error:error.message }, { status:400 });
  await syncTaxonomy(data.id,parsed.data);
  await writeAudit(admin.user.id, "product.created", "product", data.id, undefined, data); refreshPublicPages();
  return NextResponse.json(data, { status:201 });
}

export async function PATCH(request: NextRequest) {
  const admin = await adminFromRequest(request); if (!admin) return NextResponse.json({ error:"Forbidden" }, { status:403 });
  const body = await request.json(), id = String(body.id || ""); const parsed = productSchema.partial().safeParse(body);
  if (!id || !parsed.success) return NextResponse.json({ error:"Invalid product" }, { status:422 });
  const { data: before } = await supabaseAdmin().from("products").select("*").eq("id", id).maybeSingle();
  const { data, error } = await supabaseAdmin().from("products").update(productFields(parsed.data)).eq("id", id).select().single();
  if (error) return NextResponse.json({ error:error.message }, { status:400 });
  await syncTaxonomy(id,parsed.data);
  await writeAudit(admin.user.id, "product.updated", "product", id, before, data); refreshPublicPages();
  return NextResponse.json(data);
}

export async function DELETE(request: NextRequest) {
  const admin = await adminFromRequest(request); if (!admin) return NextResponse.json({ error:"Forbidden" }, { status:403 });
  const id = request.nextUrl.searchParams.get("id"); if (!id) return NextResponse.json({ error:"Product id required" }, { status:422 });
  const { data, error } = await supabaseAdmin().from("products").update({ is_archived:true, is_published:false, archived_at:new Date().toISOString() }).eq("id", id).select().single();
  if (error) return NextResponse.json({ error:error.message }, { status:400 });
  await writeAudit(admin.user.id, "product.archived", "product", id, undefined, data); refreshPublicPages();
  return NextResponse.json(data);
}
