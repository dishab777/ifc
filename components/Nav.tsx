"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "/", label: "Home" },
  { href: "/catalogue", label: "Shop" },
  { href: "/#collections", label: "Collections" },
  { href: "/#expertise", label: "Services" },
  { href: "/contact", label: "Contact" },
];

export function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return <nav className="nav" aria-label="Primary navigation">
    <div className="shell navin">
      <Link className="logo-link" href="/" aria-label="India Forms Centre home" onClick={() => setOpen(false)}>
        <img src="/ifc-pvt-ltd-logo.jpg" alt="India Forms Centre Pvt. Ltd." />
        <span className="logo-wordmark"><strong>India Forms Centre</strong><small>Corporate gifting since 1984</small></span>
      </Link>
      <button className="menu-toggle" type="button" aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}>
        <span /><span /><span />
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>
      <div id="site-navigation" className={`links ${open ? "open" : ""}`}>
        {links.map((link) => <Link key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setOpen(false)}>{link.label}</Link>)}
        <ThemeToggle />
      </div>
      <Link href="/catalogue" className="nav-enquiry"><span>Explore</span> catalogue <span aria-hidden="true">↗</span></Link>
    </div>
  </nav>;
}
