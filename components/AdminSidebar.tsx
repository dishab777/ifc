"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/pricing", label: "Pricing" },
  { href: "/admin/departments", label: "Primary categories" },
  { href: "/admin/categories", label: "Secondary categories" },
  { href: "/admin/taxonomy-reconciliation", label: "Taxonomy reconciliation" },
  { href: "/admin/taxonomy", label: "Brands & attributes" },
  { href: "/admin/import", label: "PDF imports" },
  { href: "/admin/import/reports", label: "Import reports" },
  { href: "/admin/enquiries", label: "Enquiries" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/users", label: "Administrators" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/system-health", label: "System health" },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="aside" aria-label="Admin navigation">
      <div className="aside-logo">
        <img src="/ifc-pvt-ltd-logo.jpg" alt="India Forms Centre" />
        <strong>IFC Admin</strong>
      </div>
      <nav>
        <span className="admin-nav-group">Overview</span>
        {links.slice(0, 1).map((link) => <AdminLink key={link.href} {...link} pathname={pathname} />)}
        <span className="admin-nav-group">Catalogue</span>
        {links.slice(1).map((link) => <AdminLink key={link.href} {...link} pathname={pathname} />)}
        <span className="admin-nav-group">Website</span>
        <Link href="/catalogue" className="admin-nav-public">View catalogue ↗</Link>
      </nav>
    </aside>
  );
}

function AdminLink({ href, label, exact = false, pathname }: { href: string; label: string; exact?: boolean; pathname: string }) {
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return <Link href={href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>{label}</Link>;
}
