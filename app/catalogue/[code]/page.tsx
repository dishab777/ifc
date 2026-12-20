import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PriceSummary, sourcePrices } from "@/components/ProductCard";
import { productByCode } from "@/lib/catalogue";
import { ProductActions } from "@/components/ProductActions";

export default async function Detail({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const product = await productByCode(decodeURIComponent(code));
  if (!product) return notFound();
  const prices = sourcePrices(product.customer_remarks);
  const specifications = [
    ["Primary category", product.primaryCategory?.name], ["Secondary category", product.category?.name], ["Brand", product.brand?.name], ["Colours", product.colours?.filter(Boolean).join(", ")],
    ["Material", product.material], ["Dimensions", product.dimensions], ["Branding", product.branding_options?.filter(Boolean).join(", ")],
    ["MOQ", product.moq ? String(product.moq) : undefined], ["Availability", product.ready_stock ? "Ready stock" : "Made to order"],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  const interest = `${product.product_name} (${product.product_code})`;

  return <><Nav /><main className="shell section">
    <div className="meta"><Link href="/catalogue">Catalogue</Link> / {product.primaryCategory?.name || product.category?.name || "Product"} / {product.category?.name && product.primaryCategory ? `${product.category.name} / ` : ""}{product.product_code}</div>
    <div className="detail-grid">
      <div className="image detail-image reveal-card">{product.product_images?.[0] ? <img src={product.product_images[0].url} alt={product.product_images[0].alt_text || product.product_name} /> : "Image not available"}</div>
      <div className="reveal-card" style={{ animationDelay:"80ms" }}>
        <div className="eyebrow">{product.product_code}</div>
        <h1 className="detail-heading">{product.product_name}</h1>
        <ProductActions product={product} />
        {product.description && <p className="detail-copy">{product.description}</p>}
        <div className="detail-price"><strong>Pricing</strong><PriceSummary product={product} />{!prices.with_branding && !prices.without_branding && !prices.price && <small>Price shown is catalogue price. GST is applicable where stated in the source catalogue.</small>}</div>
        <Link className="btn" href={`/contact?interest=${encodeURIComponent(interest)}`}>Enquire about this product</Link>
        {specifications.length > 0 && <div className="spec-grid">{specifications.map(([label, value]) => <div key={label}><b>{label}</b><span>{value}</span></div>)}</div>}
      </div>
    </div>
  </main><Footer /></>;
}
