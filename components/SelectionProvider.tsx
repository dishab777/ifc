"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/types";
import { isPdfPayload } from "@/lib/pdf-download";

type Selection = { products: Product[]; toggle: (product: Product) => void };
const Context = createContext<Selection>({ products: [], toggle: () => {} });
export const useSelection = () => useContext(Context);

export function SelectionProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const selectionVersion = useRef(0);
  const [ready, setReady] = useState(false), [view, setView] = useState(false), [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null), [message, setMessage] = useState("");
  useEffect(() => { try { const saved = JSON.parse(sessionStorage.getItem("ifc-selection") || "[]"); if (Array.isArray(saved)) setProducts(saved.filter(p => p && typeof p.id === "string")); } catch {} setReady(true); }, []);
  useEffect(() => { if (ready) try { sessionStorage.setItem("ifc-selection", JSON.stringify(products)); } catch {} }, [products, ready]);
  function toggle(product: Product) { selectionVersion.current++; setProducts(current => current.some(p => p.id === product.id) ? current.filter(p => p.id !== product.id) : [...current, product]); setFile(null); setMessage(""); }
  async function generate() {
    const version = selectionVersion.current; setLoading(true); setMessage(""); setFile(null);
    try {
      const response = await fetch("/api/catalogue/export", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/pdf" }, body: JSON.stringify({ ids: products.map(p => p.id) }) });
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || "Could not generate the PDF."); }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!isPdfPayload(response.headers.get("content-type"), bytes)) throw new Error("The generated file is not a valid PDF.");
      if (version !== selectionVersion.current) { setMessage("Your selection changed. Please generate the PDF again."); setView(true); return; }
      const pdf = new File([bytes], "IFC-selected-products.pdf", { type: "application/pdf" });
      setFile(pdf); setView(true);
      // Some browsers retain the user's activation through generation; others require the Share button below.
      if (navigator.share && navigator.canShare?.({ files: [pdf] })) {
        try { await navigator.share({ files: [pdf], title: "IFC Product Catalogue" }); } catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Your PDF is ready. Use Share PDF or Download PDF below."); }
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not generate the PDF."); setView(true); } finally { setLoading(false); }
  }
  async function share() { if (!file) return; try { await navigator.share({ files: [file], title: "IFC Product Catalogue" }); } catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Sharing was unavailable. Please download the PDF instead."); } }
  function download() { if (!file) return; const url = URL.createObjectURL(file), link = document.createElement("a"); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  return <Context.Provider value={{ products, toggle }}>{children}{products.length > 0 && <aside className="selection-bar" aria-label="Selected products"><strong>{products.length} selected</strong><button onClick={() => setView(true)}>View selected</button><button className="btn small" disabled={loading} onClick={generate}>{loading ? "Preparing PDF…" : "Generate PDF Catalogue"}</button><button onClick={() => { selectionVersion.current++; setProducts([]); setFile(null); setView(false); }}>Clear selection</button></aside>}
    {view && <div className="selection-overlay" onClick={() => setView(false)}><section className="selection-dialog" role="dialog" aria-modal="true" aria-labelledby="selected-title" onClick={e => e.stopPropagation()}><div className="selection-dialog-heading"><h2 id="selected-title">Selected products ({products.length})</h2><button onClick={() => setView(false)} aria-label="Close">✕</button></div><div className="selected-list">{products.map(p => <div className="selected-row" key={p.id}>{p.product_images?.[0] && <img src={p.product_images[0].url} alt="" />}<div><strong>{p.product_name}</strong><div className="meta">{p.product_code}</div></div><button onClick={() => toggle(p)}>Remove</button></div>)}</div>{message && <p role="status">{message}</p>}{file && <div className="selection-buttons">{typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] }) && <button className="btn small" onClick={share}>Share PDF</button>}<button className="btn alt small" onClick={download}>Download PDF</button></div>}{!file && products.length > 0 && <button className="btn small" disabled={loading} onClick={generate}>{loading ? "Preparing PDF…" : "Generate PDF Catalogue"}</button>}</section></div>}
  </Context.Provider>;
}
