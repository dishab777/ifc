import { describe, expect, it } from "vitest";
import { approvalFailed, approvalSucceeded, duplicateConflict, rejectionState, restoredState } from "../lib/candidate-approval-state";

describe("candidate approval persistence", () => {
  it("records created and updated approvals only with their actor and timestamp", () => {
    expect(approvalSucceeded("created", "user-1", "2026-12-17T00:00:00.000Z", "product-1")).toMatchObject({
      review_status: "approved", workflow_status: "approved", approval_outcome: "created",
      approved_by: "user-1", approved_at: "2026-12-17T00:00:00.000Z", last_error: null,
    });
    expect(approvalSucceeded("updated", "user-1", "now", "product-1").approval_outcome).toBe("updated");
  });

  it("retains a useful reason for duplicate and failed approvals", () => {
    expect(duplicateConflict("Product code already exists")).toEqual({
      workflow_status: "needs_correction", approval_outcome: "duplicate_conflict", last_error: "Product code already exists",
    });
    expect(approvalFailed("Image unavailable")).toEqual({
      workflow_status: "needs_correction", approval_outcome: "failed", last_error: "Image unavailable",
    });
  });

  it("records rejection metadata and clears it only on restoration", () => {
    expect(rejectionState("user-2", "now")).toMatchObject({
      review_status: "rejected", workflow_status: "rejected", rejected_by: "user-2", rejected_at: "now",
    });
    expect(restoredState()).toEqual({
      review_status: "needs_review", workflow_status: "draft", rejected_at: null, rejected_by: null, last_error: null,
    });
  });
});
