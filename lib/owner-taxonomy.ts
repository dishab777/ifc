export const OWNER_PRIMARY_CATEGORIES = [
  { name: "Corporate Gift", slug: "corporate-gift" },
  { name: "Awards & Trophies", slug: "awards-trophies" },
  { name: "Office Stationery", slug: "office-stationery" },
] as const;

export const OWNER_SECONDARY_COUNTS = { "corporate-gift": 23, "awards-trophies": 19, "office-stationery": 0 } as const;

export function isOwnerPrimary(input: { name?: string | null; slug?: string | null }) {
  return OWNER_PRIMARY_CATEGORIES.some((item) => item.name === input.name && item.slug === input.slug);
}

export function categoryMatchesPrimary(category: { department_id: string | null }, primaryId: string | null) {
  return Boolean(primaryId && category.department_id === primaryId);
}
