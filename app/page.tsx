import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { ProductCard } from "@/components/ProductCard";
import { Collections } from "@/components/Collections";
import { listCategories, listPrimaryCategories, listProducts } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export default async function Home() {
  let products: any[] = [];
  let categories: any[] = [], primaries: any[] = [];
  try {
    [products, categories, primaries] = await Promise.all([
      listProducts({ limit:3, sort:"newest" }).then(result => result.products),
      listCategories(), listPrimaryCategories(),
    ]);
  } catch (error) { console.error("Unable to load the homepage catalogue.", error); }
  return <><Nav /><main>
    <section id="home" className="hero">
      <div className="shell hero-grid">
        <div className="hero-copy">
          <div className="eyebrow">Established 1984 · Kolkata</div>
          <h1>Thoughtful gifting. <em>Lasting impressions.</em></h1>
          <p>Discover premium corporate gifts, customised merchandise and curated gifting solutions designed to make every brand interaction memorable.</p>
          <div className="hero-actions"><Link href="/catalogue" className="btn">Explore catalogue <span aria-hidden="true">↗</span></Link><Link href="/contact" className="btn alt">Plan a gifting project</Link></div>
        </div>
        <div className="hero-visual" aria-hidden="true"><div className="hero-orb" /><div className="hero-card" /><div className="hero-product" /></div>
      </div>
    </section>

    <section id="collections" className="section shell">
      <Collections primaries={primaries} categories={categories} />
    </section>

    <section id="services" className="section feature-band">
      <div className="shell">
        <div className="section-heading"><div className="eyebrow">Our expertise</div><h2>One partner. A complete gifting experience.</h2></div>
        <div className="expertise-grid" style={{ marginTop:30 }}>
          {[["01","Corporate gifting","Curated solutions for employees, clients and business milestones."],["02","Custom branding","Print, engraving and presentation tailored to your brand."],["03","Premium sourcing","Reliable product selection, specifications and procurement support."]].map(([number,title,text]) => <article className="expertise-card" key={number}><span className="expertise-number">{number} / IFC</span><h3>{title}</h3><p>{text}</p></article>)}
        </div>
      </div>
    </section>

    <section id="shop" className="section shell">
      <div className="collection-heading"><div><div className="eyebrow">Latest additions</div><h2>Fresh from the catalogue.</h2></div><Link className="btn alt" href="/catalogue?new=true">See new arrivals</Link></div>
      {products.length ? <div className="grid">{products.map(product => <ProductCard product={product} key={product.id} />)}</div> : <div className="empty">The live catalogue is ready for products.</div>}
    </section>

    <section id="company" className="section feature-band">
      <div className="shell company-grid">
        <div><div className="eyebrow">Since 1984</div><h2 style={{ margin:"8px 0 18px", fontSize:"clamp(2.4rem,5vw,4.2rem)", lineHeight:1 }}>Built for considered business gifting.</h2></div>
        <div><p className="lead">India Forms Centre Private Limited brings together corporate gifting, awards, institutional stationery and personalised branding for organisations looking for a dependable catalogue partner.</p><Link className="btn" href="/contact">Start an enquiry <span aria-hidden="true">↗</span></Link></div>
      </div>
    </section>
  </main><Footer /></>;
}
