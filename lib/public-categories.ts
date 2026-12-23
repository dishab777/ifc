export type CategoryWithPrimary = { department_id?: string | null };

/** Customer-facing secondary categories must have a primary-category parent. */
export function publicSecondaryCategories<T extends CategoryWithPrimary>(categories: T[]) {
  return categories.filter(category => Boolean(category.department_id));
}
