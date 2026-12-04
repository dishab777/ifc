"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const links = [
  { href: "/", label: "Home" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/contact", label: "Contact" },
];

export function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return <nav className="nav" aria-label="Primary navigation">
    <div className="shell navin">
      <Link className="logo-link" href="/" aria-label="India Forms Centre home" onClick={() => setOpen(false)}>
        <img src="/ifc-pvt-ltd-logo.jpg" alt="India Forms Centre Pvt. Ltd." />
      </Link>
      <button className="menu-toggle" type="button" aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <div id="site-navigation" className={`links ${open ? "open" : ""}`}>
        {links.map((link) => <Link key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setOpen(false)}>{link.label}</Link>)}
      </div>
      <Link href="/catalogue" className="btn nav-cta">Explore catalogue</Link>
    </div>
  </nav>;
}
