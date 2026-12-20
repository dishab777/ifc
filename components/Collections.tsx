"use client";
import Link from "next/link";
import { useState } from "react";
type Primary = { id: string; slug: string; name: string };
type Category = { id: string; name: string; slug: string; department_id: string };
const groups = [
  { slug: "corporate-gift", name: "Corporate Gift", icon: "gift", description: "Thoughtful gifts for every business occasion." },
  { slug: "awards-trophies", name: "Awards & Trophies", icon: "award", description: "Celebrate achievements that deserve recognition." },
  { slug: "office-stationery", name: "Office", icon: "office", description: "Considered essentials for the working day." },
];
function Icon({ name }: { name: string }) {
  const kind = /troph|award|medal/i.test(name) ? "award" : /gift|hamper/i.test(name) ? "gift" : /pen|pencil/i.test(name) ? "pen" : /book|diary/i.test(name) ? "book" : "office";
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind === "gift" ? <><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8H8a2.5 2.5 0 1 1 2.3-3.5L12 8Zm0 0h4a2.5 2.5 0 1 0-2.3-3.5L12 8Z"/></> : kind === "award" ? <><path d="M8 3h8v5a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 12v5m-4 3h8m-7-3h6"/></> : kind === "pen" ? <path d="m4 20 4-.8L20 7l-3-3L4.8 16 4 20ZM14 7l3 3"/> : kind === "book" ? <path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Zm0 13a2 2 0 0 1 2-2h12"/> : <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2"/></>}</svg>;
}
export function Collections({ primaries, categories }: { primaries: Primary[]; categories: Category[] }) {
  const [active, setActive] = useState<string | null>(null);
  const group = groups.find(g => g.slug === active), primary = primaries.find(p => p.slug === active);
  const children = primary ? categories.filter(c => c.department_id === primary.id) : [];
  return <><div className="collection-heading"><div><div className="eyebrow">Explore categories</div><h2>Designed for every brand moment.</h2></div><Link className="meta" href="/catalogue" style={{ color: "var(--primary)" }}>View all products →</Link></div>
    {group ? <div className="collection-stage" key={group.slug}><button className="collection-back" onClick={() => setActive(null)}>← Back to collections</button><h3>{group.name}</h3>{children.length ? <div className="secondary-grid">{children.map(c => <Link className="secondary-card" key={c.id} href={`/catalogue?${new URLSearchParams({ primary: group.slug, category: c.slug })}`}><Icon name={c.name}/><span>{c.name}</span><span aria-hidden="true">→</span></Link>)}</div> : <p className="meta">No categories are currently available.</p>}</div> : <div className="primary-grid collection-stage">{groups.map(g => <button className="primary-card" key={g.slug} onClick={() => setActive(g.slug)}><span className="primary-icon"><Icon name={g.icon}/></span><span><strong>{g.name}</strong><small>{g.description}</small></span><span aria-hidden="true">↗</span></button>)}</div>}</>;
}
