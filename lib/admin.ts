import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export type AdminRole = "owner" | "editor" | "viewer";

export async function adminFromRequest(request: NextRequest, ownerOnly = false) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data: { user } } = await supabaseAdmin().auth.getUser(token);
  if (!user) return null;
  const { data: profile } = await supabaseAdmin().from("admin_profiles").select("role").eq("id", user.id).maybeSingle();
  const role = profile?.role as AdminRole | undefined;
  if (!role || role === "viewer" || (ownerOnly && role !== "owner")) return null;
  return { user, role };
}

export async function writeAudit(actorId: string, action: string, entityType: string, entityId?: string, beforeState?: unknown, afterState?: unknown) {
  await supabaseAdmin().from("admin_audit_log").insert({ actor_id: actorId, action, entity_type: entityType, entity_id: entityId, before_state: beforeState, after_state: afterState });
}
