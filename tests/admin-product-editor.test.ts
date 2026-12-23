import { describe, expect, it } from "vitest";
import { productEditorInitialState } from "../lib/admin-product-editor";

describe("product editor initial state", () => {
  it("keeps editable product fields and separates taxonomy selections", () => {
    expect(productEditorInitialState({
      id: "product-1", description: "Preserved description", brand_id: "brand-1",
      product_subcategories: [{ subcategory_id: "sub-1" }],
      product_taxonomy_attributes: [
        { taxonomy_attribute_id: "attribute-1", taxonomy_attributes: { kind: "attribute" } },
        { taxonomy_attribute_id: "audience-1", taxonomy_attributes: { kind: "user_type" } },
      ],
    })).toEqual({
      id: "product-1", description: "Preserved description", brand_id: "brand-1",
      subcategory_ids: ["sub-1"], attribute_ids: ["attribute-1"], user_type_ids: ["audience-1"],
    });
  });
});
