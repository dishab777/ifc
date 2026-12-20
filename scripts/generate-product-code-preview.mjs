import fs from "node:fs";

const audit = JSON.parse(fs.readFileSync("outputs/product-code-taxonomy-audit.json", "utf8"));
const primaryCodes = new Map([["Corporate Gift", "CG"], ["Awards & Trophies", "AT"], ["Office Stationery", "OS"]]);
const secondaryCodes = new Map([
  ["Corporate Gift|Notebooks", "NO"], ["Corporate Gift|Premium Pens", "PP"], ["Corporate Gift|Tshirts", "TS"], ["Corporate Gift|Caps", "CA"], ["Corporate Gift|Jackets", "JA"], ["Corporate Gift|Keychains", "KC"], ["Corporate Gift|Promotional Pens", "PR"], ["Corporate Gift|Mobile Stand & Mouse Pad", "MM"], ["Corporate Gift|Coasters & Fridge Magnets", "CM"], ["Corporate Gift|Table Clocks & Desk Organiser", "TD"], ["Corporate Gift|Wall.Clock", "WC"], ["Corporate Gift|Wrist Watch", "WW"], ["Corporate Gift|Photo Frame", "PF"], ["Corporate Gift|Paper Weight", "PW"], ["Corporate Gift|Bags", "BA"], ["Corporate Gift|Drinkware", "DR"], ["Corporate Gift|Shirts", "SH"], ["Corporate Gift|Combos & Gift Sets", "GS"], ["Corporate Gift|Tech & innovative", "TI"], ["Corporate Gift|Utility & Household", "UH"], ["Corporate Gift|Calendars", "CL"], ["Corporate Gift|Card Holders", "CH"], ["Corporate Gift|Lifestyle Products", "LP"],
  ["Awards & Trophies|Economic Trophy - ABS", "EA"], ["Awards & Trophies|Small & Medium Cups & Awards", "SM"], ["Awards & Trophies|Diamond Awards", "DA"], ["Awards & Trophies|Big Cups & Awards", "BA"], ["Awards & Trophies|Jumbo Cups", "JC"], ["Awards & Trophies|Metal Cups", "MC"], ["Awards & Trophies|Metal Awards", "MA"], ["Awards & Trophies|Acrylic Awards", "AA"], ["Awards & Trophies|Wooden Mirror Awards", "WM"], ["Awards & Trophies|Jewellery Gloss With Frame & Foil", "JG"], ["Awards & Trophies|Wooden Laser Glossy", "WL"], ["Awards & Trophies|Cricket", "CR"], ["Awards & Trophies|Football", "FB"], ["Awards & Trophies|Badminton", "BD"], ["Awards & Trophies|Pickleball", "PB"], ["Awards & Trophies|Other Sports", "SP"], ["Awards & Trophies|Plate Awards", "PA"], ["Awards & Trophies|Retirement Awards", "RA"], ["Awards & Trophies|Crystal Awards", "CY"],
]);

const groups = new Map();
for (const product of audit.products) {
  const key = `${product.primary || ""}|${product.secondary || ""}`;
  if (!product.hierarchyValid || !primaryCodes.has(product.primary) || !secondaryCodes.has(key)) continue;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(product);
}
for (const rows of groups.values()) rows.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
const existingCodes = new Set(audit.products.map((product) => product.code));
const preview = audit.products.map((product) => {
  const key = `${product.primary || ""}|${product.secondary || ""}`;
  const group = groups.get(key);
  if (!group) return { ...product, proposedCode: "", status: "review_required", notes: "Missing or invalid Primary Category → Secondary Category assignment; no code generated." };
  const position = group.findIndex((item) => item.id === product.id) + 1;
  const proposedCode = `${primaryCodes.get(product.primary)}-${secondaryCodes.get(key)}-${String(position).padStart(2, "0")}`;
  return { ...product, proposedCode, status: existingCodes.has(proposedCode) && proposedCode !== product.code ? "conflict" : "ready_for_owner_confirmation", notes: "" };
});
const headers = ["Current Code", "Proposed Code", "Product Name", "Primary Category", "Secondary Category", "Status", "Review Notes", "Product ID"];
const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
const csv = [headers.join(","), ...preview.map((row) => [row.code, row.proposedCode, row.name, row.primary, row.secondary, row.status, row.notes, row.id].map(quote).join(","))].join("\n");
fs.mkdirSync("outputs", { recursive: true });
fs.writeFileSync("outputs/product-code-migration-preview.csv", csv);
fs.writeFileSync("outputs/product-code-migration-preview.json", JSON.stringify({ primaryCodes: Object.fromEntries(primaryCodes), secondaryCodes: Object.fromEntries(secondaryCodes), summary: { total: preview.length, ready: preview.filter((row) => row.status === "ready_for_owner_confirmation").length, reviewRequired: preview.filter((row) => row.status === "review_required").length, conflicts: preview.filter((row) => row.status === "conflict").length }, products: preview }, null, 2));
console.log(JSON.stringify({ total: preview.length, ready: preview.filter((row) => row.status === "ready_for_owner_confirmation").length, reviewRequired: preview.filter((row) => row.status === "review_required").length, conflicts: preview.filter((row) => row.status === "conflict").length }, null, 2));
