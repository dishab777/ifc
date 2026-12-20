import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { createClient } from "@supabase/supabase-js";

const root = process.cwd();
const cataloguePath = "C:/Users/hp/Downloads/Notebooks.pdf";
const priceListPath = "C:/Users/hp/Downloads/Verbose_Price_List_2026-27_F.pdf";
const catalogueName = path.basename(cataloguePath);
const priceListName = path.basename(priceListPath);
const sourceIdentity = "notebooks-catalogue-2026-27";
const categorySlug = "notebooks";
const categoryName = "Notebooks";
const outputDir = path.join(root, "product-image-migration", "notebooks");
const renderDir = path.join(root, "tmp", "pdfs", "notebooks-hires");
const apply = process.argv.includes("--apply");

for (const line of fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1]] = match[2].replace(/^[\"']|[\"']$/g, "");
}
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const serialText = (serial) => String(serial).padStart(2, "0");
const codeFor = (serial) => `NB-${serialText(serial)}`;
const expectedCodes = Array.from({ length: 61 }, (_, index) => codeFor(index + 1));

function clean(text) {
  return text.replace(/\s+/g, " ").replace(/\s+([,.:;])/g, "$1").trim();
}

function serialFromItems(items, xMin, xMax) {
  return items.filter((item) => item.x >= xMin && item.x < xMax && /^\d{2}$/.test(item.s));
}

async function priceRecords() {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(fs.readFileSync(priceListPath)) }).promise;
  const records = new Map();
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const items = content.items
      .filter((item) => item.str?.trim())
      .map((item) => ({ s: item.str.trim(), x: item.transform[4], y: item.transform[5] }));
    for (const [xMin, xMax] of [[0, 306], [306, 612]]) {
      const serialNodes = serialFromItems(items, xMin, xMax);
      for (const serialNode of serialNodes) {
        const serial = Number(serialNode.s);
        if (serial < 1 || serial > 61) continue;
        // A row occupies the space down to the next printed serial in its column.
        const next = serialNodes.filter((node) => node.y < serialNode.y - 2).sort((a, b) => b.y - a.y)[0];
        const lower = next ? next.y + 2 : -1;
        const row = items.filter((item) => item.x >= xMin && item.x < xMax && item.y <= serialNode.y + 12 && item.y >= lower);
        const lines = [...new Map(row.map((item) => [Math.round(item.y), []])).entries()];
        for (const [, line] of lines) line.push(...row.filter((item) => Math.round(item.y) === lines.find(([y]) => y === Math.round(item.y))?.[0]));
        const rowText = clean(row.sort((a, b) => b.y - a.y || a.x - b.x).map((item) => item.s).join(" "));
        const nameItems = row.filter((item) => item.x >= xMin + 82 && item.x < xMin + 220 && item.y >= serialNode.y - 18);
        const name = clean(nameItems.sort((a, b) => b.y - a.y || a.x - b.x).map((item) => item.s).join(" "));
        const prices = [...rowText.matchAll(/(\d+)\s*Pcs\.?\s*:\s*(\d+(?:\.\d+)?)\s*\/-/gi)].map((match) => ({ quantity: Number(match[1]), price: Number(match[2]) }));
        if (!name || !prices.length) throw new Error(`Could not safely parse notebook serial ${serial} from price-list page ${pageNumber}: ${rowText}`);
        if (records.has(serial)) throw new Error(`Duplicate notebook serial ${serial} in the price list.`);
        records.set(serial, { serial, name, pricePage: pageNumber, rowText, tiers: prices });
      }
    }
  }
  await pdf.destroy();
  const missing = Array.from({ length: 61 }, (_, index) => index + 1).filter((serial) => !records.has(serial));
  if (missing.length || records.size !== 61) throw new Error(`Expected exactly serials 01-61 in the price list; missing ${missing.map(serialText).join(", ") || "none"}, found ${records.size}.`);
  return records;
}

async function catalogueRecords(prices) {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(fs.readFileSync(cataloguePath)) }).promise;
  if (pdf.numPages !== 61) throw new Error(`Expected 61 catalogue pages, found ${pdf.numPages}.`);
  const records = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const rawItems = content.items.filter((item) => item.str?.trim()).map((item) => ({ s: item.str.trim(), x: item.transform[4], y: item.transform[5] }));
    const text = clean(rawItems.map((item) => item.s).join(" "));
    const serialMatch = text.match(/(?:^|\s)(\d{2})(?:\s|$)/g)?.map((value) => value.trim()).find((value) => Number(value) === pageNumber);
    if (!serialMatch) throw new Error(`Catalogue page ${pageNumber} does not contain printed serial ${serialText(pageNumber)}.`);
    const productName = clean(rawItems.filter((item) => item.x < 420 && item.y >= 230 && item.y <= 300).sort((a, b) => b.y - a.y || a.x - b.x).map((item) => item.s).join(" "));
    if (!productName) throw new Error(`Catalogue page ${pageNumber} has no product name in the product-title area.`);
    records.push({ ...prices.get(pageNumber), productName, cataloguePage: pageNumber, catalogueText: text });
  }
  await pdf.destroy();
  return records;
}

