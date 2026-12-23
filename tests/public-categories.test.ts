import { describe, expect, it } from "vitest";
import { publicSecondaryCategories } from "../lib/public-categories";

describe("public secondary categories", () => {
  it("excludes unassigned legacy categories from customer-facing choices", () => {
    const categories = publicSecondaryCategories([
      { id: "approved", department_id: "primary-id" },
      { id: "legacy", department_id: null },
      { id: "unassigned" },
    ]);

    expect(categories).toEqual([{ id: "approved", department_id: "primary-id" }]);
  });
});
