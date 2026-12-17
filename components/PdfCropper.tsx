"use client";

import { PointerEvent, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";
import { cropIsValid } from "@/lib/crop-validation";

type Candidate = { id: string; product_code: string | null; product_name: string | null };
type Selection = { x: number; y: number; width: number; height: number };

export function PdfCropper({ importId, candidates, pageCount }: { importId: string; candidates: Candidate[]; pageCount: number | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<any>(null);
  const [page, setPage] = useState(1), [zoom, setZoom] = useState(1.25), [rotation, setRotation] = useState(0);
  const [selection, setSelection] = useState<Selection | null>(null), [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [candidateId, setCandidateId] = useState(""), [message, setMessage] = useState("Loading private PDF…"), [busy, setBusy] = useState(false);

  async function authHeaders() { const { data: { session } } = await supabaseBrowser().auth.getSession(); return { authorization: `Bearer ${session?.access_token || ""}` }; }
  async function load() {
    setBusy(true); setMessage("Loading private PDF…");
    try {
      const response = await fetch(`/api/admin/catalogue-imports/${importId}/pdf`, { headers: await authHeaders() });
      const source = await response.json(); if (!response.ok) throw new Error(source.error);
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      pdfRef.current = await pdfjs.getDocument(source.url).promise;
      await render();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load PDF."); }
    finally { setBusy(false); }
  }
  async function render() {
    if (!pdfRef.current || !canvasRef.current) return;
    setBusy(true); setSelection(null);
    try {
      const pdfPage = await pdfRef.current.getPage(page);
      const viewport = pdfPage.getViewport({ scale: zoom, rotation });
      const canvas = canvasRef.current, context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");
      canvas.width = Math.floor(viewport.width); canvas.height = Math.floor(viewport.height);
      await pdfPage.render({ canvas, canvasContext: context, viewport }).promise;
      setMessage(`Page ${page} rendered. Drag to select one product image.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not render this page."); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []); // Signed URL and PDF document are deliberately loaded only after admin authentication.
  useEffect(() => { render(); }, [page, zoom, rotation]);

  function point(event: PointerEvent<HTMLDivElement>) {
    const canvas = canvasRef.current!, box = canvas.getBoundingClientRect();
    return { x: (event.clientX - box.left) * canvas.width / box.width, y: (event.clientY - box.top) * canvas.height / box.height };
  }
  function begin(event: PointerEvent<HTMLDivElement>) { if (!canvasRef.current || busy) return; const at = point(event); setStart(at); setSelection({ x: at.x, y: at.y, width: 0, height: 0 }); event.currentTarget.setPointerCapture(event.pointerId); }
  function move(event: PointerEvent<HTMLDivElement>) { if (!start || !canvasRef.current) return; const at = point(event); setSelection({ x: Math.min(start.x, at.x), y: Math.min(start.y, at.y), width: Math.abs(at.x - start.x), height: Math.abs(at.y - start.y) }); }
  function end() { setStart(null); }

  async function saveCrop() {
    const canvas = canvasRef.current;
    if (!canvas || !selection || !candidateId) return setMessage("Select a candidate and a product-sized crop first.");
    const { x, y, width, height } = selection;
    if (!cropIsValid(width, height, canvas.width, canvas.height)) return setMessage("Choose a product-sized crop at least 48 × 48 pixels; full-page crops are not allowed.");
    const output = document.createElement("canvas"); output.width = Math.round(width); output.height = Math.round(height);
    output.getContext("2d")?.drawImage(canvas, x, y, width, height, 0, 0, output.width, output.height);
    setBusy(true); setMessage("Preparing and saving private candidate image…");
    try {
      const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, "image/png"));
      if (!blob || blob.size > 8 * 1024 * 1024) throw new Error("The crop is invalid or exceeds the 8 MB limit.");
      const form = new FormData(); form.set("image", new File([blob], `candidate-crop-${Date.now()}.png`, { type: "image/png" }));
      const response = await fetch(`/api/admin/catalogue-candidates/${candidateId}/image`, { method: "POST", headers: await authHeaders(), body: form });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      setMessage("Private crop saved. It will only become public after protected approval."); setSelection(null);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Crop upload failed."); }
    finally { setBusy(false); }
  }
  const overlay = selection && canvasRef.current ? { left: `${selection.x / canvasRef.current.width * 100}%`, top: `${selection.y / canvasRef.current.height * 100}%`, width: `${selection.width / canvasRef.current.width * 100}%`, height: `${selection.height / canvasRef.current.height * 100}%` } : undefined;
  const maxPages = pageCount || pdfRef.current?.numPages || 1;
  return <section className="pdf-cropper"><div className="admin-heading"><div><div className="eyebrow">Private PDF image preparation</div><h2>Crop candidate image</h2></div><a className="btn alt" href="#candidate-review">Return to candidate review</a></div><div className="candidate-actions"><button className="btn alt" disabled={busy || page <= 1} onClick={() => setPage(page - 1)}>Previous page</button><span>Page {page} of {maxPages}</span><button className="btn alt" disabled={busy || page >= maxPages} onClick={() => setPage(page + 1)}>Next page</button><button className="btn alt" disabled={busy} onClick={() => setZoom(Math.max(.6, zoom - .2))}>Zoom −</button><button className="btn alt" disabled={busy} onClick={() => setZoom(Math.min(3, zoom + .2))}>Zoom +</button><button className="btn alt" disabled={busy} onClick={() => setZoom(1.25)}>Fit</button><button className="btn alt" disabled={busy} onClick={() => setRotation((rotation + 90) % 360)}>Rotate</button></div><label>Associate crop with candidate<select value={candidateId} onChange={(event) => setCandidateId(event.target.value)}><option value="">Select candidate</option>{candidates.map((candidate) => <option value={candidate.id} key={candidate.id}>{candidate.product_code || "No code"} — {candidate.product_name || "Unnamed"}</option>)}</select></label><div className="pdf-canvas" onPointerDown={begin} onPointerMove={move} onPointerUp={end}><canvas ref={canvasRef} />{overlay && <div className="crop-selection" style={overlay} />}</div><div className="candidate-actions"><button className="btn alt" disabled={!selection || busy} onClick={() => setSelection(null)}>Cancel / redo crop</button><button className="btn" disabled={!selection || !candidateId || busy} onClick={saveCrop}>Save private crop</button></div><p className="admin-notice" aria-live="polite">{message}</p></section>;
}
