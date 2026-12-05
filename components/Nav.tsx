"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "/", label: "Home", id: "home" },
  { href: "/catalogue", label: "Shop", id: "shop" },
  { href: "/#collections", label: "Collections", id: "collections" },
  { href: "/#services", label: "Services", id: "services" },
  { href: "/contact", label: "Contact", id: "contact" },
];

function activeForPath(pathname: string) {
  if (pathname.startsWith("/catalogue")) return "shop";
  if (pathname.startsWith("/contact")) return "contact";
  return pathname === "/" ? "home" : "";
}

export function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => activeForPath(pathname));

  useEffect(() => {
    const pathActive = activeForPath(pathname);
    if (pathActive !== "home") {
      setActive(pathActive);
      return;
    }

    const sectionIds = ["home", "collections", "services", "shop", "company"];
    const sections = sectionIds.map(id => document.getElementById(id)).filter((section): section is HTMLElement => section !== null);
    const syncHash = () => {
      const hash = window.location.hash.slice(1);
      if (sectionIds.includes(hash)) setActive(hash);
      else if (!hash) setActive("home");
    };
    syncHash();

    const observer = new IntersectionObserver((entries) => {
      const visibleSections = entries.filter(entry => entry.isIntersecting);
      const currentSection = visibleSections.sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (currentSection) setActive(currentSection.target.id === "company" ? "services" : currentSection.target.id);
    }, { rootMargin: "-25% 0px -55% 0px", threshold: [0, .1, .25, .5] });
    sections.forEach(section => observer.observe(section));
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);

    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [pathname]);

  useEffect(() => {
    const nav = document.querySelector(".nav");
    const updateHeader = () => nav?.classList.toggle("is-scrolled", window.scrollY > 12);
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive:true });
    return () => window.removeEventListener("scroll", updateHeader);
  }, []);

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
        {links.map((link) => <Link key={link.href} href={link.href} aria-current={active === link.id ? "page" : undefined} onClick={() => {
          setActive(link.id);
          setOpen(false);
          if (link.id === "home" && pathname === "/") window.scrollTo({ top: 0, behavior: "smooth" });
        }}>{link.label}</Link>)}
        <ThemeToggle />
      </div>
      <Link href="/catalogue" className="nav-enquiry"><span>Explore</span> catalogue <span aria-hidden="true">↗</span></Link>
    </div>
  </nav>;
}
