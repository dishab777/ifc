import { describe, expect, it } from "vitest";
import { appendUniqueProducts, catalogueRequest } from "../lib/infinite-products";

describe("infinite catalogue helpers", () => {
  it("appends a new page without duplicating products from a repeated request", () => {
    expect(appendUniqueProducts([{ id: "one" }, { id: "two" }], [{ id: "two" }, { id: "three" }])).toEqual([{ id: "one" }, { id: "two" }, { id: "three" }]);
  });

  it("keeps active filters and requests only the next bounded batch", () => {
    expect(catalogueRequest({ primary: "corporate-gift", q: "pen" }, 3, 24)).toBe("/api/catalogue?primary=corporate-gift&q=pen&page=3&limit=24&includeTotal=false");
  });
});
