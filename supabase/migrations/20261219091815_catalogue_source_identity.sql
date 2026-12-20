-- Printed catalogue serials are source-scoped identifiers, never global product IDs.
alter table catalogue_imports add column if not exists source_identity text;
alter table catalogue_product_candidates add column if not exists printed_serial text;
alter table catalogue_product_candidates add column if not exists specifications jsonb not null default '{}'::jsonb;
alter table catalogue_product_candidates add column if not exists source_identity text;
alter table products add column if not exists source_catalogue_identity text;
alter table products add column if not exists source_serial text;
alter table products add column if not exists specifications jsonb not null default '{}'::jsonb;

create unique index if not exists catalogue_imports_source_identity_key
  on catalogue_imports(source_identity) where source_identity is not null;
create unique index if not exists candidate_import_printed_serial_key
  on catalogue_product_candidates(import_id, printed_serial) where printed_serial is not null;
create unique index if not exists products_source_catalogue_serial_key
  on products(source_catalogue_identity, category_id, source_serial)
  where source_catalogue_identity is not null and category_id is not null and source_serial is not null;

create index if not exists products_source_serial_lookup_idx
  on products(source_serial, category_id) where source_serial is not null;
