-- Candidate taxonomy and private asset staging. Execute only after 002-006.
alter table catalogue_product_candidates add column if not exists category_id uuid references categories(id) on delete set null;
alter table catalogue_product_candidates add column if not exists department_id uuid references departments(id) on delete set null;
alter table catalogue_product_candidates add column if not exists brand_id uuid references brands(id) on delete set null;
alter table catalogue_product_candidates add column if not exists candidate_image_path text;

create table if not exists catalogue_candidate_subcategories (
  candidate_id uuid not null references catalogue_product_candidates(id) on delete cascade,
  subcategory_id uuid not null references subcategories(id) on delete restrict,
  primary key(candidate_id,subcategory_id)
);
create table if not exists catalogue_candidate_attributes (
  candidate_id uuid not null references catalogue_product_candidates(id) on delete cascade,
  taxonomy_attribute_id uuid not null references taxonomy_attributes(id) on delete restrict,
  primary key(candidate_id,taxonomy_attribute_id)
);
create index if not exists candidate_category_idx on catalogue_product_candidates(category_id);
create index if not exists candidate_department_idx on catalogue_product_candidates(department_id);
create index if not exists candidate_brand_idx on catalogue_product_candidates(brand_id);
alter table catalogue_candidate_subcategories enable row level security;
alter table catalogue_candidate_attributes enable row level security;
create policy "admin candidate subcategories" on catalogue_candidate_subcategories for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
create policy "admin candidate attributes" on catalogue_candidate_attributes for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
