import { NextRequest, NextResponse } from "next/server";
import { adminFromRequest } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await adminFromRequest(request);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const db: any = supabaseAdmin();
  const { data: job, error } = await db.from("catalogue_imports").select("original_path,page_count,original_filename").eq("id", id).single();
  if (error || !job) return NextResponse.json({ error: "Import not found" }, { status: 404 });

  const signed = await db.storage.from("catalogue-originals").createSignedUrl(job.original_path, 60);
  if (signed.error) return NextResponse.json({ error: "Private original PDF is unavailable." }, { status: 404 });
  return NextResponse.json({ url: signed.data.signedUrl, expiresIn: 60, pageCount: job.page_count, filename: job.original_filename });
}
