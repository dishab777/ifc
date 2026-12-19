import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminFromRequest, writeAudit } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";

const updateRole = z.object({ id: z.string().uuid(), role: z.enum(["owner", "editor", "viewer"]) });

export async function GET(request: NextRequest) {
  const admin = await adminFromRequest(request, true);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db: any = supabaseAdmin();
  const [{ data: profiles, error }, users] = await Promise.all([
    db.from("admin_profiles").select("id,role,created_at").order("created_at", { ascending: true }),
    db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);
  if (error || users.error) return NextResponse.json({ error: error?.message || users.error?.message || "Could not load administrators." }, { status: 400 });
  const userById = new Map(users.data.users.map((user: any) => [user.id, user]));
  return NextResponse.json((profiles ?? []).map((profile: any) => {
    const user: any = userById.get(profile.id);
    return { ...profile, email: user?.email || null, created_at: profile.created_at || user?.created_at || null, last_sign_in_at: user?.last_sign_in_at || null };
  }));
}

export async function PATCH(request: NextRequest) {
  const admin = await adminFromRequest(request, true);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = updateRole.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  if (parsed.data.id === admin.user.id) return NextResponse.json({ error: "Owners cannot change their own role." }, { status: 409 });
  const db: any = supabaseAdmin();
  const { data: before, error: targetError } = await db.from("admin_profiles").select("id,role,created_at").eq("id", parsed.data.id).maybeSingle();
  if (targetError || !before) return NextResponse.json({ error: "Administrator profile not found." }, { status: 404 });
  if (before.role === parsed.data.role) return NextResponse.json(before);
  if (before.role === "owner" && parsed.data.role !== "owner") {
    const { count, error } = await db.from("admin_profiles").select("id", { count: "exact", head: true }).eq("role", "owner");
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if ((count ?? 0) <= 1) return NextResponse.json({ error: "The last owner cannot be reassigned." }, { status: 409 });
  }
  const { data, error } = await db.from("admin_profiles").update({ role: parsed.data.role }).eq("id", before.id).select("id,role,created_at").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await writeAudit(admin.user.id, "admin.role_changed", "admin_profile", before.id, before, data);
  return NextResponse.json(data);
}
