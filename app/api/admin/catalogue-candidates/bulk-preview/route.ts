import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminFromRequest } from "@/lib/admin";
import { productUpdateChanges, sameIds } from "@/lib/candidate-update-preview";
import { supabaseAdmin } from "@/lib/supabase";

const query = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) });

export async function POST(request: NextRequest) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = query.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const db: any = supabaseAdmin();
  const previews = await Promise.all([...new Set(parsed.data.ids)].map(async (id) => {
    const { data: candidate, error } = await db.from("catalogue_product_candidates").select("*").eq("id", id).single();
    if (error || !candidate) return { candidateId: id, eligible: false, issues: ["Candidate not found."] };
    if (candidate.review_status === "approved" || candidate.approved_product_id) {
      return { candidateId: id, candidate, eligible: false, issues: ["Candidate has already been approved."] };
    }
    if (!candidate.product_code || !candidate.product_name) {
      return { candidateId: id, candidate, eligible: false, issues: ["Product code and name are required."] };
    }

    const { data: matches, error: productError } = await db
      .from("products")
      .select("id,product_code,product_name,description,moq,corporate_price,department_id,category_id,brand_id,is_published,show_price")
      .eq("product_code", candidate.product_code);
    if (productError) return { candidateId: id, candidate, eligible: false, issues: [productError.message] };
    if (!matches?.length) return { candidateId: id, candidate, eligible: false, issues: ["No existing product uses this product code."] };
    if (matches.length !== 1) return { candidateId: id, candidate, eligible: false, issues: ["Multiple existing products use this product code."] };

    const product = matches[0];
    const [candidateSubcategories, candidateAttributes, productSubcategories, productAttributes, productImages] = await Promise.all([
      db.from("catalogue_candidate_subcategories").select("subcategory_id").eq("candidate_id", candidate.id),
      db.from("catalogue_candidate_attributes").select("taxonomy_attribute_id").eq("candidate_id", candidate.id),
      db.from("product_subcategories").select("subcategory_id").eq("product_id", product.id),
      db.from("product_taxonomy_attributes").select("taxonomy_attribute_id").eq("product_id", product.id),
      db.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", product.id),
    ]);
    const relationErrors = [candidateSubcategories, candidateAttributes, productSubcategories, productAttributes, productImages]
      .flatMap((result: any) => result.error ? [result.error.message] : []);
    if (relationErrors.length) return { candidateId: id, candidate, product, eligible: false, issues: relationErrors };

    const candidateSubcategoryIds = candidateSubcategories.data.map((item: any) => item.subcategory_id);
    const productSubcategoryIds = productSubcategories.data.map((item: any) => item.subcategory_id);
    const candidateAttributeIds = candidateAttributes.data.map((item: any) => item.taxonomy_attribute_id);
    const productAttributeIds = productAttributes.data.map((item: any) => item.taxonomy_attribute_id);
    return {
      candidateId: id,
      candidate,
      product,
      eligible: true,
      issues: [],
      changes: productUpdateChanges(candidate, product),
      taxonomy: {
        subcategoriesChanged: !sameIds(candidateSubcategoryIds, productSubcategoryIds),
        attributesChanged: !sameIds(candidateAttributeIds, productAttributeIds),
      },
      image: { candidateImagePrepared: Boolean(candidate.candidate_image_path), existingImageCount: productImages.count ?? 0 },
    };
  }));

  return NextResponse.json({ previews });
}
