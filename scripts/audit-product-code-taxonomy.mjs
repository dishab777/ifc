import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
}

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const pageSize = 1000;
async function all(table, columns) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const result = await db.from(table).select(columns).range(offset, offset + pageSize - 1);
    if (result.error) throw result.error;
    rows.push(...result.data);
    if (result.data.length < pageSize) return rows;
  }
}

const [departments, categories, products] = await Promise.all([
  all("departments", "id,name,slug,is_published,is_archived"),
  all("categories", "id,name,slug,department_id,is_published"),
  all("products", "id,product_code,product_name,department_id,category_id,is_archived"),
]);
const departmentById = new Map(departments.map((row) => [row.id, row]));
const categoryById = new Map(categories.map((row) => [row.id, row]));
const rows = products.map((product) => ({
  id: product.id, code: product.product_code, name: product.product_name, archived: product.is_archived,
  primary: departmentById.get(product.department_id)?.name || null,
  secondary: categoryById.get(product.category_id)?.name || null,
  categoryDepartment: categoryById.get(product.category_id)?.department_id || null,
  hierarchyValid: !!product.department_id && !!product.category_id && departmentById.get(product.department_id) && categoryById.get(product.category_id)?.department_id === product.department_id,
}));
const audit = {
  departments: departments.map((department) => ({ ...department, categories: categories.filter((category) => category.department_id === department.id).map(({ id, name, slug, is_published }) => ({ id, name, slug, is_published })) })),
  products: rows,
  summary: {
    total: rows.length,
    active: rows.filter((row) => !row.archived).length,
    archived: rows.filter((row) => row.archived).length,
    invalidHierarchy: rows.filter((row) => !row.hierarchyValid).length,
    unassignedPrimary: rows.filter((row) => !row.primary).length,
    unassignedSecondary: rows.filter((row) => !row.secondary).length,
  },
};
fs.mkdirSync("outputs", { recursive: true });
fs.writeFileSync("outputs/product-code-taxonomy-audit.json", JSON.stringify(audit, null, 2));
console.log(JSON.stringify(audit.summary, null, 2));
