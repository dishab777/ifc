import Link from "next/link";
import { Product } from "@/lib/types";

type SourcePrices = { without_branding?: number | string | null; with_branding?: number | string | null; price?: number | string | null };

export function sourcePrices(remarks: string | null): SourcePrices {
  if (!remarks) return {};
  try {
    const parsed = JSON.parse(remarks);
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch { return {}; }
}

function formatted(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? `₹${amount.toLocaleString("en-IN")}` : String(value);
}

export function PriceSummary({ product }: { product: Product }) {
  if ((product as Product & { show_price?: boolean }).show_price !== true) return <small>Price on request</small>;
  const prices = sourcePrices(product.customer_remarks);
  const without = formatted(prices.without_branding);
  const withBranding = formatted(prices.with_branding);
  const single = formatted(prices.price);
  if (without || withBranding || single) return <div className="price-stack">
    {without && <small>Without branding <strong>{without}</strong></small>}
    {withBranding && <small>With branding <strong>{withBranding}</strong></small>}
    {single && <div className="price">{single}</div>}
  </div>;
  return <div className="price">₹{Number(product.corporate_price).toLocaleString("en-IN")}</div>;
}

export function ProductCard({ product, selectable = false }: { product: Product; selectable?: boolean }) {
  const image = [...(product.product_images || [])].sort((a, b) => Number(!!b.is_primary) - Number(!!a.is_primary) || a.sort_order - b.sort_order)[0];
  return <article className="card product-card reveal-card">
    <div className="product-image">
      {image ? <img src={image.url} alt={image.alt_text || product.product_name} loading="lazy" /> : <span className="image-placeholder">Image not available</span>}
      <span className="stock-badge">{product.ready_stock ? "Ready stock" : "Made to order"}</span>
    </div>
    <div className="cardbody">
      {selectable && <label className="select-product"><input aria-label={`Select ${product.product_name}`} type="checkbox" data-code={product.product_code} /> Select for PDF</label>}
      <div className="meta">{product.product_code} · {[product.primaryCategory?.name, product.category?.name].filter(Boolean).join(" · ") || "Catalogue"}</div>
      <Link href={`/catalogue/${encodeURIComponent(product.product_code)}`}><h3>{product.product_name}</h3></Link>
      {product.description && <p className="product-description">{product.description}</p>}
      <div className="product-bottom"><div><PriceSummary product={product} /><small>MOQ {product.moq || "on request"}</small></div></div>
      <div className="card-actions">
        <Link className="btn alt small" href={`/catalogue/${encodeURIComponent(product.product_code)}`}>View details</Link>
        <Link className="btn small" href={`/contact?interest=${encodeURIComponent(`${product.product_name} (${product.product_code})`)}`}>Enquire</Link>
      </div>
    </div>
  </article>;
}
