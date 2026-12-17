import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, degrees, PDFFont, PDFPage } from "pdf-lib";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { listProducts } from "@/lib/catalogue";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

type PdfProduct = {
  id: string;
  product_code: string;
  product_name: string;
  description?: string | null;
  corporate_price: number;
  show_price?: boolean;
  mrp?: number | null;
  moq?: number;
  ready_stock?: boolean;
  colours?: string[];
  material?: string | null;
  branding_options?: string[];
  branding_area?: string | null;
  dimensions?: string | null;
  customer_remarks?: string | null;
  category?: { name: string; slug: string } | null;
  product_images?: { url: string; alt_text?: string | null; sort_order: number }[];
};

function sourcePrices(remarks: string | null | undefined) {
  if (!remarks) return {} as { without_branding?: number | string; with_branding?: number | string; price?: number | string };
  try {
    const parsed = JSON.parse(remarks);
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch {
    return {};
  }
}

function money(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? `Rs. ${number.toLocaleString("en-IN")}` : String(value);
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) line = candidate;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function fetchImage(url: string): Promise<Uint8Array | null> {
  try {
    let absolute = url;
    if (url.startsWith("/")) absolute = `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}${url}`;
    const response = await fetch(absolute);
    if (!response.ok) return null;
    const original = new Uint8Array(await response.arrayBuffer());
    const pngOrJpg = await sharp(original).jpeg({ quality: 88 }).toBuffer();
    return new Uint8Array(pngOrJpg);
  } catch {
    return null;
  }
}

function drawFooter(page: PDFPage, font: PDFFont, pageNumber: number, navy: ReturnType<typeof rgb>, width: number) {
  page.drawLine({ start: { x: 42, y: 34 }, end: { x: width - 42, y: 34 }, thickness: 0.7, color: rgb(.82, .84, .88) });
  page.drawText("INDIA FORMS CENTRE PRIVATE LIMITED", { x: 42, y: 18, size: 7.5, font, color: navy });
  page.drawText(String(pageNumber).padStart(2, "0"), { x: width - 58, y: 18, size: 8, font, color: navy });
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const query = JSON.parse(String(form.get("query") || "{}"));
    let codes: string[] = [];
    try { codes = JSON.parse(String(form.get("codes") || "[]")); } catch {}
    const layout = String(form.get("layout") || "automatic");
    const orientation = String(form.get("orientation") || "portrait");
    const watermark = form.get("watermark") === "true";
    const limit = Number(process.env.MAX_PDF_PRODUCTS || 100);

    let listed = await listProducts({ ...query, limit });
    let products = listed.products as PdfProduct[];
    if (codes.length) products = products.filter(product => codes.includes(product.product_code));
    products = products.slice(0, limit);
    if (!products.length) return NextResponse.json({ error: "No products matched this export." }, { status: 422 });

    const ids = products.map(product => product.id);
    const { data: images } = await supabaseAdmin().from("product_images").select("product_id,url,alt_text,sort_order").in("product_id", ids).order("sort_order");
    products = products.map(product => ({ ...product, product_images: (images || []).filter((image: any) => image.product_id === product.id).map(({ url, alt_text, sort_order }: any) => ({ url, alt_text, sort_order })) }));

    const pdf = await PDFDocument.create();
    pdf.setTitle("India Forms Centre Corporate Catalogue");
    pdf.setAuthor("India Forms Centre Private Limited");
    pdf.setSubject("Premium corporate gifting catalogue");
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const navy = rgb(.055, .105, .20);
    const blue = rgb(.18, .38, .68);
    const muted = rgb(.40, .44, .50);
    const paper = rgb(.985, .982, .965);
    const portrait = orientation !== "landscape";
    const size: [number, number] = portrait ? [595.28, 841.89] : [841.89, 595.28];
    const [width, height] = size;
    const ref = `IFC-${Date.now().toString(36).toUpperCase()}`;

    let logoBytes: Uint8Array | null = null;
    try { logoBytes = await readFile(path.join(process.cwd(), "public", "ifc-pvt-ltd-logo.jpg")); } catch {}
    const logo = logoBytes ? await pdf.embedJpg(logoBytes) : null;

    // Cover
    const cover = pdf.addPage(size);
    cover.drawRectangle({ x: 0, y: 0, width, height, color: navy });
    if (logo) cover.drawImage(logo, { x: portrait ? 48 : 55, y: height - 105, width: 58, height: 58 });
    cover.drawText("INDIA FORMS CENTRE", { x: portrait ? 118 : 125, y: height - 72, size: 14, font: bold, color: rgb(1, 1, 1) });
    cover.drawText("PRIVATE LIMITED", { x: portrait ? 118 : 125, y: height - 88, size: 7.5, font: regular, color: rgb(.75, .82, .91) });
    cover.drawText("Corporate", { x: portrait ? 48 : 55, y: height * .56, size: portrait ? 54 : 48, font: bold, color: rgb(1, 1, 1) });
    cover.drawText("Gifting Catalogue", { x: portrait ? 48 : 55, y: height * .56 - (portrait ? 62 : 54), size: portrait ? 38 : 34, font: bold, color: rgb(.62, .76, .86) });
    cover.drawText("Thoughtful gifting. Lasting impressions.", { x: portrait ? 48 : 55, y: height * .56 - (portrait ? 100 : 88), size: 13, font: regular, color: rgb(.88, .91, .95) });
    cover.drawText("EST. 1984", { x: portrait ? 48 : 55, y: 62, size: 10, font: bold, color: rgb(.69, .78, .54) });
    cover.drawText(new Date().getFullYear().toString(), { x: portrait ? 48 : 55, y: 43, size: 9, font: regular, color: rgb(.75, .82, .91) });

    const compact = layout === "compact";
    const detailed = layout === "detailed";
    const cols = detailed ? (portrait ? 1 : 2) : compact ? (portrait ? 3 : 4) : (portrait ? 2 : 3);
    const margin = 42;
    const gap = compact ? 10 : 14;
    const usableWidth = width - margin * 2;
    const cardWidth = (usableWidth - gap * (cols - 1)) / cols;
    const cardHeight = detailed ? (portrait ? 310 : 260) : compact ? 205 : (portrait ? 268 : 220);

    let pageNumber = 1;
    let page = pdf.addPage(size);
    let y = height - 92;
    let currentCategory = "";
    let colIndex = 0;

    function startProductPage(category?: string) {
      if (pageNumber > 1) page = pdf.addPage(size);
      page.drawRectangle({ x: 0, y: 0, width, height, color: paper });
      if (logo) page.drawImage(logo, { x: width - 78, y: height - 66, width: 32, height: 32 });
      page.drawText("INDIA FORMS CENTRE", { x: 42, y: height - 48, size: 10, font: bold, color: navy });
      if (category) {
        page.drawText(category.toUpperCase(), { x: 42, y: height - 72, size: 8, font: bold, color: blue });
      }
      y = height - 108;
      colIndex = 0;
      pageNumber += 1;
    }

    startProductPage();

    for (let i = 0; i < products.length; i++) {
      const product = products[i];
      const category = product.category?.name || "Catalogue";
      if (category !== currentCategory) {
        if (i > 0) {
          startProductPage(category);
        } else {
          page.drawText(category.toUpperCase(), { x: 42, y: height - 72, size: 8, font: bold, color: blue });
        }
        currentCategory = category;
      }

      if (colIndex >= cols || y - cardHeight < 48) {
        startProductPage(category);
      }

      const x = margin + colIndex * (cardWidth + gap);
      const cardY = y - cardHeight;
      page.drawRectangle({ x, y: cardY, width: cardWidth, height: cardHeight, color: rgb(1, 1, 1), borderColor: rgb(.86, .88, .91), borderWidth: .7 });
      page.drawRectangle({ x: x + cardWidth - 8, y: cardY + cardHeight - 8, width: 8, height: 8, color: rgb(.10, .62, .60) });

      const imageHeight = detailed ? Math.min(cardHeight * .52, 170) : compact ? 92 : 128;
      const imageY = cardY + cardHeight - imageHeight - 12;
      const imageUrl = product.product_images?.[0]?.url;
      if (imageUrl) {
        const bytes = await fetchImage(imageUrl);
        if (bytes) {
          try {
            const embedded = await pdf.embedJpg(bytes);
            const scale = Math.min((cardWidth - 20) / embedded.width, (imageHeight - 8) / embedded.height);
            page.drawImage(embedded, { x: x + (cardWidth - embedded.width * scale) / 2, y: imageY + 4 + ((imageHeight - 8 - embedded.height * scale) / 2), width: embedded.width * scale, height: embedded.height * scale });
          } catch {}
        }
      }

      const textY = imageY - 12;
      page.drawText(product.product_code.slice(0, 24), { x: x + 10, y: textY, size: compact ? 6.5 : 7.5, font: bold, color: blue });
      const nameSize = detailed ? 12 : compact ? 8.5 : 10;
      const nameLines = wrapText(product.product_name, bold, nameSize, cardWidth - 20).slice(0, detailed ? 2 : 2);
      nameLines.forEach((line, index) => page.drawText(line, { x: x + 10, y: textY - 14 - index * (nameSize + 3), size: nameSize, font: bold, color: navy }));

      const prices = product.show_price ? sourcePrices(product.customer_remarks) : {};
      let priceY = textY - 14 - nameLines.length * (nameSize + 3) - 8;
      if (prices.without_branding !== undefined) {
        page.drawText(`Without branding  ${money(prices.without_branding)}`, { x: x + 10, y: priceY, size: compact ? 6.2 : 7.2, font: regular, color: muted });
        priceY -= compact ? 9 : 11;
      }
      if (prices.with_branding !== undefined) {
        page.drawText(`With branding  ${money(prices.with_branding)}`, { x: x + 10, y: priceY, size: compact ? 6.2 : 7.2, font: regular, color: muted });
        priceY -= compact ? 9 : 11;
      }
      if (prices.price !== undefined) {
        page.drawText(money(prices.price) || "", { x: x + 10, y: priceY, size: compact ? 7 : 9, font: bold, color: navy });
      } else if (product.show_price && !prices.without_branding && !prices.with_branding) {
        page.drawText(`Catalogue price  ${money(product.corporate_price)}`, { x: x + 10, y: priceY, size: compact ? 6.5 : 8, font: bold, color: navy });
      }

      if (detailed) {
        const desc = wrapText(product.description || "", regular, 7.5, cardWidth - 20).slice(0, 4);
        desc.forEach((line, index) => page.drawText(line, { x: x + 10, y: priceY - 16 - index * 10, size: 7.5, font: regular, color: muted }));
        const specs = [product.material ? `Material: ${product.material}` : "", product.dimensions ? `Size: ${product.dimensions}` : "", product.colours?.length ? `Colours: ${product.colours.slice(0, 3).join(", ")}` : "", product.branding_options?.length ? `Branding: ${product.branding_options.slice(0, 2).join(", ")}` : ""].filter(Boolean);
        specs.slice(0, 3).forEach((spec, index) => page.drawText(wrapText(spec, regular, 7, cardWidth - 20)[0] || "", { x: x + 10, y: cardY + 28 - index * 10, size: 7, font: regular, color: muted }));
      }

      colIndex += 1;
      if (colIndex >= cols) {
        colIndex = 0;
        y -= cardHeight + gap;
      }

      if (watermark) {
        page.drawText("INDIA FORMS CENTRE", { x: width * .28, y: height * .46, size: 30, font: bold, color: rgb(.74, .76, .79), opacity: .16, rotate: degrees(-28) });
      }
    }

    // Add footers to all product pages
    for (let index = 1; index < pdf.getPageCount(); index++) {
      const productPage = pdf.getPage(index);
      if (index === 0) continue;
      drawFooter(productPage, regular, index, navy, productPage.getWidth());
    }

    // Contact page
    const contact = pdf.addPage(size);
    contact.drawRectangle({ x: 0, y: 0, width, height, color: paper });
    if (logo) contact.drawImage(logo, { x: portrait ? 48 : 55, y: height - 120, width: 70, height: 70 });
    contact.drawText("LET'S CREATE SOMETHING", { x: portrait ? 48 : 55, y: height * .58, size: 10, font: bold, color: blue });
    contact.drawText("memorable.", { x: portrait ? 48 : 55, y: height * .58 - 58, size: portrait ? 46 : 42, font: bold, color: navy });
    contact.drawText("India Forms Centre Private Limited", { x: portrait ? 48 : 55, y: 220, size: 12, font: bold, color: navy });
    contact.drawText("606, Lake Gardens, Near Lake Gardens Post Office", { x: portrait ? 48 : 55, y: 198, size: 9, font: regular, color: muted });
    contact.drawText("Kolkata – 700045, West Bengal, India", { x: portrait ? 48 : 55, y: 182, size: 9, font: regular, color: muted });
    contact.drawText("+91 9831202628", { x: portrait ? 48 : 55, y: 158, size: 12, font: bold, color: navy });
    contact.drawText("g.co/kgs/moyJGvA", { x: portrait ? 48 : 55, y: 140, size: 9, font: regular, color: blue });
    drawFooter(contact, regular, pdf.getPageCount(), navy, width);

    const bytes = await pdf.save({ useObjectStreams: true });
    await supabaseAdmin().from("export_logs").insert({ reference: ref, product_count: products.length, filters: query || {} });
    return new NextResponse(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${ref}.pdf"` } });
  } catch {
    return NextResponse.json({ error: "Unable to create catalogue PDF." }, { status: 400 });
  }
}
