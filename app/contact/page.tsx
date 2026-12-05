import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { ContactForm } from "@/components/ContactForm";

export default async function Contact({ searchParams }: { searchParams: Promise<{ interest?: string }> }) {
  const { interest } = await searchParams;
  return (
    <>
      <Nav />
      <main className="shell section">
        <div className="eyebrow">Get in touch</div>
        <h1 style={{ fontSize:"clamp(2.8rem,6vw,5rem)", lineHeight:1 }}>Let’s find the right gifting solution.</h1>
        <div className="contact-layout">
          <section className="contact-info reveal-card">
            <h2>India Forms Centre Private Limited</h2>
            <p>606, Lake Gardens, Near Lake Gardens Post Office, Kolkata – 700045, West Bengal, India.</p>
            <a href="tel:+919831202628">+91 9831202628</a>
            <a href="mailto:indiaforms@gmail.com">indiaforms@gmail.com</a>
            <a className="directions" href="https://g.co/kgs/moyJGvA" target="_blank" rel="noreferrer">Get Directions</a>
          </section>
          <section className="contact-panel reveal-card" style={{ animationDelay:"80ms" }}>
            <ContactForm interest={interest} />
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
