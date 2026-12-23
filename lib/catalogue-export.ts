import type { Query } from "@/lib/types";

const MAX_FILENAME_LENGTH = 96;

export function selectedProductIds(value: unknown, maximum: number): string[] {
  if (!Array.isArray(value) || !value.length || value.some(id => typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) throw new Error("Please select valid products.");
  const ids = [...new Set(value as string[])];
  if (ids.length > maximum) throw new Error(`Please select no more than ${maximum} products.`);
  return ids;
}

export type ExportQuery = Pick<Query, "q" | "primary" | "category" | "brand" | "min" | "max" | "stock" | "new" | "sort">;

function compact(value: string) { return value.replace(/\s+/g, " ").trim(); }

export function slugifyFilename(value: string) {
  const safe = compact(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (safe || "Catalogue").slice(0, MAX_FILENAME_LENGTH).replace(/-+$/g, "");
}

export function cleanExportQuery(value: unknown): ExportQuery {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const input = value as Record<string, unknown>;
  const text = (key: string, max = 100) => typeof input[key] === "string" ? compact(input[key]).slice(0, max) || undefined : undefined;
  const number = (key: string) => { const raw = input[key]; if (typeof raw === "string" && raw.trim() === "") return undefined; const result = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN; return Number.isFinite(result) && result >= 0 ? result : undefined; };
  const sort = text("sort", 24);
  return { q: text("q"), primary: text("primary", 80), category: text("category", 80), brand: text("brand", 80), min: number("min"), max: number("max"), stock: input.stock === "ready" || input.stock === "out" ? input.stock : undefined, new: input.new === true || input.new === "true" ? true : undefined, sort: sort && ["newest", "price-asc", "price-desc", "name-asc", "name-desc", "code", "ready"].includes(sort) ? sort : undefined };
}

export function exportDescriptor(query: ExportQuery, categoryName?: string | null) {
  const category = categoryName ? compact(categoryName) : query.primary ? compact(query.primary) : "", search = query.q ? compact(query.q) : "";
  const title = category ? `${category} Catalogue` : search ? `${search} Catalogue` : "All Institutional Supplies";
  const filters = [query.brand ? compact(query.brand) : "", query.min !== undefined || query.max !== undefined ? `Budget ${query.min !== undefined ? `from ${query.min}` : ""}${query.min !== undefined && query.max !== undefined ? " " : ""}${query.max !== undefined ? `under ${query.max}` : ""}` : "", query.stock === "ready" ? "Ready stock" : query.stock === "out" ? "Made to order" : "", query.new ? "New arrivals" : ""].filter(Boolean);
  const filename = ["India-Forms-Centre", category || (search ? search : "All-Institutional-Supplies"), ...(query.max !== undefined ? [`Budget-Under-${query.max}`] : query.min !== undefined ? [`Budget-From-${query.min}`] : []), ...(query.brand ? [query.brand] : [])];
  return { title, detail: filters.slice(0, 2).join(" • "), filename: `${slugifyFilename(filename.join("-"))}.pdf` };
}

export function productPageCount(products: number) { return Math.max(1, Math.ceil(products / 6)); }
export function exportLimitMessage(maximum: number) { return `This filter matches more than ${maximum} products. Narrow your search or use selected products to create a catalogue of up to ${maximum} products.`; }
