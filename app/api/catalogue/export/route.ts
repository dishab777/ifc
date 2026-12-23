import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import sharp from "sharp";
import { listProducts } from "@/lib/catalogue";
import { cleanExportQuery, exportDescriptor, exportLimitMessage, productPageCount, selectedProductIds } from "@/lib/catalogue-export";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

type Product = Awaited<ReturnType<typeof listProducts>>["products"][number];
const pageWidth = 595.28, pageHeight = 841.89, margin = 27, headerHeight = 86, footerHeight = 29;
const cardGap = 16, cardWidth = (pageWidth - margin * 2 - cardGap) / 2, cardHeight = 206;
const navy = rgb(.035, .07, .15), gold = rgb(.83, .62, .08), ink = rgb(.045, .08, .16), muted = rgb(.32, .36, .43), border = rgb(.78, .81, .85), paper = rgb(.975, .977, .98), footer = rgb(.93, .94, .96);

function wrap(text: string, font: PDFFont, size: number, width: number, lines = 2) {
  const output: string[] = []; let line = "";
  for (const word of text.replace(/\s+/g, " ").trim().split(" ")) { const next = line ? `${line} ${word}` : word; if (font.widthOfTextAtSize(next, size) <= width) line = next; else { if (line) output.push(line); line = word; if (output.length === lines) break; } }
  if (line && output.length < lines) output.push(line);
  if (output.length === lines && output.join(" ").length < text.trim().length) output[lines - 1] = `${output[lines - 1].replace(/[. ]+$/, "")}…`;
  return output;
}

function metadata(product: Product) { try { return product.customer_remarks ? JSON.parse(product.customer_remarks) as Record<string, unknown> : {}; } catch { return {}; } }
function sourcePage(product: Product) { const value = metadata(product).source_catalogue_page ?? metadata(product).source_page; return typeof value === "number" || typeof value === "string" ? String(value) : null; }

async function imageBytes(url: string) {
  try { const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 1800); const absolute = url.startsWith("/") ? `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}${url}` : url, response = await fetch(absolute, { signal: controller.signal }); clearTimeout(timer); if (!response.ok) return null; return await sharp(new Uint8Array(await response.arrayBuffer())).jpeg({ quality: 86 }).toBuffer(); } catch { return null; }
}

async function productImageBytes(products: Product[]) {
  const result = new Map<string, Buffer | null>(), queue = [...products];
  async function worker() { for (;;) { const product = queue.shift(); if (!product) return; const primary=[...(product.product_images||[])].sort((a,b)=>Number(!!b.is_primary)-Number(!!a.is_primary)||a.sort_order-b.sort_order)[0]; result.set(product.id,primary?.url ? await imageBytes(primary.url) : null); } }
  // Keep the PDF responsive when a storage object is unavailable; the card has a deliberate fallback.
  await Promise.all(Array.from({length:Math.min(12,products.length)},worker)); return result;
}

function drawHeader(page: PDFPage, regular: PDFFont, bold: PDFFont, title: string, subtitle: string, pageNo: number, total: number, contact: string) {
  page.drawRectangle({ x: 0, y: pageHeight - headerHeight, width: pageWidth, height: headerHeight, color: navy });
  page.drawText("INDIA FORMS CENTRE PVT. LTD. • ESTD 1984", { x: margin, y: pageHeight - 24, size: 9.5, font: bold, color: gold });
  page.drawText(title, { x: margin, y: pageHeight - 48, size: 17, font: bold, color: rgb(1, 1, 1) });
  page.drawText(subtitle, { x: margin, y: pageHeight - 64, size: 8.6, font: regular, color: rgb(.82, .85, .9) });
  const number = `Page ${pageNo} of ${total}`;
  page.drawText(contact, { x: pageWidth - margin - regular.widthOfTextAtSize(contact, 7.6), y: pageHeight - 64, size: 7.6, font: regular, color: rgb(.9, .92, .96) });
  page.drawText(number, { x: pageWidth - margin - bold.widthOfTextAtSize(number, 9), y: pageHeight - 24, size: 9, font: bold, color: gold });
  page.drawRectangle({ x: 0, y: pageHeight - headerHeight - 3, width: pageWidth, height: 3, color: gold });
}
function drawFooter(page: PDFPage, regular: PDFFont, website: string) { page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: footerHeight, color: footer }); page.drawText(`606, Lake Gardens, Near Lake Gardens Post Office, Kolkata - 700045 • ${website}`, { x: margin, y: 11, size: 6.8, font: regular, color: muted }); }

