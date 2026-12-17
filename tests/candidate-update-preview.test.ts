import { describe, expect, it } from "vitest";
import { productUpdateChanges, sameIds } from "../lib/candidate-update-preview";

describe("candidate update preview", () => {
  it("shows only actual product differences", () => {
    const changes = productUpdateChanges(
      { product_code: "PN-01", product_name: "New name", moq: 10, standard_price: 99, description: null },
      { product_code: "PN-01", product_name: "Old name", moq: 10, corporate_price: 90, description: "" },
    );
    expect(changes.find((change) => change.field === "Product code")?.changed).toBe(false);
    expect(changes.find((change) => change.field === "Product name")?.changed).toBe(true);
    expect(changes.find((change) => change.field === "Corporate price")?.changed).toBe(true);
    expect(changes.find((change) => change.field === "Description")?.changed).toBe(false);
  });

  it("compares taxonomy ids independently of their order", () => {
    expect(sameIds(["a", "b"], ["b", "a"])).toBe(true);
    expect(sameIds(["a"], ["a", "b"])).toBe(false);
  });
});
