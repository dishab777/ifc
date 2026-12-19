export type TaxonomyOption = { id: string; department_id?: string | null; category_id?: string | null };

/** Keeps the established department → category → optional subcategory chain intact. */
export function categoryBelongsToPrimary(category: TaxonomyOption | undefined, primaryId?: string | null) {
  return !category || !primaryId || !category.department_id || category.department_id === primaryId;
}

export function secondaryCategoriesForPrimary<T extends TaxonomyOption>(categories: T[], primaryId?: string | null) {
  return primaryId ? categories.filter((category) => category.department_id === primaryId) : categories;
}

export function retainCompatibleSubcategories<T extends TaxonomyOption>(subcategories: T[], secondaryId?: string | null) {
  return secondaryId ? subcategories.filter((subcategory) => subcategory.category_id === secondaryId) : [];
}
