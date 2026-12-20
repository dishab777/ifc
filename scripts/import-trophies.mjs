import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { createClient } from "@supabase/supabase-js";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1]] = match[2].replace(/^['\"]|['\"]$/g, "");
}
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const catalogueFile = "Trophies_Catalogue_2026-27.pdf";
const priceFile = "Trophy_Verse_Price_List_26-27.pdf";
const sourceIdentity = "trophies-catalogue-2026-27";
const categoryName = "Trophies & Awards";
const categorySlug = "trophies-awards";
const outputDirectory = "product-image-migration/trophies-awards";
const sourceDirectory = "tmp/pdfs/trophy-price-hires";

function joinRowText(items, serialNode, side) {
  const minX = side === "left" ? 0 : 324;
  const maxX = side === "left" ? 324 : 648;
  const row = items.filter((item) => item.x >= minX && item.x < maxX && item.y <= serialNode.y + 8 && item.y >= serialNode.y - 58);
  return row.sort((a, b) => b.y - a.y || a.x - b.x).map((item) => item.s).join(" ").replace(/\s+/g, " ").trim();
}

function extractValue(text, label, endings) {
  const match = text.match(new RegExp(`${label}\\s*:\\s*(.+?)(?=${endings.join("|")}|$)`, "i"));
  return match?.[1].replace(/\s+/g, " ").trim() || null;
}

async function priceRecords() {
  const bytes = new Uint8Array(fs.readFileSync(path.join("C:/Users/hp/Downloads", priceFile)));
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const records = new Map();
  for (let page = 1; page <= pdf.numPages; page += 1) {
    const pageData = await pdf.getPage(page);
    const content = await pageData.getTextContent();
    const items = content.items.filter((item) => item.str?.trim()).map((item) => ({ s: item.str.trim(), x: item.transform[4], y: item.transform[5] }));
    for (const serialNode of items.filter((item) => /^[0-9]{2,3}$/.test(item.s) && (item.x < 80 || (item.x > 320 && item.x < 390)))) {
      const serial = Number(serialNode.s);
      const side = serialNode.x < 80 ? "left" : "right";
      const nameMinX = side === "left" ? 120 : 430;
      const nameMaxX = side === "left" ? 210 : 515;
      const name = items.find((item) => item.x >= nameMinX && item.x < nameMaxX && item.y >= serialNode.y - 6 && item.y <= serialNode.y + 10 && !/^Rs\./i.test(item.s))?.s;
      const raw = joinRowText(items, serialNode, side);
      const price = Number(raw.match(/Rs\.\s*:\s*([0-9]+(?:\.[0-9]+)?)/i)?.[1]);
      if (!name || !Number.isFinite(price)) throw new Error(`Could not safely read price-list entry ${serial} on page ${page}.`);
      records.set(serial, {
        serial, name, price, pricePage: page, raw,
        size: extractValue(raw, "Size", ["Printing Area", "Printing Size", "Engraving Size", "Gross Weight", "Net Weight", "Rs\\.", "Master Packing", "Minimum Qty"]),
        printing_area: extractValue(raw, "Printing Area", ["Gross Weight", "Net Weight", "Rs\\.", "Master Packing", "Minimum Qty"]),
        printing_size: extractValue(raw, "Printing Size", ["Gross Weight", "Net Weight", "Rs\\.", "Master Packing", "Minimum Qty"]),
        engraving_size: extractValue(raw, "Engraving Size", ["Gross Weight", "Net Weight", "Rs\\.", "Master Packing", "Minimum Qty"]),
        gross_weight: extractValue(raw, "Gross Weight", ["Net Weight", "Rs\\.", "Master Packing", "Minimum Qty"]),
        net_weight: extractValue(raw, "Net Weight", ["Rs\\.", "Master Packing", "Minimum Qty"]),
        master_packing: extractValue(raw, "Master Packing", ["Minimum Qty", "Rs\\."]),
        minimum_qty: extractValue(raw, "Minimum Qty", ["Rs\\."]),
      });
    }
  }
  if (records.size !== 143 || [...Array(143)].some((_, index) => !records.has(index + 1))) throw new Error(`Expected exactly 143 price records, found ${records.size}.`);
  return records;
}

const prices = await priceRecords();
const expectedCodes = [...Array(143)].map((_, index) => `TR-${String(index + 1).padStart(2, "0")}`);
const { data: existingCodes, error: codeError } = await supabase.from("products").select("id,product_code,customer_remarks").in("product_code", expectedCodes);
if (codeError) throw codeError;
const existingByCode = new Map((existingCodes || []).map((item) => [item.product_code, item]));
for (const item of existingByCode.values()) {
  let remarks = {};
  try { remarks = JSON.parse(item.customer_remarks || "{}"); } catch { /* Invalid provenance is a conflict. */ }
  if (remarks.source_catalogue_identity !== sourceIdentity) throw new Error(`Existing product-code conflict: ${item.product_code}`);
}

let { data: category, error: categoryError } = await supabase.from("categories").select("id").eq("slug", categorySlug).maybeSingle();
if (categoryError) throw categoryError;
if (!category) {
  const created = await supabase.from("categories").insert({ name: categoryName, slug: categorySlug, is_published: true, short_description: "Corporate trophies and awards." }).select("id").single();
  if (created.error) throw created.error;
  category = created.data;
}

fs.mkdirSync(outputDirectory, { recursive: true });
const report = [];
for (let serial = 1; serial <= 143; serial += 1) {
  const details = prices.get(serial);
  const code = `TR-${String(serial).padStart(2, "0")}`;
  if (existingByCode.has(code)) {
    report.push({ "Source PDF": catalogueFile, "PDF page": serial, "Printed serial": String(serial).padStart(2, "0"), "Product code": code, "Product name": details.name, "Price list page": details.pricePage, "Storage path": "existing", "Product ID": existingByCode.get(code).id, "Verification": "already verified on prior retry" });
    continue;
  }
  const filename = `${code}.webp`;
  const local = path.join(outputDirectory, filename);
  const slot = (serial - 1) % 12;
  const pricePage = Math.floor((serial - 1) / 12) + 1;
  const source = path.join(sourceDirectory, `page-${String(pricePage).padStart(2, "0")}.png`);
  // The price list is rendered at 600 dpi. Each serial has its own clean product-photo cell;
  // these coordinates intentionally exclude the serial label, name, price and specifications.
  const left = slot < 6 ? 500 : 3050;
  const top = 300 + (slot % 6) * 570;
  await sharp(source).extract({ left, top, width: 420, height: 470 }).webp({ quality: 90 }).toFile(local);
  const objectPath = `${categorySlug}/${filename}`;
  const uploaded = await supabase.storage.from("catalogue-images").upload(objectPath, fs.readFileSync(local), { contentType: "image/webp", cacheControl: "31536000", upsert: true });
  if (uploaded.error) throw uploaded.error;
  const { data: urlData } = supabase.storage.from("catalogue-images").getPublicUrl(objectPath);
  const specs = { size: details.size, printing_area: details.printing_area, printing_size: details.printing_size, engraving_size: details.engraving_size, gross_weight: details.gross_weight, net_weight: details.net_weight, master_packing: details.master_packing, minimum_qty: details.minimum_qty };
  const product = {
    product_code: code, product_name: details.name, category_id: category.id, corporate_price: details.price,
    moq: Number.parseInt(details.minimum_qty || "1", 10) || 1, ready_stock: false, is_published: true, show_price: false,
    description: `${details.name} trophy from the 2026-27 catalogue.`, short_description: `Trophy - serial ${String(serial).padStart(2, "0")}.`,
    dimensions: details.size, branding_area: details.printing_area || details.printing_size || details.engraving_size,
    keywords: `${details.name}, trophy, awards, serial ${String(serial).padStart(2, "0")}`,
    customer_remarks: JSON.stringify({ source_catalogue_identity: sourceIdentity, source_catalogue: catalogueFile, source_catalogue_page: serial, printed_serial: String(serial).padStart(2, "0"), source_price_list: priceFile, source_price_page: details.pricePage, ...specs, source_price_raw: details.raw, image_mapping: `printed serial ${String(serial).padStart(2, "0")} -> ${catalogueFile} page ${serial}` }),
  };
  const inserted = await supabase.from("products").insert(product).select("id").single();
  if (inserted.error) throw inserted.error;
  const image = await supabase.from("product_images").insert({ product_id: inserted.data.id, url: urlData.publicUrl, alt_text: `${details.name} trophy (printed serial ${String(serial).padStart(2, "0")})`, sort_order: 0, is_primary: true });
  if (image.error) throw image.error;
  report.push({ "Source PDF": catalogueFile, "PDF page": serial, "Printed serial": String(serial).padStart(2, "0"), "Product code": code, "Product name": details.name, "Price list page": details.pricePage, "Storage path": objectPath, "Product ID": inserted.data.id, "Verification": "uploaded" });
}
const csv = [Object.keys(report[0]).join(","), ...report.map((row) => Object.values(row).map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))].join("\n");
fs.writeFileSync(path.join(outputDirectory, "upload-report.csv"), csv);
console.log(JSON.stringify({ imported: report.length, report: path.join(outputDirectory, "upload-report.csv") }));
