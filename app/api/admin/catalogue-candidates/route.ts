import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { approvalFailed, approvalSucceeded, duplicateConflict, rejectionState, restoredState } from "@/lib/candidate-approval-state";
import { supabaseAdmin } from "@/lib/supabase";

const editCandidate = z.object({
  id: z.string().uuid(),
  product_code: z.string().trim().max(80).nullable().optional(),
  product_name: z.string().trim().max(200).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  admin_notes: z.string().max(3000).nullable().optional(),
  moq: z.coerce.number().int().positive().nullable().optional(),
  standard_price: z.coerce.number().nonnegative().nullable().optional(),
  without_branding_price: z.coerce.number().nonnegative().nullable().optional(),
  with_branding_price: z.coerce.number().nonnegative().nullable().optional(),
});

const candidateAction = z.object({
  id: z.string().uuid(),
  action: z.enum(["approve_create", "approve_update", "reject", "restore"]),
  productId: z.string().uuid().optional(),
});

const jsonError = (error: unknown, status = 400) =>
  NextResponse.json(
    { error: error instanceof Error ? error.message : "Request could not be completed." },
    { status },
  );

async function promoteCandidateImage(db: any, candidate: any, product: any) {
  if (!candidate.candidate_image_path) return null;

  const source = await db.storage.from("catalogue-originals").download(candidate.candidate_image_path);
  if (source.error) throw new Error("Private candidate image is unavailable.");

  const extension = candidate.candidate_image_path.split(".").pop() || "webp";
  const path = `products/${product.id}/${randomUUID()}.${extension}`;
  const upload = await db.storage.from("catalogue-images").upload(
    path,
    Buffer.from(await source.data.arrayBuffer()),
    { upsert: false, contentType: source.data.type || "image/webp" },
  );
  if (upload.error) throw new Error(`Approved image upload failed: ${upload.error.message}`);

  const { data: publicUrl } = db.storage.from("catalogue-images").getPublicUrl(path);
  const image = await db
    .from("product_images")
    .insert({ product_id: product.id, url: publicUrl.publicUrl, alt_text: product.product_code, sort_order: 0 })
    .select()
    .single();

  if (image.error) {
    await db.storage.from("catalogue-images").remove([path]);
    throw new Error(`Approved image record failed: ${image.error.message}`);
  }
  return image.data;
}

async function syncCandidateTaxonomy(db: any, candidate: any, productId: string) {
  const [subcategories, attributes] = await Promise.all([
    db.from("catalogue_candidate_subcategories").select("subcategory_id").eq("candidate_id", candidate.id),
    db.from("catalogue_candidate_attributes").select("taxonomy_attribute_id").eq("candidate_id", candidate.id),
  ]);
  if (subcategories.error || attributes.error) throw new Error("Candidate taxonomy could not be read.");

  if (subcategories.data.length) {
    const result = await db.from("product_subcategories").upsert(
      subcategories.data.map((item: any) => ({ product_id: productId, subcategory_id: item.subcategory_id })),
    );
    if (result.error) throw new Error(`Product subcategories could not be saved: ${result.error.message}`);
  }
  if (attributes.data.length) {
    const result = await db.from("product_taxonomy_attributes").upsert(
      attributes.data.map((item: any) => ({ product_id: productId, taxonomy_attribute_id: item.taxonomy_attribute_id })),
    );
    if (result.error) throw new Error(`Product attributes could not be saved: ${result.error.message}`);
  }
}

async function recordApprovalFailure(db: any, candidateId: string, message: string) {
  await db
    .from("catalogue_product_candidates")
    .update(approvalFailed(message))
    .eq("id", candidateId);
}

export async function PATCH(request: NextRequest) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = editCandidate.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const db: any = supabaseAdmin();
  const { id, ...changes } = parsed.data;
  const { data: before } = await db.from("catalogue_product_candidates").select("*").eq("id", id).single();
  if (!before) return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  if (before.review_status === "approved") return jsonError(new Error("Approved candidates are immutable."), 409);

  const { data, error } = await db.from("catalogue_product_candidates").update(changes).eq("id", id).select().single();
  if (error) return jsonError(error);
  await writeAudit(admin.user.id, "candidate.updated", "catalogue_candidate", id, before, data);
  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = candidateAction.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const db: any = supabaseAdmin();
  const { data: candidate } = await db.from("catalogue_product_candidates").select("*").eq("id", parsed.data.id).single();
  if (!candidate) return NextResponse.json({ error: "Candidate not found" }, { status: 404 });

  if (parsed.data.action === "reject" || parsed.data.action === "restore") {
    if (candidate.review_status === "approved") return jsonError(new Error("Approved candidates cannot be changed here."), 409);
    const rejected = parsed.data.action === "reject";
    const { data, error } = await db
      .from("catalogue_product_candidates")
      .update(rejected ? rejectionState(admin.user.id, new Date().toISOString()) : restoredState())
      .eq("id", candidate.id)
      .select()
      .single();
    if (error) return jsonError(error);
    await writeAudit(admin.user.id, `candidate.${parsed.data.action}`, "catalogue_candidate", candidate.id, candidate, data);
    return NextResponse.json(data);
  }

  if (candidate.review_status === "approved" || candidate.approved_product_id) {
    return jsonError(new Error("Candidate already approved."), 409);
  }
  if (!candidate.product_code || !candidate.product_name) {
    return jsonError(new Error("Product code and name are required."), 422);
  }

  const { data: existing } = await db.from("products").select("id").eq("product_code", candidate.product_code).maybeSingle();
  if (parsed.data.action === "approve_create" && existing) {
    const message = "Product code already exists";
    await db.from("catalogue_product_candidates").update(duplicateConflict(message)).eq("id", candidate.id);
    return jsonError(new Error("A product already uses this code."), 409);
  }
  if (parsed.data.action === "approve_update" && (!existing || existing.id !== parsed.data.productId)) {
    return jsonError(new Error("Explicit matching product update required."), 409);
  }

  const productValues = {
    product_code: candidate.product_code, product_name: candidate.product_name,
    description: candidate.description || null, corporate_price: candidate.standard_price ?? 0,
    moq: candidate.moq ?? 1, department_id: candidate.department_id || null,
    category_id: candidate.category_id || null, brand_id: candidate.brand_id || null,
  };
  const create = parsed.data.action === "approve_create";
  const productResult = create
    ? await db.from("products").insert({ ...productValues, is_published: false, show_price: false }).select().single()
    : await db.from("products").update(productValues).eq("id", parsed.data.productId).select().single();
  if (productResult.error) {
    await recordApprovalFailure(db, candidate.id, productResult.error.message);
    return jsonError(productResult.error);
  }

  try {
    await syncCandidateTaxonomy(db, candidate, productResult.data.id);
    const image = await promoteCandidateImage(db, candidate, productResult.data);
    const { data, error } = await db.from("catalogue_product_candidates").update(
      approvalSucceeded(create ? "created" : "updated", admin.user.id, new Date().toISOString(), productResult.data.id),
    ).eq("id", candidate.id).select().single();
    if (error) throw new Error(error.message);
    await writeAudit(admin.user.id, "candidate.approved", "catalogue_candidate", candidate.id, candidate, {
      candidate: data, product: productResult.data, image,
    });
    return NextResponse.json({ candidate: data, product: productResult.data, image }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Approval failed; no candidate was approved.";
    if (create) await db.from("products").delete().eq("id", productResult.data.id);
    await recordApprovalFailure(db, candidate.id, message);
    return jsonError(new Error(message));
  }
}
