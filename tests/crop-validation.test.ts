import { describe, expect, it } from "vitest";
import { cropIsValid } from "../lib/crop-validation";

describe("candidate PDF crop validation", () => {
  it("rejects empty, tiny, and full-page crop selections", () => {
    expect(cropIsValid(0, 200, 1000, 1000)).toBe(false);
    expect(cropIsValid(47, 100, 1000, 1000)).toBe(false);
    expect(cropIsValid(1000, 1000, 1000, 1000)).toBe(false);
  });
  it("accepts a product-sized crop", () => expect(cropIsValid(240, 320, 1000, 1000)).toBe(true));
});
