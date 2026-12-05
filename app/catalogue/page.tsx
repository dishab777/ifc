import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { ProductCard } from "@/components/ProductCard";
import { CatalogueExport } from "@/components/CatalogueExport";
import { listCategories, listProducts } from "@/lib/catalogue";

export default async function Catalogue({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const query = { q:p.q, category:p.category, brand:p.brand, min:p.min ? Number(p.min) : undefined, max:p.max ? Number(p.max) : undefined, stock:p.stock as "ready" | "out" | undefined, new:p.new === "true", sort:p.sort, page:p.page ? Number(p.page) : 1 };
  let result = { products: [] as any[], total: 0, page: 1, limit: 24 };
  let categories: { name: string; slug: string }[] = [];
  try { [result, categories] = await Promise.all([listProducts(query), listCategories()]); } catch {}
  const activeQuery = Object.entries(p).filter(([, value]) => value !== undefined) as [string, string][];

  return <><Nav /><main className="shell catalogue">
    <aside className="filters"><form>
      <b>Refine catalogue</b>
      <label className="meta" htmlFor="catalogue-search">Search products</label>
      <input id="catalogue-search" className="field" name="q" defaultValue={p.q} placeholder="Name, code or keyword" />
      <label className="meta" htmlFor="category">Category</label>
      <select id="category" className="field" name="category" defaultValue={p.category}><option value="">All categories</option>{categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select>
      <label className="meta" htmlFor="availability">Availability</label>
      <select id="availability" className="field" name="stock" defaultValue={p.stock}><option value="">All availability</option><option value="ready">Ready stock</option><option value="out">Made to order</option></select>
      <label className="meta">Corporate price</label>
      <div style={{ display:"flex", gap:6 }}><input className="field" type="number" name="min" placeholder="Min" defaultValue={p.min} /><input className="field" type="number" name="max" placeholder="Max" defaultValue={p.max} /></div>
      <label><input type="checkbox" name="new" value="true" defaultChecked={p.new === "true"} /> New arrivals</label>
      <button className="btn" style={{ marginTop:16, width:"100%" }}>Apply filters</button>
      {Object.keys(p).length > 0 && <Link href="/catalogue" className="btn alt" style={{ marginTop:8, width:"100%" }}>Clear all</Link>}
    </form></aside>
    <section className="catalogue-main">
      <div className="eyebrow">Product catalogue</div>
      <div className="toolbar"><div><h1>{p.category ? categories.find(category => category.slug === p.category)?.name || "Collection" : "Find the right fit"}</h1><p style={{ margin:"7px 0 0", color:"var(--muted)" }}>Curated for corporate gifting, branding and procurement.</p></div>
        <form className="sort-form"><input type="hidden" name="q" value={p.q || ""} /><input type="hidden" name="category" value={p.category || ""} /><button className="btn alt">Apply</button><select className="field" name="sort" defaultValue={p.sort || "newest"} aria-label="Sort products"><option value="newest">Newest first</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="code">Product code</option><option value="ready">Ready stock first</option></select></form>
      </div>
      {categories.length > 0 && <nav className="category-pills" aria-label="Browse categories"><Link className="category-pill" href="/catalogue">All products</Link>{categories.map(category => <Link className="category-pill" key={category.slug} href={`/catalogue?category=${encodeURIComponent(category.slug)}`}>{category.name}</Link>)}</nav>}
      <p className="meta">{result.total} products · PDF exports include at most {process.env.MAX_PDF_PRODUCTS || 100} products</p>
      <CatalogueExport query={Object.fromEntries(activeQuery)} />
      {result.products.length ? <div className="grid" style={{ marginTop:20 }}>{result.products.map((product:any) => <ProductCard product={product} selectable key={product.id} />)}</div> : <div className="empty">No products match these filters yet. Try broadening your search.</div>}
      {result.total > result.limit && <nav className="category-pills" aria-label="Pagination" style={{ justifyContent:"center" }}>
        {Array.from({ length: Math.ceil(result.total / result.limit) }, (_, index) => index + 1).slice(0, 12).map(number => <Link className="category-pill" key={number} href={`/catalogue?${new URLSearchParams({...Object.fromEntries(activeQuery), page:String(number)}).toString()}`}>{number}</Link>)}
      </nav>}
    </section>
  </main><Footer /></>;
}