async function productionContext() {
  const [products, categories, departments, subcategories] = await Promise.all([
    supabase.from("products").select("id,product_code,product_name,category_id,department_id,customer_remarks").in("product_code", expectedCodes),
    supabase.from("categories").select("id,name,slug,department_id,is_published").eq("slug", categorySlug).maybeSingle(),
    supabase.from("departments").select("id,name,slug,is_published,is_archived").eq("slug", "corporate-gift").maybeSingle(),
    supabase.from("subcategories").select("id,name,slug,category_id,is_published"),
  ]);
  for (const result of [products, categories, departments, subcategories]) if (result.error) throw result.error;
  const byCode = new Map((products.data || []).map((product) => [product.product_code, product]));
  for (const product of byCode.values()) {
    let remarks = {};
    try { remarks = JSON.parse(product.customer_remarks || "{}"); } catch { throw new Error(`NB code conflict: ${product.product_code} has invalid provenance.`); }
    if (remarks.source_catalogue_identity && remarks.source_catalogue_identity !== sourceIdentity) throw new Error(`NB code conflict: ${product.product_code} belongs to ${remarks.source_catalogue_identity}.`);
  }
  return { byCode, category: categories.data, department: departments.data, subcategories: subcategories.data || [] };
}

function classificationFor(record) {
  const source = `${record.name} ${record.rowText} ${record.catalogueText}`.toLowerCase();
  if (source.includes("custom cutting")) return "Custom Cutting Notebooks";
  if (source.includes("wiro")) return "Wiro Notebooks";
  if (source.includes("soft cover")) return "Soft Cover Notebooks";
  if (source.includes("nano")) return "Nano-Dot Notebooks";
  if (source.includes("wax")) return "Waxed Premium Cover Notebooks";
  if (source.includes("linen")) return "Linen Finish Notebooks";
  if (source.includes("hardbound")) return "Premium Hardbound Notebooks";
  return null;
}

function renderCatalogue() {
  fs.mkdirSync(renderDir, { recursive: true });
  const first = path.join(renderDir, "page-01.png");
  if (!fs.existsSync(first)) execFileSync("pdftoppm", ["-r", "300", "-png", cataloguePath, path.join(renderDir, "page")], { stdio: "inherit" });
}

async function createImages(records) {
  renderCatalogue();
  fs.mkdirSync(outputDir, { recursive: true });
  for (const record of records) {
    const source = path.join(renderDir, `page-${serialText(record.cataloguePage)}.png`);
    const destination = path.join(outputDir, `${codeFor(record.serial)}.webp`);
    const metadata = await sharp(source).metadata();
    const left = Math.round(metadata.width * 0.12);
    const top = Math.round(metadata.height * 0.045);
    const width = Math.round(metadata.width * 0.76);
    const height = Math.round(metadata.height * 0.665);
    try {
      await sharp(source).extract({ left, top, width, height }).resize({ width: 1200, height: 1600, fit: "contain", background: "#ffffff" }).webp({ quality: 90 }).toFile(destination);
    } catch (error) {
      throw new Error(`Could not crop ${codeFor(record.serial)} from ${source}: ${error.message}`);
    }
  }
}

