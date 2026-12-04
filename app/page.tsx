import Link from "next/link";
import { Nav } from "@/components/Nav";
import { ProductCard } from "@/components/ProductCard";
import { listCategories, listProducts } from "@/lib/catalogue";

const collectionDescriptions: Record<string, string> = {
  "metal-keychain": "Practical metal accessories for everyday brand recall.",
  "metal-pen": "Executive writing instruments for meetings and gifting.",
  notebooks: "Notebook and organiser options ready for personalisation.",
  organisers: "Organised workday essentials for teams and clients.",
  "corporate-gift-sets": "Curated combinations for milestone moments.",
};

export default async function Home() {
  let products: any[] = [];
  let categories: { name: string; slug: string }[] = [];
  try { [products, categories] = await Promise.all([listProducts({ limit:3, sort:"newest" }).then(result => result.products), listCategories()]); } catch {}
  return <><Nav /><main>
    <section className="hero"><div className="shell hero-grid"><div><div className="eyebrow">Established 1984 · Corporate gifting</div><h1>Gifts that carry your brand with care.</h1><p>Browse a considered catalogue of practical, premium gifting options. Product details, branding choices and ready-stock availability in one place.</p><div style={{ display:"flex", flexWrap:"wrap", gap:12, marginTop:26 }}><Link href="/catalogue" className="btn alt">Explore catalogue</Link><Link href="/contact" className="btn">Make an enquiry</Link></div></div><div className="hero-stack" aria-hidden="true"><span>✦</span><span>✎</span><span>◒</span></div></div></section>
    <section className="section shell"><div className="eyebrow">Explore collections</div><h2>Find a fitting corporate gift.</h2><p style={{ maxWidth:620, color:"var(--muted)", marginBottom:26 }}>Explore the product groups already available in the IFC catalogue, then refine by availability, budget and product code.</p>{categories.length ? <div className="grid">{categories.slice(0, 6).map((category, index) => <Link className="card" href={`/catalogue?category=${encodeURIComponent(category.slug)}`} key={category.slug}><div className="image">{["Corporate selection", "Brand-ready essentials", "Curated collection", "Business gifting", "Everyday utility", "Signature pieces"][index]}</div><div className="cardbody"><div className="meta">Collection</div><h3>{category.name}</h3><p>{collectionDescriptions[category.slug] || "Explore verified products and current catalogue details."}</p><span className="meta" style={{ color:"var(--primary)" }}>View collection →</span></div></Link>)}</div> : <div className="empty">Collections will appear once the live catalogue connection is available.</div>}</section>
    <section className="section" style={{ background:"#fff" }}><div className="shell"><div className="eyebrow">Why IFC</div><h2>Customisation for the moments that matter.</h2><div className="grid">{["Corporate gifting solutions", "Awards and trophies", "Custom branding & personalisation"].map(item => <div className="card" key={item}><div className="cardbody"><h3>{item}</h3><p>Thoughtful sourcing, branded presentation and catalogue-led selection for corporate requirements.</p></div></div>)}</div></div></section>
    <section className="section shell"><div className="eyebrow">Latest additions</div><h2>New to the catalogue</h2>{products.length ? <div className="grid">{products.map(product => <ProductCard product={product} key={product.id} />)}</div> : <div className="empty">The catalogue is ready for your first product import.</div>}</section>
    <section className="section" style={{ background:"#fff" }}><div className="shell"><div className="eyebrow">Since 1984</div><h2>Built for considered business gifting.</h2><p style={{ maxWidth:650, lineHeight:1.7, fontSize:17 }}>India Forms Centre Private Limited brings together corporate gifting, awards, institutional stationery and personalised branding for organisations looking for a dependable catalogue partner.</p></div></section>
  </main></>;
}
