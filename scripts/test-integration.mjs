import { createClient } from "@supabase/supabase-js";

const required = ["IFC_INTEGRATION_TEST", "SUPABASE_TEST_URL", "SUPABASE_TEST_ANON_KEY", "SUPABASE_TEST_SERVICE_ROLE_KEY"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Integration tests were not run: missing ${missing.join(", ")}.`);
  console.error("Use docs/local-supabase-testing.md to start the isolated local stack. This command never falls back to production.");
  process.exit(1);
}
if (process.env.IFC_INTEGRATION_TEST !== "1") throw new Error("Set IFC_INTEGRATION_TEST=1 to acknowledge disposable local-test usage.");
const url = new URL(process.env.SUPABASE_TEST_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("Refusing to run integration checks against a non-local Supabase URL.");

const admin = createClient(process.env.SUPABASE_TEST_URL, process.env.SUPABASE_TEST_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const tables = ["products", "catalogue_imports", "catalogue_product_candidates", "admin_profiles", "admin_audit_log"];
for (const table of tables) {
  const { error } = await admin.from(table).select("id", { head: true, count: "exact" }).limit(1);
  if (error) throw new Error(`Local migration check failed for ${table}: ${error.message}`);
}
const buckets = await admin.storage.listBuckets();
if (buckets.error) throw new Error(`Local storage check failed: ${buckets.error.message}`);
for (const name of ["catalogue-originals", "catalogue-images"]) {
  if (!buckets.data.some((bucket) => bucket.name === name)) throw new Error(`Required local test bucket is missing: ${name}`);
}
console.log("Local Supabase migration and storage smoke checks passed.");