async function createContactSheet(records) {
  const cards = await Promise.all(records.map(async (record) => {
    const image = await sharp(path.join(outputDir, `${codeFor(record.serial)}.webp`)).resize({ width: 240, height: 240, fit: "contain", background: "white" }).png().toBuffer();
    const label = `${codeFor(record.serial)}  ${record.productName.replace(/&/g, "&amp;").replace(/</g, "&lt;")}`.slice(0, 68);
    return `<div class="card"><img src="data:image/png;base64,${image.toString("base64")}"><p>${label}</p></div>`;
  }));
  const html = `<html><style>body{font-family:Arial;margin:20px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.card{border:1px solid #bbb;padding:8px;text-align:center;min-height:290px}.card img{width:240px;height:240px;object-fit:contain}.card p{font-size:13px;margin:6px 0}</style><body><h1>Notebook image review - 61 serial-matched products</h1><div class="grid">${cards.join("")}</div></body></html>`;
  fs.writeFileSync(path.join(outputDir, "contact-sheet.html"), html);
  const tiles = await Promise.all(records.map(async (record) => {
    const image = await sharp(path.join(outputDir, `${codeFor(record.serial)}.webp`)).resize({ width: 270, height: 300, fit: "contain", background: "#ffffff" }).png().toBuffer();
    const label = `${codeFor(record.serial)} - ${record.productName}`.replace(/&/g, "&amp;").replace(/</g, "&lt;").slice(0, 42);
    const caption = Buffer.from(`<svg width="300" height="42"><rect width="300" height="42" fill="white"/><text x="8" y="20" font-family="Arial" font-size="15" font-weight="bold">${label}</text><text x="8" y="37" font-family="Arial" font-size="12">Printed serial ${serialText(record.serial)}</text></svg>`);
    return sharp({ create: { width: 300, height: 342, channels: 3, background: "#ffffff" } }).composite([{ input: image, left: 15, top: 0 }, { input: caption, left: 0, top: 300 }]).png().toBuffer();
  }));
  await sharp({ create: { width: 1200, height: 5472, channels: 3, background: "#ffffff" } }).composite(tiles.map((input, index) => ({ input, left: (index % 4) * 300, top: Math.floor(index / 4) * 342 }))).png().toFile(path.join(outputDir, "contact-sheet.png"));
}

function reportRows(records, context) {
  return records.map((record) => {
    const existing = context.byCode.get(codeFor(record.serial));
    return {
      "Printed serial number": serialText(record.serial), "Product code": codeFor(record.serial), "Product name": record.productName,
      "Primary category": context.department?.name || "(unassigned)", "Secondary category": context.category?.name || categoryName,
      "Product subcategory": classificationFor(record) || "", "Source PDF page": record.cataloguePage,
      "Image storage path": `${categorySlug}/${codeFor(record.serial)}.webp`, "Database product ID": existing?.id || "",
      "Import status": existing ? "update" : "create", "Review notes": "",
    };
  });
}

function writeReport(rows) {
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(","), ...rows.map((row) => headers.map((header) => `"${String(row[header]).replaceAll('"', '""')}"`).join(","))].join("\n");
  fs.writeFileSync(path.join(outputDir, "upload-report.csv"), csv);
}

function firstMatch(text, expression) {
  return text.match(expression)?.[1]?.trim() || null;
}

function productPayload(record, context) {
  const catalogueSize = firstMatch(record.catalogueText, /\b(A[456]\s*Size)\b/i);
  const paper = firstMatch(record.catalogueText, /\b(\d+\s*GSM\s+Paper)\b/i);
  const pages = firstMatch(record.catalogueText, /\b(\d+\s+Pages)\b/i);
  const packing = firstMatch(record.catalogueText, /\b(Master Packing:\s*\d+\s*Pcs\.?)/i);
  const cover = firstMatch(record.productName, /\(([^)]+)\)/);
  const tiers = record.tiers.sort((a, b) => a.quantity - b.quantity);
  const printedSerial = serialText(record.serial);
  return {
    product_code: codeFor(record.serial), product_name: record.productName, category_id: context.category.id, department_id: context.department.id,
    corporate_price: tiers[0].price, moq: tiers[0].quantity, ready_stock: false, is_published: true, show_price: false,
    description: `${record.productName}. ${[catalogueSize, paper, pages, packing].filter(Boolean).join(". ")}`,
    material: cover, dimensions: catalogueSize,
    branding_options: ["Custom branding available"],
    keywords: `${record.productName}, notebook, ${printedSerial}, ${codeFor(record.serial)}`,
    customer_remarks: JSON.stringify({
      source_catalogue_identity: sourceIdentity, source_catalogue: catalogueName, source_catalogue_page: record.cataloguePage,
      printed_serial: printedSerial, source_price_list: priceListName, source_price_page: record.pricePage,
      internal_moq_price_tiers: tiers, catalogue_specifications: { size: catalogueSize, paper, pages, master_packing: packing, cover },
      source_price_details: record.rowText, image_mapping: `printed serial ${printedSerial} -> ${catalogueName} page ${record.cataloguePage}`,
    }),
  };
}

