type ProductRelation = { subcategory_id?: string; taxonomy_attribute_id?: string; taxonomy_attributes?: { kind?: string | null } | null };

export function productEditorInitialState(product: Record<string, unknown>) {
  const subcategories = Array.isArray(product.product_subcategories) ? product.product_subcategories as ProductRelation[] : [];
  const attributes = Array.isArray(product.product_taxonomy_attributes) ? product.product_taxonomy_attributes as ProductRelation[] : [];
  const fields = { ...product };
  delete fields.product_subcategories;
  delete fields.product_taxonomy_attributes;
  return {
    ...fields,
    subcategory_ids: subcategories.flatMap(item => item.subcategory_id ? [item.subcategory_id] : []),
    attribute_ids: attributes.flatMap(item => item.taxonomy_attributes?.kind === "attribute" && item.taxonomy_attribute_id ? [item.taxonomy_attribute_id] : []),
    user_type_ids: attributes.flatMap(item => item.taxonomy_attributes?.kind === "user_type" && item.taxonomy_attribute_id ? [item.taxonomy_attribute_id] : []),
  };
}
