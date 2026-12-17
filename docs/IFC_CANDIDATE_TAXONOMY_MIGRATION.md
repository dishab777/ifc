# Candidate taxonomy and image-staging migration

Do **not** run this migration until it has been reviewed and backed up. It is additive and does not alter or remove existing product rows.

## Required order

Apply migrations `002_admin_portal_security.sql` through `007_candidate_taxonomy_assets.sql` first. Then run `008_import_workflow_reporting.sql` in the Supabase SQL Editor.

`007` adds nullable category, department and brand references to review candidates; two join tables for candidate subcategories and attributes/user types; and a private-storage path field for an unapproved candidate image. It does not make assets public or change existing `product_images`.

## Verify

Run this after applying it:

```sql
select column_name from information_schema.columns
where table_name = 'catalogue_product_candidates'
  and column_name in ('category_id', 'department_id', 'brand_id', 'candidate_image_path');

select tablename from pg_tables
where schemaname = 'public'
  and tablename in ('catalogue_candidate_subcategories', 'catalogue_candidate_attributes');
```

Candidate files must be uploaded server-side to the existing private `catalogue-originals` bucket. Only the approval action may copy a reviewed asset to public `catalogue-images` and create its `product_images` record.

## Import workflow reporting (migration 008)

Migration `008_import_workflow_reporting.sql` is additive. It stores explicit candidate workflow states, approval outcomes, actors, timestamps and errors, plus page-processing fields on imports. It does not modify existing products, images, prices or taxonomy records. Before applying, back up the project in Supabase Dashboard → Project Settings → Database → Backups. In SQL Editor, paste the complete migration file and select **Run**. Verify with:

```sql
select workflow_status, approval_outcome, count(*)
from catalogue_product_candidates
group by workflow_status, approval_outcome;

select processing_status, processed_pages, failed_pages
from catalogue_imports
order by created_at desc;
```
