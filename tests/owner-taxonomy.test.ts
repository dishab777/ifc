import { describe, expect, it } from "vitest";
import { OWNER_PRIMARY_CATEGORIES, OWNER_SECONDARY_COUNTS, categoryMatchesPrimary, isOwnerPrimary } from "../lib/owner-taxonomy";

describe("owner-defined taxonomy", () => {
  it("contains exactly the three approved primary categories", () => {
    expect(OWNER_PRIMARY_CATEGORIES.map((item) => item.name)).toEqual(["Corporate Gift", "Awards & Trophies", "Office Stationery"]);
    expect(OWNER_SECONDARY_COUNTS).toEqual({ "corporate-gift": 23, "awards-trophies": 19, "office-stationery": 0 });
  });

  it("recognises only exact owner-defined primary identities", () => {
    expect(isOwnerPrimary({ name: "Corporate Gift", slug: "corporate-gift" })).toBe(true);
    expect(isOwnerPrimary({ name: "Corporate Gifts", slug: "corporate-gifts" })).toBe(false);
    expect(categoryMatchesPrimary({ department_id: "primary-a" }, "primary-a")).toBe(true);
    expect(categoryMatchesPrimary({ department_id: "primary-a" }, "primary-b")).toBe(false);
  });
});
