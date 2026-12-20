"use client";
import { useState } from "react";
import type { Product } from "@/lib/types";
import { useSelection } from "@/components/SelectionProvider";

export function ProductActions({ product }: { product: Product }) {
  const { products, toggle } = useSelection(), [message, setMessage] = useState("");
  const selected = products.some(p => p.id === product.id);
  async function share() {
    setMessage("");
    const url = `${window.location.origin}/catalogue/${encodeURIComponent(product.product_code)}`;
    const text = [product.product_name, `Code: ${product.product_code}`, product.description, product.material && `Material: ${product.material}`, product.dimensions && `Dimensions: ${product.dimensions}`].filter(Boolean).join("\n");
    const data: ShareData = { title: product.product_name, text, url };
    if (navigator.share) {
      const image = product.product_images?.[0]?.url;
      if (image && navigator.canShare) try { const response = await fetch(image); const blob = await response.blob(); if (response.ok && blob.type.startsWith("image/")) { const file = new File([blob], `product.${blob.type.split("/")[1].replace(/[^a-z0-9]/gi, "") || "jpg"}`, { type: blob.type }); if (navigator.canShare({ ...data, files: [file] })) data.files = [file]; } } catch {}
      try { await navigator.share(data); return; } catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; if (data.files) { try { delete data.files; await navigator.share(data); return; } catch (retry) { if (retry instanceof DOMException && retry.name === "AbortError") return; } } }
    }
    try { await navigator.clipboard.writeText(url); setMessage("Product link copied."); } catch { setMessage(`Copy this link: ${url}`); }
  }
  return <div className="product-actions"><label><input type="checkbox" checked={selected} onChange={() => toggle(product)} /> Select for PDF</label><button type="button" onClick={share}>Share</button>{message && <small role="status">{message}</small>}</div>;
}
