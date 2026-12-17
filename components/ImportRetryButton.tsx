"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";

export function ImportRetryButton({ id, status, error }: { id: string; status: string | null; error: string | null }) {
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const eligible = status === "failed";
  async function retry() {
    if (!eligible || !confirm(`Retry failed import ${id}? Existing candidates will be preserved and only new source records will be staged.`)) return;
    setBusy(true); try { const { data: { session } } = await supabaseBrowser().auth.getSession(); const response = await fetch(`/api/admin/catalogue-imports/${id}/retry`, { method: "POST", headers: { authorization: `Bearer ${session?.access_token || ""}` } }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setMessage(`Recovery complete: ${data.addedCandidates} new candidates staged. Refresh the report to view the updated state.`); } catch (reason) { setMessage(reason instanceof Error ? reason.message : "Recovery failed."); } finally { setBusy(false); }
  }
  return <div>{eligible ? <><button className="btn alt" disabled={busy} onClick={retry}>{busy ? "Retrying…" : "Retry safely"}</button>{error && <small>Previous error: {error}</small>}</> : <small>Retry available only for failed imports.</small>}{message && <p className="admin-notice" aria-live="polite">{message}</p>}</div>;
}
