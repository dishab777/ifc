export type FieldChange = { field: string; before: unknown; after: unknown; changed: boolean };

const normalise = (value: unknown) => value === "" || value === undefined ? null : value;

export function productUpdateChanges(candidate: any, product: any): FieldChange[] {
  const fields: Array<[string, unknown, unknown]> = [
    ["Product code", product.product_code, candidate.product_code],
    ["Product name", product.product_name, candidate.product_name],
    ["Description", product.description, candidate.description],
    ["MOQ", product.moq, candidate.moq],
    ["Corporate price", product.corporate_price, candidate.standard_price],
    ["Primary category", product.department_id, candidate.department_id],
    ["Secondary category", product.category_id, candidate.category_id],
    ["Brand", product.brand_id, candidate.brand_id],
  ];
  return fields.map(([field, before, after]) => ({
    field,
    before: normalise(before),
    after: normalise(after),
    changed: String(normalise(before) ?? "") !== String(normalise(after) ?? ""),
  }));
}

export const sameIds = (left: string[], right: string[]) =>
  left.length === right.length && left.every((id) => right.includes(id));
