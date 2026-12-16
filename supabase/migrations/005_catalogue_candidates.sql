-- Review-only candidates generated from locally extractable PDF text.
create table if not exists catalogue_product_candidates (
  id uuid primary key default gen_random_uuid(), import_id uuid not null references catalogue_imports(id) on delete cascade,
  source_page integer, product_code text, product_name text, description text,
  standard_price numeric(12,2), without_branding_price numeric(12,2), with_branding_price numeric(12,2),
  confidence numeric(4,3) not null default 0, review_status text not null default 'needs_review' check(review_status in ('needs_review','approved','rejected','duplicate')),
  duplicate_product_id uuid references products(id), validation_errors jsonb not null default '[]'::jsonb, raw_text text, created_at timestamptz not null default now(),
  unique(import_id,source_page,product_code)
);
create index if not exists candidate_import_status_idx on catalogue_product_candidates(import_id,review_status);
alter table catalogue_product_candidates enable row level security;
create policy "admin candidates" on catalogue_product_candidates for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