async function applyImport(records, context, rows) {
  for (const record of records) {
    const code = codeFor(record.serial);
    const objectPath = `${categorySlug}/${code}.webp`;
    const localImage = path.join(outputDir, `${code}.webp`);
    const upload = await supabase.storage.from("catalogue-images").upload(objectPath, fs.readFileSync(localImage), { contentType: "image/webp", cacheControl: "31536000", upsert: true });
    if (upload.error) throw new Error(`Storage upload failed for ${code}: ${upload.error.message}`);
    const { data: publicUrl } = supabase.storage.from("catalogue-images").getPublicUrl(objectPath);
    const existing = context.byCode.get(code);
    const payload = productPayload(record, context);
    let productId;
    if (existing) {
      const updated = await supabase.from("products").update(payload).eq("id", existing.id).select("id").single();
      if (updated.error) throw new Error(`Product update failed for ${code}: ${updated.error.message}`);
      productId = updated.data.id;
      const currentImages = await supabase.from("product_images").select("id").eq("product_id", productId).order("sort_order").limit(1);
      if (currentImages.error) throw currentImages.error;
      if (currentImages.data?.[0]) {
        const imageUpdate = await supabase.from("product_images").update({ url: publicUrl.publicUrl, alt_text: `${record.productName} (printed serial ${serialText(record.serial)})`, is_primary: true, sort_order: 0 }).eq("id", currentImages.data[0].id);
        if (imageUpdate.error) throw imageUpdate.error;
      } else {
        const imageInsert = await supabase.from("product_images").insert({ product_id: productId, url: publicUrl.publicUrl, alt_text: `${record.productName} (printed serial ${serialText(record.serial)})`, is_primary: true, sort_order: 0 });
        if (imageInsert.error) throw imageInsert.error;
      }
    } else {
      const inserted = await supabase.from("products").insert(payload).select("id").single();
      if (inserted.error) throw new Error(`Product creation failed for ${code}: ${inserted.error.message}`);
      productId = inserted.data.id;
      const imageInsert = await supabase.from("product_images").insert({ product_id: productId, url: publicUrl.publicUrl, alt_text: `${record.productName} (printed serial ${serialText(record.serial)})`, is_primary: true, sort_order: 0 });
      if (imageInsert.error) throw imageInsert.error;
      context.byCode.set(code, { id: productId });
    }
    const row = rows.find((item) => item["Product code"] === code);
    row["Database product ID"] = productId;
    row["Import status"] = existing ? "updated" : "created";
  }
  writeReport(rows);
  const verification = await supabase.from("products").select("id,product_code,product_name,category_id,department_id,show_price,customer_remarks,product_images(url,is_primary)").in("product_code", expectedCodes);
  if (verification.error) throw verification.error;
  if (verification.data.length !== 61) throw new Error(`Production verification found ${verification.data.length} notebook products, expected 61.`);
  for (const product of verification.data) {
    const serial = Number(product.product_code.slice(3));
    const image = product.product_images?.find((item) => item.is_primary) || product.product_images?.[0];
    if (product.category_id !== context.category.id || product.department_id !== context.department.id || product.show_price || !image?.url.includes(`/catalogue-images/${categorySlug}/${product.product_code}.webp`)) throw new Error(`Production verification failed for ${product.product_code}.`);
    const response = await fetch(image.url, { method: "HEAD" });
    if (!response.ok) throw new Error(`Public image verification failed for ${product.product_code}: HTTP ${response.status}`);
    const remarks = JSON.parse(product.customer_remarks);
    if (remarks.printed_serial !== serialText(serial) || remarks.source_catalogue_identity !== sourceIdentity) throw new Error(`Source identity verification failed for ${product.product_code}.`);
  }
  const audit = await supabase.from("admin_audit_log").insert({ actor_id: null, action: "catalogue.production_import", entity_type: "notebook_catalogue", entity_id: sourceIdentity, after_state: { source_identity: sourceIdentity, total: 61, created: rows.filter((row) => row["Import status"] === "created").length, updated: rows.filter((row) => row["Import status"] === "updated").length, storage_prefix: `${categorySlug}/` } });
  if (audit.error) throw new Error(`Audit-log write failed: ${audit.error.message}`);
}

const prices = await priceRecords();
const records = await catalogueRecords(prices);
const context = await productionContext();
if (!context.category) throw new Error(`Production category ${categorySlug} is missing; no changes made.`);
if (!context.department) throw new Error("Production Corporate Gift department is missing; no changes made.");
await createImages(records);
await createContactSheet(records);
const rows = reportRows(records, context);
writeReport(rows);
if (apply) await applyImport(records, context, rows);
console.log(JSON.stringify({ mode: apply ? "applied" : "dry-run", records: records.length, creates: rows.filter((row) => row["Import status"] === "created" || row["Import status"] === "create").length, updates: rows.filter((row) => row["Import status"] === "updated" || row["Import status"] === "update").length, category: context.category, department: context.department, matchingSubcategories: context.subcategories.filter((item) => item.category_id === context.category.id), outputDir }, null, 2));
