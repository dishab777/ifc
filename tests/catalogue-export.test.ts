import { describe, expect, it } from "vitest";
import { cleanExportQuery, exportDescriptor, exportLimitMessage, productPageCount, selectedProductIds, slugifyFilename } from "../lib/catalogue-export";
describe("catalogue PDF export helpers", () => {
  it("uses a category-specific customer filename", () => expect(exportDescriptor({ category: "tech", max: 500 }, "Tech").filename).toBe("India-Forms-Centre-Tech-Budget-Under-500.pdf"));
  it("uses the institutional catalogue default", () => expect(exportDescriptor({}, null).filename).toBe("India-Forms-Centre-All-Institutional-Supplies.pdf"));
  it("removes unsafe filename characters", () => expect(slugifyFilename("Tech / Gifts: 2026? *")).toBe("Tech-Gifts-2026"));
  it("rejects unsupported client filters", () => expect(cleanExportQuery({ category: "tech", private: "secret", sort: "DROP" })).toEqual({ category: "tech" }));
  it("preserves a primary category filter", () => expect(cleanExportQuery({ primary: "tech", category: "audio" })).toEqual({ primary: "tech", category: "audio" }));
  it("does not turn blank price inputs into a zero-price filter", () => expect(cleanExportQuery({ primary: "corporate-gift", category: "combos-gift-sets", min: "", max: "" })).toEqual({ primary: "corporate-gift", category: "combos-gift-sets" }));
  it("explains the catalogue export limit instead of silently truncating results", () => expect(exportLimitMessage(100)).toContain("more than 100 products"));
  it("uses six cards per A4 page", () => { expect(productPageCount(1)).toBe(1); expect(productPageCount(6)).toBe(1); expect(productPageCount(7)).toBe(2); });
  it("deduplicates selected products and rejects invalid or oversized selections", () => {
    const one = "11111111-1111-1111-1111-111111111111", two = "22222222-2222-2222-2222-222222222222";
    expect(selectedProductIds([one, one], 1)).toEqual([one]);
    expect(() => selectedProductIds([], 2)).toThrow();
    expect(() => selectedProductIds(["invalid"], 2)).toThrow();
    expect(() => selectedProductIds([one, two], 1)).toThrow();
  });
});
