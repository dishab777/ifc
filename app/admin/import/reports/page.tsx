import Link from "next/link";
import { AdminSidebar } from "@/components/AdminSidebar";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { ImportRetryButton } from "@/components/ImportRetryButton";

const pageSize = 20;
const statuses = ["uploaded", "processing", "review", "completed", "failed", "cancelled", "review_required"];
const sorts: Record<string, { column: string; ascending: boolean }> = {
  newest: { column: "created_at", ascending: false }, oldest: { column: "created_at", ascending: true }, filename: { column: "original_filename", ascending: true },
};
const count = async (query: any) => { const result = await query; return result.error ? null : result.count ?? 0; };

export default async function ImportReports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const raw = await searchParams;
  const param = (key: string) => typeof raw[key] === "string" ? raw[key] : "";
  const q = param("q").trim(), status = param("status"), from = param("from"), to = param("to");
  const page = Math.max(1, Number(param("page")) || 1), sort = sorts[param("sort")] ? param("sort") : "newest";
  const db: any = supabaseAdmin();
  let query = db.from("catalogue_imports").select("id,title,original_filename,page_count,status,processing_status,processed_pages,failed_pages,completed_at,error_message,created_at", { count: "exact" });
  const escaped = q.replace(/[%_,]/g, "");
  if (escaped) query = query.or(`original_filename.ilike.%${escaped}%,title.ilike.%${escaped}%`);
  if (statuses.includes(status)) query = query.or(`status.eq.${status},processing_status.eq.${status}`);
  if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
  if (to) query = query.lte("created_at", `${to}T23:59:59.999Z`);
  const { data: imports, count: importCount, error } = await query.order(sorts[sort].column, { ascending: sorts[sort].ascending }).range((page - 1) * pageSize, page * pageSize - 1);
  const ids = (imports ?? []).map((item: any) => item.id);
  const { data: candidates } = ids.length ? await db.from("catalogue_product_candidates").select("import_id,workflow_status,approval_outcome").in("import_id", ids) : { data: [] };
  const perImport = new Map<string, any>();
  for (const item of candidates ?? []) {
    const totals = perImport.get(item.import_id) ?? { total: 0, needs_review: 0, needs_correction: 0, ready: 0, approved: 0, rejected: 0, created: 0, updated: 0, duplicate_conflict: 0, failed: 0 };
    totals.total += 1;
    if (item.workflow_status in totals) totals[item.workflow_status] += 1;
    if (item.approval_outcome in totals) totals[item.approval_outcome] += 1;
    perImport.set(item.import_id, totals);
  }
  const [totalImports, completed, processing, failedImports, totalCandidates, review, correction, ready, approved, rejected, created, updated, duplicate, failed] = await Promise.all([
    count(db.from("catalogue_imports").select("id", { count: "exact", head: true })), count(db.from("catalogue_imports").select("id", { count: "exact", head: true }).eq("processing_status", "completed")), count(db.from("catalogue_imports").select("id", { count: "exact", head: true }).eq("processing_status", "processing")), count(db.from("catalogue_imports").select("id", { count: "exact", head: true }).or("processing_status.eq.failed,status.eq.failed")),
    count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true })), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("review_status", "needs_review")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("workflow_status", "needs_correction")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("workflow_status", "ready")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("workflow_status", "approved")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("workflow_status", "rejected")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("approval_outcome", "created")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("approval_outcome", "updated")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("approval_outcome", "duplicate_conflict")), count(db.from("catalogue_product_candidates").select("id", { count: "exact", head: true }).eq("approval_outcome", "failed")),
  ]);
  const metrics = [["Import jobs", totalImports], ["Completed", completed], ["Processing", processing], ["Failed imports", failedImports], ["Candidates", totalCandidates], ["Awaiting review", review], ["Needs correction", correction], ["Ready", ready], ["Approved", approved], ["Rejected", rejected], ["Created", created], ["Updated", updated], ["Duplicate conflicts", duplicate], ["Failed approvals", failed]];
  const totalPages = Math.max(1, Math.ceil((importCount ?? 0) / pageSize));
  const href = (number: number) => `/admin/import/reports?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), sort, page: String(number) })}`;

  return <main className="admin"><AdminSidebar /><section className="panel"><div className="admin-heading"><div><div className="eyebrow">Persisted operations</div><h1>Import reporting</h1><p className="lead">Counts come from stored import and candidate records. Rejections and failed approvals are distinct.</p></div><Link className="btn" href="/admin/import">Open imports</Link></div><div className="stats">{metrics.map(([label, value]) => <div className="stat" key={String(label)}><div className="meta">{label}</div><h2>{value === null ? "Setup required" : value}</h2></div>)}</div><form className="admin-filter" method="get"><input name="q" defaultValue={q} placeholder="Filename or import title" /><select name="status" defaultValue={status}><option value="">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select><label>From<input name="from" type="date" defaultValue={from} /></label><label>To<input name="to" type="date" defaultValue={to} /></label><select name="sort" defaultValue={sort}>{Object.keys(sorts).map((item) => <option key={item}>{item}</option>)}</select><button className="btn">Apply</button></form>{error ? <p className="admin-notice">Could not read reports: {error.message}</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Import</th><th>Processing</th><th>Pages</th><th>Candidates</th><th>Approval outcomes</th><th>Recovery</th><th>Details</th></tr></thead><tbody>{(imports ?? []).map((item: any) => { const total = perImport.get(item.id) ?? {}; return <tr key={item.id}><td><strong>{item.original_filename}</strong><br /><small>{item.title} · {item.id}</small>{item.error_message && <p className="admin-notice">{item.error_message}</p>}</td><td>{item.processing_status || item.status}<br /><small>{item.completed_at ? new Date(item.completed_at).toLocaleString("en-IN") : "Not completed"}</small></td><td>{item.processed_pages ?? 0} processed / {item.failed_pages ?? 0} failed<br /><small>{item.page_count ?? "—"} total</small></td><td>{total.total ?? 0}<br /><small>{total.needs_review ?? 0} review · {total.ready ?? 0} ready · {total.needs_correction ?? 0} correction</small></td><td>{total.approved ?? 0} approved / {total.rejected ?? 0} rejected<br /><small>{total.created ?? 0} created · {total.updated ?? 0} updated · {total.failed ?? 0} failed · {total.duplicate_conflict ?? 0} duplicate</small></td><td><ImportRetryButton id={item.id} status={item.processing_status || item.status} error={item.error_message} /></td><td><Link className="btn alt" href={`/admin/import/${item.id}/review`}>Review candidates</Link></td></tr>; })}{!imports?.length && <tr><td colSpan={7}>No imports match these filters.</td></tr>}</tbody></table></div>}<nav className="candidate-actions" aria-label="Report pages"><span>Page {page} of {totalPages}</span>{page > 1 && <Link className="btn alt" href={href(page - 1)}>Previous</Link>}{page < totalPages && <Link className="btn alt" href={href(page + 1)}>Next</Link>}</nav></section></main>;
}