async function drawCard(pdf: PDFDocument, page: PDFPage, product: Product, imageBytes: Buffer | null | undefined, regular: PDFFont, bold: PDFFont, x: number, y: number) {
  page.drawRectangle({ x, y, width: cardWidth, height: cardHeight, color: paper, borderColor: border, borderWidth: .7 });
  const imageBox = { x: x + 7, y: y + 79, width: cardWidth - 14, height: 112 };
  page.drawRectangle({ ...imageBox, color: rgb(1, 1, 1) });
  if (imageBytes) { try { const image = await pdf.embedJpg(imageBytes), scale = Math.min((imageBox.width - 8) / image.width, (imageBox.height - 8) / image.height); page.drawImage(image, { x: imageBox.x + (imageBox.width - image.width * scale) / 2, y: imageBox.y + (imageBox.height - image.height * scale) / 2, width: image.width * scale, height: image.height * scale }); } catch { /* Use the clean image area if an asset cannot be embedded. */ } }
  else page.drawText("IMAGE NOT AVAILABLE", { x: imageBox.x + 47, y: imageBox.y + 53, size: 6.5, font: bold, color: muted });
  wrap(`${product.product_code} - ${product.product_name}`, bold, 9.4, cardWidth - 18).forEach((line, index) => page.drawText(line, { x: x + 9, y: y + 62 - index * 11, size: 9.4, font: bold, color: ink }));
  if (product.description) page.drawText(wrap(product.description, regular, 7.2, cardWidth - 18, 1)[0] || "", { x: x + 9, y: y + 39, size: 7.2, font: regular, color: muted });
  const category = [product.primaryCategory?.name, product.category?.name, product.brand?.name].filter(Boolean).join(" • ") || "Institutional Supplies", pageRef = sourcePage(product);
  page.drawText(wrap(category, regular, 7.4, cardWidth - 18, 1)[0] || "", { x: x + 9, y: y + 28, size: 7.4, font: regular, color: muted });
  const source = metadata(product), amount = source.price ?? source.without_branding ?? product.corporate_price;
  const price = product.show_price === true && amount != null && Number.isFinite(Number(amount)) ? `Rs. ${Number(amount).toLocaleString("en-IN")}` : "Price on request";
  page.drawText(`${price}${product.moq ? ` | MOQ: ${product.moq}` : ""}`, { x: x + 9, y: y + 12, size: 7.5, font: bold, color: gold });
  if (pageRef) { const label = `Page ${pageRef}`; page.drawText(label, { x: x + cardWidth - 9 - regular.widthOfTextAtSize(label, 7.5), y: y + 12, size: 7.5, font: regular, color: ink }); }
}

export async function POST(request: NextRequest) {
  try {
    let rawQuery: unknown = {};
    try {
      if (request.headers.get("content-type")?.toLowerCase().includes("application/json")) rawQuery = await request.json();
      else {
        const form = await request.formData();
        rawQuery = JSON.parse(String(form.get("query") || "{}"));
      }
    } catch { return NextResponse.json({ error: "The selected catalogue filters are invalid." }, { status: 422 }); }
    const input = rawQuery && typeof rawQuery === "object" && !Array.isArray(rawQuery) ? rawQuery as Record<string, unknown> : {};
    const maximum = Math.max(1, Math.min(Number(process.env.MAX_PDF_PRODUCTS) || 100, 100));
    let ids: string[] | undefined;
    if ("ids" in input) {
      try { ids = selectedProductIds(input.ids, maximum); }
      catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Please select valid products." }, { status: 422 }); }
    }
    const query = ids ? {} : cleanExportQuery(rawQuery), { products, hasMore } = await listProducts({ ...query, ids, page: 1, limit: maximum });
    if (ids && products.length !== ids.length) return NextResponse.json({ error: "Some selected products are no longer available. Please update your selection." }, { status: 422 });
    if (!ids && hasMore) return NextResponse.json({ error: exportLimitMessage(maximum) }, { status: 422 });
    if (!products.length) return NextResponse.json({ error: "No public products match these filters." }, { status: 422 });
    const visible = products as Product[], categoryName = query.category ? visible[0]?.category?.name || null : query.primary ? visible[0]?.primaryCategory?.name || null : null, descriptor = ids ? { title: "Selected Products", detail: "", filename: "IFC-selected-products.pdf" } : exportDescriptor(query, categoryName), totalPages = productPageCount(visible.length);
    const subtitle = [descriptor.detail || (categoryName || "All Products"), `${visible.length} Products`, "India Forms Centre"].filter(Boolean).join(" • ");
    const { data: settings } = await supabaseAdmin().from("company_settings").select("contact_details").eq("id", true).maybeSingle();
    const details = settings?.contact_details && typeof settings.contact_details === "object" ? settings.contact_details as Record<string, unknown> : {};
    const phone = typeof details.phone === "string" && details.phone.trim() ? details.phone.trim() : "+91 9831202628", email = typeof details.email === "string" && details.email.trim() ? details.email.trim() : "indiaforms@gmail.com", website = typeof details.website === "string" && details.website.trim() ? details.website.trim() : "https://indiaformscentre.com";
    const images = await productImageBytes(visible), pdf = await PDFDocument.create(), regular = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    pdf.setTitle(descriptor.title); pdf.setAuthor("India Forms Centre Private Limited"); pdf.setSubject("IFC product catalogue");
    for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) { const page = pdf.addPage([pageWidth, pageHeight]); drawHeader(page, regular, bold, descriptor.title, subtitle, pageIndex + 1, totalPages, `${phone} | ${email}`); drawFooter(page, regular, website); const productsOnPage = visible.slice(pageIndex * 6, pageIndex * 6 + 6); for (let index = 0; index < productsOnPage.length; index++) { const product=productsOnPage[index], column = index % 2, row = Math.floor(index / 2), x = margin + column * (cardWidth + cardGap), y = pageHeight - headerHeight - 21 - (row + 1) * cardHeight - row * 16; await drawCard(pdf, page, product, images.get(product.id), regular, bold, x, y); } }
    return new NextResponse(Buffer.from(await pdf.save({ useObjectStreams: true })), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename=\"${descriptor.filename}\"`, "Cache-Control": "no-store" } });
  } catch (error) { console.error("Catalogue PDF generation failed", error instanceof Error ? error.message : "unknown error"); return NextResponse.json({ error: "We could not prepare the catalogue PDF. Please try again shortly." }, { status: 503 }); }
}
