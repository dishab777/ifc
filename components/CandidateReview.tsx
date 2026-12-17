"use client";

import { useState } from "react";
import { CandidateImageManager } from "@/components/CandidateImageManager";
import { CandidateReadiness } from "@/components/CandidateReadiness";
import { CandidateTaxonomyManager } from "@/components/CandidateTaxonomyManager";
import { supabaseBrowser } from "@/lib/supabase";

const fields = ["product_code", "product_name", "description", "moq", "without_branding_price", "with_branding_price", "standard_price", "admin_notes"];

export function CandidateReview({ initial }: { initial: any[] }) {
  const [rows, setRows] = useState(initial);
  const [selected, setSelected] = useState<string[]>([]);
  const [previews, setPreviews] = useState<any[]>([]);
  const [confirmedUpdates, setConfirmedUpdates] = useState<string[]>([]);
  const [note, setNote] = useState("");

  async function api(url: string, method: string, body: any) {
    const { data: { session } } = await supabaseBrowser().auth.getSession();
    const response = await fetch(url, { method, headers: { "content-type": "application/json", authorization: `Bearer ${session?.access_token || ""}` }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  async function bulk(action: "ready" | "reject" | "restore") {
    if (!selected.length || !confirm(`Apply ${action} to ${selected.length} candidates?`)) return;
    try {
      const output = await api("/api/admin/catalogue-candidates/bulk", "POST", { ids: selected, action });
      setNote(output.results.map((item: any) => item.ok ? `${item.id}: ${item.status}` : `${item.id}: ${item.error}`).join(" · "));
      setSelected([]);
    } catch (error) { setNote(error instanceof Error ? error.message : "Bulk action failed"); }
  }

  async function approveCreate() {
    if (!selected.length || !confirm(`Create unpublished drafts for ${selected.length} candidates?`)) return;
    const results: string[] = [];
    for (const id of selected) {
      try { await api("/api/admin/catalogue-candidates", "POST", { id, action: "approve_create" }); results.push(`${id}: created`); }
      catch (error) { results.push(`${id}: ${error instanceof Error ? error.message : "failed"}`); }
    }
    setNote(results.join(" · "));
    setSelected([]);
  }

  async function previewUpdates() {
    if (!selected.length) return;
    try {
      const output = await api("/api/admin/catalogue-candidates/bulk-preview", "POST", { ids: selected });
      setPreviews(output.previews);
      setConfirmedUpdates([]);
      setNote("Review each eligible product update and explicitly confirm it before applying.");
    } catch (error) { setNote(error instanceof Error ? error.message : "Could not prepare update preview"); }
  }

  async function approveUpdates() {
    const chosen = previews.filter((preview) => preview.eligible && confirmedUpdates.includes(preview.candidateId));
    if (!chosen.length || !confirm(`Update ${chosen.length} existing products? Each update will be verified again by the server.`)) return;
    const results: string[] = [];
    for (const preview of chosen) {
      try {
        const output = await api("/api/admin/catalogue-candidates", "POST", { id: preview.candidateId, action: "approve_update", productId: preview.product.id });
        setRows((current) => current.map((row) => row.id === preview.candidateId ? output.candidate : row));
        results.push(`${preview.candidate.product_code}: updated`);
      } catch (error) { results.push(`${preview.candidate.product_code}: ${error instanceof Error ? error.message : "failed"}`); }
    }
    setNote(results.join(" · "));
    setPreviews([]);
    setConfirmedUpdates([]);
    setSelected([]);
  }

  async function save(row: any) {
    try {
      const data = await api("/api/admin/catalogue-candidates", "PATCH", { id: row.id, ...Object.fromEntries(fields.map((field) => [field, row[field] === "" ? null : row[field]])) });
      setRows((current) => current.map((item) => item.id === row.id ? data : item));
      setNote("Candidate saved.");
    } catch (error) { setNote(error instanceof Error ? error.message : "Save failed"); }
  }

  const toggleSelection = (id: string, checked: boolean) => setSelected((current) => checked ? [...current, id] : current.filter((item) => item !== id));

  return <section className="candidate-review">
    <div className="candidate-actions">
      <b>{selected.length} selected</b>
      <button className="btn alt" disabled={!selected.length} onClick={() => bulk("ready")}>Mark ready</button>
      <button className="btn alt" disabled={!selected.length} onClick={() => bulk("reject")}>Reject</button>
      <button className="btn alt" disabled={!selected.length} onClick={() => bulk("restore")}>Restore</button>
      <button className="btn" disabled={!selected.length} onClick={approveCreate}>Approve drafts</button>
      <button className="btn alt" disabled={!selected.length} onClick={previewUpdates}>Preview existing-product updates</button>
      <button className="btn alt" onClick={() => { setSelected([]); setPreviews([]); }}>Clear</button>
    </div>

    {previews.length > 0 && <section className="candidate-update-preview" aria-label="Existing product update review">
      <h2>Confirm existing-product updates</h2>
      <p>Only checked updates can be applied. The server verifies the code-to-product match again before every update.</p>
      {previews.map((preview) => <article key={preview.candidateId} className="candidate-card">
        <header><strong>{preview.candidate?.product_code || preview.candidateId}</strong></header>
        {!preview.eligible ? <p className="admin-notice">Not eligible: {(preview.issues || []).join(" ")}</p> : <>
          <label><input type="checkbox" checked={confirmedUpdates.includes(preview.candidateId)} onChange={(event) => setConfirmedUpdates((current) => event.target.checked ? [...current, preview.candidateId] : current.filter((id) => id !== preview.candidateId))} /> I have reviewed and approve this update</label>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Field</th><th>Existing</th><th>Proposed</th></tr></thead><tbody>{preview.changes.map((change: any) => <tr key={change.field} className={change.changed ? "changed" : ""}><td>{change.field}</td><td>{String(change.before ?? "—")}</td><td>{String(change.after ?? "—")}</td></tr>)}</tbody></table></div>
          <p>Taxonomy: subcategories {preview.taxonomy.subcategoriesChanged ? "will change" : "unchanged"}; attributes {preview.taxonomy.attributesChanged ? "will change" : "unchanged"}.</p>
          <p>Image: {preview.image.candidateImagePrepared ? "a prepared private candidate image will be promoted" : "no candidate image will be promoted"}; existing product images: {preview.image.existingImageCount}.</p>
        </>}
      </article>)}
      <button className="btn" disabled={!confirmedUpdates.length} onClick={approveUpdates}>Apply confirmed updates</button>
    </section>}

    <label><input type="checkbox" checked={rows.length > 0 && selected.length === rows.length} onChange={(event) => setSelected(event.target.checked ? rows.map((row) => row.id) : [])} /> Select current page</label>
    {rows.map((row) => <article className={`candidate-card ${selected.includes(row.id) ? "selected" : ""}`} key={row.id}>
      <header><label><input type="checkbox" checked={selected.includes(row.id)} onChange={(event) => toggleSelection(row.id, event.target.checked)} /> Select</label><span>Page {row.source_page || "—"}</span><strong>{row.review_status}</strong></header>
      <CandidateReadiness id={row.id} />
      <div className="candidate-grid">{fields.map((field) => <label key={field}>{field.replaceAll("_", " ")}<input className="field" value={row[field] ?? ""} onChange={(event) => setRows((current) => current.map((item) => item.id === row.id ? { ...item, [field]: event.target.value } : item))} /></label>)}</div>
      <CandidateTaxonomyManager id={row.id} /><CandidateImageManager id={row.id} />
      <div className="candidate-actions"><button className="btn alt" onClick={() => save(row)}>Save candidate</button></div>
    </article>)}
    {note && <p className="admin-notice" aria-live="polite">{note}</p>}
  </section>;
}
