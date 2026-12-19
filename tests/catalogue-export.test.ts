import { describe, expect, it } from "vitest";
import { cleanExportQuery, exportDescriptor, productPageCount, slugifyFilename } from "../lib/catalogue-export";
describe("catalogue PDF export helpers", () => {
  it("uses a category-specific customer filename", () => expect(exportDescriptor({ category: "tech", max: 500 }, "Tech").filename).toBe("India-Forms-Centre-Tech-Budget-Under-500.pdf"));
  it("uses the institutional catalogue default", () => expect(exportDescriptor({}, null).filename).toBe("India-Forms-Centre-All-Institutional-Supplies.pdf"));
  it("removes unsafe filename characters", () => expect(slugifyFilename("Tech / Gifts: 2026? *")).toBe("Tech-Gifts-2026"));
  it("rejects unsupported client filters", () => expect(cleanExportQuery({ category: "tech", private: "secret", sort: "DROP" })).toEqual({ category: "tech" }));
  it("preserves a primary category filter", () => expect(cleanExportQuery({ primary: "tech", category: "audio" })).toEqual({ primary: "tech", category: "audio" }));
  it("uses six cards per A4 page", () => { expect(productPageCount(1)).toBe(1); expect(productPageCount(6)).toBe(1); expect(productPageCount(7)).toBe(2); });
});
