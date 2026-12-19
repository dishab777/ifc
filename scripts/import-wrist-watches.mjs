import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1]] = match[2].replace(/^['\"]|['\"]$/g, "");
}

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const brands = [
  "ADANI", "SAMSUNG", "CENTURY PLY", "KIA", "PHILIPS", "LAND ROVER", "AMAZON", "BUDWEISER",
  "BEAR & BULL", "PEPSI", "AUDI", "M&S", "HUMMER", "BACARDI", "JAGUAR", "I-PHONE", "SWISS AIR",
  "JCB", "MARSHAL", "ROYAL ENFIELD", "BRIDGESTONE", "JEEP", "CARLSBERG",
];
const products = brands.map((name, index) => ({ serial: 139 + index, name, code: `WW-${139 + index}`, page: index + 1 }));
const outputDirectory = "product-image-migration/wrist-watches";
const categoryName = "Wrist Watches";
const categorySlug = "wrist-watches";

async function retry(operation, label) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try { return await operation(); } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
  throw new Error(`${label} failed after three attempts: ${lastError?.message ?? lastError}`);
}

fs.mkdirSync(outputDirectory, { recursive: true });

const { data: existingCategory, error: categoryError } = await supabase
  .from("categories")
  .select("id")
  .eq("slug", categorySlug)
  .maybeSingle();
if (categoryError) throw categoryError;
let category = existingCategory;
if (!category) {
  const created = await supabase
    .from("categories")
    .insert({ name: categoryName, slug: categorySlug, is_published: true, short_description: "Branded wrist watches for corporate gifting." })
    .select("id")
    .single();
  if (created.error) throw created.error;
  category = created.data;
}

const report = [];
for (const item of products) {
  const source = `tmp/pdfs/wrist-watches/page-${String(item.page).padStart(2, "0")}.jpg`;
  const filename = `${item.code}.webp`;
  const localImage = path.join(outputDirectory, filename);

  // The 150 dpi source pages are 1350 x 2400. This crop isolates the watch,
  // excluding headings, taglines, packaging icons, serial labels and brand text.
  await sharp(source).extract({ left: 240, top: 380, width: 870, height: 1100 }).webp({ quality: 90 }).toFile(localImage);

  const objectPath = `${categorySlug}/${filename}`;
  await retry(async () => {
    const result = await supabase.storage.from("catalogue-images").upload(objectPath, fs.readFileSync(localImage), {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true,
    });
    if (result.error) throw result.error;
    return result;
  }, `Storage upload for ${item.code}`);
  const { data: publicUrl } = supabase.storage.from("catalogue-images").getPublicUrl(objectPath);

  const details = {
    serial_number: String(item.serial),
    packaging: "Premium German craft box",
    master_pack: "100 pieces",
    warranty: "12 months",
    price_status: "Not supplied in source catalogue; not displayed publicly",
    source_catalogue: "Wrist_Watches_26-27.pdf",
    source_catalogue_page: item.page,
    image_mapping: `serial ${item.serial} -> Wrist_Watches_26-27.pdf page ${item.page}`,
  };
  const product = {
    product_code: item.code,
    product_name: item.name,
    category_id: category.id,
    // The schema requires a value. The source intentionally has no price and the public price flag remains false.
    corporate_price: 0,
    moq: 100,
    ready_stock: false,
    is_published: true,
    show_price: false,
    description: `${item.name} wrist watch supplied in a premium German craft box, with a 12-month warranty.`,
    short_description: `Wrist watch - serial ${item.serial}.`,
    keywords: `${item.name}, Wrist Watches, serial ${item.serial}`,
    customer_remarks: JSON.stringify(details),
  };

  const existing = await supabase.from("products").select("id, product_name").eq("product_code", item.code).maybeSingle();
  if (existing.error) throw existing.error;
  let productId;
  let operation = "created";
  if (existing.data) {
    if (existing.data.product_name !== item.name) throw new Error(`Identity conflict for ${item.code}: existing name is ${existing.data.product_name}`);
    productId = existing.data.id;
    operation = "updated";
    const updated = await supabase.from("products").update(product).eq("id", productId);
    if (updated.error) throw updated.error;
  } else {
    const inserted = await supabase.from("products").insert(product).select("id").single();
    if (inserted.error) throw inserted.error;
    productId = inserted.data.id;
  }

  const image = await supabase.from("product_images").select("id").eq("product_id", productId).eq("url", publicUrl.publicUrl).maybeSingle();
  if (image.error) throw image.error;
  if (!image.data) {
    const insertedImage = await supabase.from("product_images").insert({
      product_id: productId,
      url: publicUrl.publicUrl,
      alt_text: `${item.name} wrist watch (serial ${item.serial})`,
      sort_order: 0,
      is_primary: true,
    });
    if (insertedImage.error) throw insertedImage.error;
  }

  report.push({
    "PDF filename": "Wrist_Watches_26-27.pdf",
    "PDF page number": item.page,
    "Serial number": item.serial,
    "Product code": item.code,
    "Product name": item.name,
    Packaging: details.packaging,
    "Master pack": details.master_pack,
    Warranty: details.warranty,
    "Image filename": filename,
    "Production image URL": publicUrl.publicUrl,
    "Database operation": operation,
    "Storage upload status": "uploaded",
  });
}

const csv = [Object.keys(report[0]).join(","), ...report.map((row) => Object.values(row).map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))].join("\n");
fs.writeFileSync(path.join(outputDirectory, "upload-report.csv"), csv);
console.log(JSON.stringify({ imported: report.length, report: path.join(outputDirectory, "upload-report.csv") }));
