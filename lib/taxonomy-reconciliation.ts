export const taxonomyReconciliationStatuses = [
  "pending",
  "in_progress",
  "ready_for_approval",
  "needs_clarification",
] as const;

export type TaxonomyReconciliationStatus = (typeof taxonomyReconciliationStatuses)[number];

export function canChangeOwnerConfirmation(role: "owner" | "editor" | "viewer", included: boolean) {
  return !included || role === "owner";
}
