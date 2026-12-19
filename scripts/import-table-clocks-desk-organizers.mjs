/**
 * Production import for the 2026-27 Table Clocks / Desk Organizers catalogue.
 * The serial-to-page relation is explicit: catalogue page N is serial N.
 * Run only with the production service role in .env.local.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1]] = match[2].replace(/^['\"]|['\"]$/g, "");
}
const required = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
if (required.some((key) => !process.env[key])) throw new Error("Production Supabase variables are required.");

const rows = [
  [1,"Versace",135],[2,"Lufthansa",135],[3,"Standard Chartered",110],[4,"Aston Martin",110],[5,"Royal Enfield",110],[6,"Microsoft",110],
  [7,"Big Plans Better Vibes",98],[8,"Van Heusen",110],[9,"Range Rover",135],[10,"Air India",135],[11,"Tata Cliq",115],[12,"Cisco",110],
  [13,"Tesla",110],[14,"Slack",110],[15,"Gurgaon",110],[16,"Birla Opus",115],[17,"Mini",115],[18,"Myntra",115],
  [19,"Amazon",125],[20,"Gmail",110],[21,"Kia",125],[22,"Mont Blanc",110],[23,"Max Life",98],[24,"Tropicana",110],
  [25,"Jeep",125],[26,"Mumbai",98],[27,"Johnnie Walker",98],[28,"TLC",120],[29,"NBC",190],[30,"Facebook",170],
  [31,"Hugo Boss",235],[32,"Tommy Hilfiger",230],[33,"DLF",230],[34,"Rotary Club",215],[35,"Google",260],[36,"Volkswagen",95],
  [37,"Innova",95],[38,"Mankind",110],[39,"Adani",110,"85 (without pen & pad)"],[40,"Pepsi",175,"150 (without pen & pad)"],[41,"London",165,"140 (without pen & pad)"],[42,"Sensodyne",165,"140 (without pen & pad)"],
  [43,"MG Hector",145,"120 (without pen & pad)"],[44,"Nexa",190,"170 (without pen & pad)"],[45,"SO Gurugram",190,"170 (without pen & pad)"],[46,"Windsor",205],[47,"Reebok",295,"270 (without pen & pad)"],[48,"BMW",295,"270 (without pen & pad)"],
  [49,"I Phone (Revolving)",310],[50,"Amex",310,"285 (without pen & pad)"],[51,"Ferrari",310,"285 (without pen & pad)"],
  [52,"Horlicks",52],[53,"Statiq",110],[54,"Century Ply",78],[55,"Strepsils",65],[56,"HDFC",54],[57,"Philips",54],[58,"Nerolac Paints",54],[59,"Paytm",88],[60,"Kotak",88],[61,"Cofsils",95],[62,"Torrent Pharma",115],[63,"Prime Video",165]
].map(([serial, name, price, alternatePrice]) => ({ serial: String(serial).padStart(2, "0"), name, price, alternatePrice }));

const sourcePdf = "Table Clocks Excel_Price_List_26-27.pdf";
const cataloguePdf = "Table_Clocks___Desk_26-27.pdf";
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const out = "product-image-migration/table-clocks-desk-organizers";
fs.mkdirSync(out, { recursive: true });

async function makeImage(item) {
  const page = path.join("tmp/pdfs", `catalogue-${item.serial}.jpg`);
  const filename = `${item.code}.webp`;
  const output = path.join(out, filename);
  // Catalogue pages have the product artwork above the description/specification blocks.
  // This fixed page region deliberately excludes title, serial, caption and printed specs.
  await sharp(page).extract({ left: 50, top: 82, width: 548, height: 465 }).webp({ quality: 88 }).toFile(output);
  return { filename, output };
}

const report = [];
for (const item of rows) {
  item.category = Number(item.serial) <= 51 ? "Table Clocks" : "Desk Organizers";
  item.code = `${Number(item.serial) <= 51 ? "TC" : "DO"}-${item.serial}`;
  const slug = item.category === "Table Clocks" ? "table-clocks" : "desk-organizers";
  let { data: category, error } = await supabase.from("categories").select("id").eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (!category) {
    const created = await supabase.from("categories").insert({ name: item.category, slug, is_published: true, short_description: item.category === "Table Clocks" ? "Branded desk and table clocks for corporate gifting." : "Branded desk organizers for corporate gifting." }).select("id").single();
    if (created.error) throw created.error;
    category = created.data;
  }
  const image = await makeImage(item);
  const objectPath = `${slug}/${image.filename}`;
  const imageBuffer = fs.readFileSync(image.output);
  const uploaded = await supabase.storage.from("catalogue-images").upload(objectPath, imageBuffer, { contentType: "image/webp", upsert: true, cacheControl: "31536000" });
  if (uploaded.error) throw uploaded.error;
  const { data: publicUrl } = supabase.storage.from("catalogue-images").getPublicUrl(objectPath);
  const details = { serial_number: item.serial, price_labels: { Price: item.price, "Without Pen & Pad": item.alternatePrice || null }, source_price_list: sourcePdf, source_price_page: Math.floor((Number(item.serial) - 1) / 12) + 3, source_catalogue: cataloguePdf, source_catalogue_page: Number(item.serial), image_mapping: `serial ${item.serial} -> catalogue page ${item.serial}` };
  const product = { product_code: item.code, product_name: item.name, category_id: category.id, corporate_price: item.price, moq: Number(item.serial) <= 51 ? 100 : 100, ready_stock: false, is_published: true, show_price: false, description: `${item.name} ${item.category.slice(0, -1).toLowerCase()} from the 2026-27 catalogue.`, short_description: `${item.category.slice(0, -1)} - serial ${item.serial}.`, keywords: `${item.name}, ${item.category}, serial ${item.serial}`, customer_remarks: JSON.stringify(details) };
  const existing = await supabase.from("products").select("id").eq("product_code", item.code).maybeSingle();
  if (existing.error) throw existing.error;
  let id;
  if (existing.data) { id = existing.data.id; const updated = await supabase.from("products").update(product).eq("id", id); if (updated.error) throw updated.error; }
  else { const inserted = await supabase.from("products").insert(product).select("id").single(); if (inserted.error) throw inserted.error; id = inserted.data.id; }
  const prior = await supabase.from("product_images").select("id").eq("product_id", id).eq("url", publicUrl.publicUrl).maybeSingle();
  if (prior.error) throw prior.error;
  if (!prior.data) { const insertedImage = await supabase.from("product_images").insert({ product_id: id, url: publicUrl.publicUrl, alt_text: `${item.name} ${item.category.slice(0, -1)} (serial ${item.serial})`, sort_order: 0 }); if (insertedImage.error) throw insertedImage.error; }
  report.push({ "Serial Number": item.serial, "Product Name": item.name, Category: item.category, "Image Filename": image.filename, "Image URL": publicUrl.publicUrl, "Price Without Branding": "", "Price With Branding": "", "Other Applicable Price": item.alternatePrice || `Rs. ${item.price}`, Specifications: `Source price-list page ${details.source_price_page}; catalogue page ${item.serial}`, "Upload Status": "uploaded", "Production Verification Status": "pending" });
}
fs.writeFileSync(path.join(out, "upload-report.csv"), [Object.keys(report[0]).join(","), ...report.map(row => Object.values(row).map(value => `"${String(value).replaceAll('"','""')}"`).join(","))].join("\n"));
console.log(JSON.stringify({ imported: report.length, report: path.join(out, "upload-report.csv") }));
