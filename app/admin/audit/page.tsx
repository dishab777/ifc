import Link from "next/link";
import { AdminSidebar } from "@/components/AdminSidebar";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

const pageSize = 30;

export default async function AuditLog({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const get = (key: string) => typeof params[key] === "string" ? params[key] : "";
  const q = get("q").trim(), entity = get("entity").trim(), from = get("from"), to = get("to");
  const page = Math.max(1, Number(get("page")) || 1);
  const db: any = supabaseAdmin();
  let query = db.from("admin_audit_log").select("id,actor_id,action,entity_type,entity_id,before_state,after_state,created_at", { count: "exact" });
  const escaped = q.replace(/[%_,]/g, "");
  if (escaped) query = query.or(`action.ilike.%${escaped}%,entity_id.ilike.%${escaped}%,actor_id.ilike.%${escaped}%`);
  if (entity) query = query.eq("entity_type", entity);
  if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
  if (to) query = query.lte("created_at", `${to}T23:59:59.999Z`);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
  const { data: entityTypes } = await db.from("admin_audit_log").select("entity_type").limit(1000);
  const types: string[] = [...new Set<string>((entityTypes ?? []).map((item: any) => String(item.entity_type)))].sort();
  const pages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const href = (number: number) => `/admin/audit?${new URLSearchParams({ ...(q ? { q } : {}), ...(entity ? { entity } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), page: String(number) })}`;
  return <main className="admin"><AdminSidebar /><section className="panel"><div className="admin-heading"><div><div className="eyebrow">Protected history</div><h1>Audit log</h1><p className="lead">Administrative actions and their stored before/after payloads. Records are read-only in this workspace.</p></div><Link className="btn alt" href="/admin">Dashboard</Link></div><form className="admin-filter" method="get"><input name="q" defaultValue={q} placeholder="Action, actor or entity ID" /><select name="entity" defaultValue={entity}><option value="">All entities</option>{types.map((type) => <option key={type}>{type}</option>)}</select><label>From<input type="date" name="from" defaultValue={from} /></label><label>To<input type="date" name="to" defaultValue={to} /></label><button className="btn">Apply</button></form>{error ? <p className="admin-notice">Could not load audit records: {error.message}</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>When</th><th>Action</th><th>Entity</th><th>Actor</th><th>Stored change</th></tr></thead><tbody>{(data ?? []).map((entry: any) => <tr key={entry.id}><td>{new Date(entry.created_at).toLocaleString("en-IN")}</td><td><strong>{entry.action}</strong></td><td>{entry.entity_type}<br /><small>{entry.entity_id || "—"}</small></td><td><small>{entry.actor_id || "System"}</small></td><td><details><summary>View payload</summary><pre>{JSON.stringify({ before: entry.before_state, after: entry.after_state }, null, 2)}</pre></details></td></tr>)}{!data?.length && <tr><td colSpan={5}>No audit records match these filters.</td></tr>}</tbody></table></div>}<nav className="candidate-actions" aria-label="Audit log pages"><span>Page {page} of {pages}</span>{page > 1 && <Link className="btn alt" href={href(page - 1)}>Previous</Link>}{page < pages && <Link className="btn alt" href={href(page + 1)}>Next</Link>}</nav></section></main>;
}
