import { NextRequest, NextResponse } from "next/server";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { extractTextCandidates } from "@/lib/pdf-extractor";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
const fingerprint = (item: any) => `${item.source_page ?? ""}|${item.product_code ?? ""}|${item.product_name ?? ""}`;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const db: any = supabaseAdmin();
  const { data: before, error: findError } = await db.from("catalogue_imports").select("*").eq("id", id).single();
  if (findError || !before) return NextResponse.json({ error: "Import not found" }, { status: 404 });
  if (before.processing_status !== "failed" && before.status !== "failed") return NextResponse.json({ error: "Only failed imports can be retried." }, { status: 409 });

  const { data: locked, error: lockError } = await db.from("catalogue_imports").update({ processing_status: "processing", status: "processing" })
    .eq("id", id).or("processing_status.eq.failed,status.eq.failed").select().maybeSingle();
  if (lockError || !locked) return NextResponse.json({ error: "This import is already being recovered or is no longer eligible." }, { status: 409 });

  try {
    const original = await db.storage.from("catalogue-originals").download(before.original_path);
    if (original.error) throw new Error("The private original PDF is unavailable.");
    const bytes = new Uint8Array(await original.data.arrayBuffer());
    const [extracted, existing] = await Promise.all([
      extractTextCandidates(bytes), db.from("catalogue_product_candidates").select("source_page,product_code,product_name").eq("import_id", id),
    ]);
    if (existing.error) throw new Error(`Existing candidate check failed: ${existing.error.message}`);
    const known = new Set((existing.data ?? []).map(fingerprint));
    const newCandidates = extracted.filter((item: any) => !known.has(fingerprint(item))).map((item: any) => ({ ...item, import_id: id }));
    if (newCandidates.length) {
      const { error } = await db.from("catalogue_product_candidates").insert(newCandidates);
      if (error) throw new Error(`Candidate staging failed: ${error.message}`);
    }
    const { data: recovered, error } = await db.from("catalogue_imports").update({
      status: "review_required", processing_status: "review", processed_pages: before.page_count ?? 0, failed_pages: 0,
      completed_at: new Date().toISOString(), error_message: null,
    }).eq("id", id).select().single();
    if (error) throw new Error(error.message);
    try { await writeAudit(admin.user.id, "catalogue.retry_succeeded", "catalogue_import", id, { previous_error: before.error_message }, { import: recovered, added_candidates: newCandidates.length }); } catch { /* Successful recovery must remain successful if audit storage is unavailable. */ }
    return NextResponse.json({ import: recovered, addedCandidates: newCandidates.length, preservedCandidates: known.size });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import recovery failed.";
    const { data: failed } = await db.from("catalogue_imports").update({ processing_status: "failed", status: "failed", error_message: message, completed_at: new Date().toISOString() }).eq("id", id).select().single();
    try { await writeAudit(admin.user.id, "catalogue.retry_failed", "catalogue_import", id, { previous_error: before.error_message }, failed ?? { error: message }); } catch { /* Preserve recovery failure even if audit storage is unavailable. */ }
    return NextResponse.json({ error: message, import: failed }, { status: 400 });
  }
}
