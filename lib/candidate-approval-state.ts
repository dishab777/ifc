export type ApprovalOutcome = "created" | "updated" | "duplicate_conflict" | "failed";

export const approvalSucceeded = (outcome: "created" | "updated", userId: string, at: string, productId: string) => ({
  review_status: "approved" as const,
  workflow_status: "approved" as const,
  approval_outcome: outcome,
  approved_product_id: productId,
  approved_at: at,
  approved_by: userId,
  last_error: null,
});

export const approvalFailed = (message: string) => ({
  workflow_status: "needs_correction" as const,
  approval_outcome: "failed" as const,
  last_error: message,
});

export const duplicateConflict = (message: string) => ({
  workflow_status: "needs_correction" as const,
  approval_outcome: "duplicate_conflict" as const,
  last_error: message,
});

export const rejectionState = (userId: string, at: string) => ({
  review_status: "rejected" as const,
  workflow_status: "rejected" as const,
  rejected_at: at,
  rejected_by: userId,
  last_error: null,
});

export const restoredState = () => ({
  review_status: "needs_review" as const,
  workflow_status: "draft" as const,
  rejected_at: null,
  rejected_by: null,
  last_error: null,
});
