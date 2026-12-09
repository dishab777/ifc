import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";
import { productSchema } from "@/lib/validation";

function refreshPublicPages() { revalidatePath("/"); revalidatePath("/catalogue"); }

export async function GET(request: NextRequest) {
  if (!await adminFromRequest(request)) return NextResponse.json({ error:"Forbidden" }, { status:403 });
  const { data, error } = await supabaseAdmin().from("products").select("id,product_code,product_name,corporate_price,mrp,category_id,is_published,show_price,is_archived,ready_stock,updated_at,product_images(url,alt_text,sort_order),categories(name)").order("updated_at", { ascending:false }).limit(200);
  return error ? NextResponse.json({ error:error.message }, { status:400 }) : NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const admin = await adminFromRequest(request); if (!admin) return NextResponse.json({ error:"Forbidden" }, { status:403 });
  const parsed = productSchema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error:parsed.error.flatten() }, { status:422 });
  const { data, error } = await supabaseAdmin().from("products").insert(parsed.data).select().single();
  if (error) return NextResponse.json({ error:error.message }, { status:400 });
  await writeAudit(admin.user.id, "product.created", "product", data.id, undefined, data); refreshPublicPages();
  return NextResponse.json(data, { status:201 });
}

export async function PATCH(request: NextRequest) {
  const admin = await adminFromRequest(request); if (!admin) return NextResponse.json({ error:"Forbidden" }, { status:403 });
  const body = await request.json(), id = String(body.id || ""); const parsed = productSchema.partial().safeParse(body);
  if (!id || !parsed.success) return NextResponse.json({ error:"Invalid product" }, { status:422 });
  const { data: before } = await supabaseAdmin().from("products").select("*").eq("id", id).maybeSingle();
  const { data, error } = await supabaseAdmin().from("products").update(parsed.data).eq("id", id).select().single();
  if (error) return NextResponse.json({ error:error.message }, { status:400 });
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
