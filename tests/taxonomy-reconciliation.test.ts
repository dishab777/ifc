import { describe, expect, it } from "vitest";
import { canChangeOwnerConfirmation, taxonomyReconciliationStatuses } from "../lib/taxonomy-reconciliation";

describe("taxonomy reconciliation workflow", () => {
  it("uses the four supported review statuses", () => {
    expect(taxonomyReconciliationStatuses).toEqual([
      "pending",
      "in_progress",
      "ready_for_approval",
      "needs_clarification",
    ]);
  });

  it("reserves all owner-confirmation changes for owners", () => {
    expect(canChangeOwnerConfirmation("owner", true)).toBe(true);
    expect(canChangeOwnerConfirmation("editor", true)).toBe(false);
    expect(canChangeOwnerConfirmation("viewer", true)).toBe(false);
    expect(canChangeOwnerConfirmation("editor", false)).toBe(true);
  });
});
