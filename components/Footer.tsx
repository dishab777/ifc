"use client";

import Link from "next/link";

export function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer-grid">
        <div>
          <img className="footer-logo" src="/ifc-pvt-ltd-logo.jpg" alt="India Forms Centre" />
          <p>Thoughtful corporate gifts and customised merchandise, prepared with care since 1984.</p>
        </div>
        <div><b>Discover</b><Link href="/catalogue">Product catalogue</Link><Link href="/catalogue?new=true">New arrivals</Link><Link href="/#collections">Collections</Link></div>
        <div><b>Company</b><Link href="/#services">Our expertise</Link><Link href="/contact">Contact us</Link><Link href="https://g.co/kgs/moyJGvA" target="_blank">Kolkata showroom</Link></div>
        <div><b>Talk to IFC</b><a href="tel:+919831202628">+91 9831 202628</a><a href="mailto:indiaforms@gmail.com">indiaforms@gmail.com</a><p>606, Lake Gardens<br />Kolkata 700045</p></div>
      </div>
      <div className="shell footer-bottom"><span>© {new Date().getFullYear()} India Forms Centre Private Limited</span><div className="footer-actions"><Link href="/admin/login" className="footer-admin-login" aria-label="Administrator login"><span aria-hidden="true">⌑</span> Admin Login</Link><button className="back-to-top" type="button" onClick={() => window.scrollTo({ top:0, behavior:"smooth" })} aria-label="Back to top">↑</button></div></div>
    </footer>
  );
}
