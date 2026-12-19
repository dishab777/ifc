import { describe, expect, it } from "vitest";
import { categoryBelongsToPrimary, retainCompatibleSubcategories, secondaryCategoriesForPrimary } from "../lib/taxonomy";

describe("primary and secondary category helpers", () => {
  const categories = [{id:"secondary-a",department_id:"primary-a"},{id:"secondary-b",department_id:"primary-b"}];
  const details = [{id:"detail-a",category_id:"secondary-a"},{id:"detail-b",category_id:"secondary-b"}];

  it("only offers secondary categories for the selected primary category", () => {
    expect(secondaryCategoriesForPrimary(categories,"primary-a")).toEqual([categories[0]]);
    expect(categoryBelongsToPrimary(categories[0],"primary-a")).toBe(true);
    expect(categoryBelongsToPrimary(categories[0],"primary-b")).toBe(false);
  });

  it("removes incompatible optional product-subcategory choices", () => {
    expect(retainCompatibleSubcategories(details,"secondary-a")).toEqual([details[0]]);
    expect(retainCompatibleSubcategories(details,undefined)).toEqual([]);
  });
});
