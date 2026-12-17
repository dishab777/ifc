import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { extractTextCandidates } from "@/lib/pdf-extractor";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
const maxBytes = 15 * 1024 * 1024;
const metadata = z.object({
  title: z.string().trim().min(2).max(200), edition: z.string().max(120).optional(),
  department_id: z.string().uuid().optional(), category_id: z.string().uuid().optional(),
  description: z.string().max(5000).optional(), default_moq: z.coerce.number().int().positive().default(1),
  page_range: z.string().max(80).optional(), quality: z.enum(["standard", "high"]).default("standard"),
});

export async function POST(request: NextRequest) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const form = await request.formData();
  const file = form.get("file");
  const parsed = metadata.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  if (!(file instanceof File) || file.type !== "application/pdf" || file.size > maxBytes) {
    return NextResponse.json({ error: "Upload a valid PDF below 15 MB. Larger files require direct/resumable storage upload configuration." }, { status: 422 });
  }

  let bytes: Uint8Array;
  let pageCount: number;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
    pageCount = (await PDFDocument.load(bytes, { ignoreEncryption: true })).getPageCount();
  } catch {
    return NextResponse.json({ error: "The PDF could not be opened." }, { status: 422 });
  }

  const db: any = supabaseAdmin();
  const path = `catalogues/${randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const upload = await db.storage.from("catalogue-originals").upload(path, bytes, { contentType: "application/pdf", upsert: false });
  if (upload.error) return NextResponse.json({ error: upload.error.message }, { status: 400 });

  const { data: job, error: insertError } = await db.from("catalogue_imports").insert({
    ...parsed.data, original_path: path, original_filename: file.name, file_size: file.size, page_count: pageCount,
    status: "processing", processing_status: "processing", processed_pages: 0, failed_pages: 0, created_by: admin.user.id,
  }).select().single();
  if (insertError) {
    await db.storage.from("catalogue-originals").remove([path]);
    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  try {
    const candidates = await extractTextCandidates(bytes);
    if (candidates.length) {
      const { error } = await db.from("catalogue_product_candidates").insert(candidates.map((candidate: any) => ({ ...candidate, import_id: job.id })));
      if (error) throw new Error(`Candidate staging failed: ${error.message}`);
    }
    const completedAt = new Date().toISOString();
    const { data: completed, error } = await db.from("catalogue_imports").update({
      status: "review_required", processing_status: "review", processed_pages: pageCount, failed_pages: 0, completed_at: completedAt,
    }).eq("id", job.id).select().single();
    if (error) throw new Error(error.message);
    try { await writeAudit(admin.user.id, "catalogue.uploaded", "catalogue_import", job.id, undefined, completed); } catch { /* Completion must not be reclassified if audit storage is unavailable. */ }
    return NextResponse.json({ import: completed, message: "PDF stored, page count verified, and text-based candidates staged for human review." }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Text extraction failed";
    const { data: failed } = await db.from("catalogue_imports").update({
      status: "failed", processing_status: "failed", failed_pages: pageCount, completed_at: new Date().toISOString(), error_message: message,
    }).eq("id", job.id).select().single();
    try { await writeAudit(admin.user.id, "catalogue.processing_failed", "catalogue_import", job.id, job, failed ?? { error: message }); } catch { /* Preserve the original extraction error. */ }
    return NextResponse.json({ error: message, import: failed }, { status: 400 });
  }
}
