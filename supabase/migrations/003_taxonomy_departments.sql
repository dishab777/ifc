-- Additive taxonomy layer. Execute only after migration 002 has been reviewed and applied.
create table if not exists departments (
  id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique,
  description text, icon text, display_order integer not null default 0,
  is_published boolean not null default true, is_archived boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table products add column if not exists department_id uuid references departments(id);
alter table categories add column if not exists department_id uuid references departments(id);
alter table brands add column if not exists description text;
alter table brands add column if not exists is_active boolean not null default true;
alter table brands add column if not exists display_order integer not null default 0;
create table if not exists subcategories (
  id uuid primary key default gen_random_uuid(), category_id uuid not null references categories(id) on delete restrict,
  name text not null, slug text not null, description text, icon text, image_url text,
  display_order integer not null default 0, is_published boolean not null default true,
  is_archived boolean not null default false, created_at timestamptz not null default now(),
  unique(category_id,slug)
);
create table if not exists taxonomy_attributes (
  id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('attribute','user_type')),
  name text not null, slug text not null, display_order integer not null default 0,
  is_active boolean not null default true, created_at timestamptz not null default now(), unique(kind,slug)
);
create table if not exists product_subcategories (product_id uuid references products(id) on delete cascade, subcategory_id uuid references subcategories(id) on delete restrict, primary key(product_id,subcategory_id));
create table if not exists product_taxonomy_attributes (product_id uuid references products(id) on delete cascade, taxonomy_attribute_id uuid references taxonomy_attributes(id) on delete restrict, primary key(product_id,taxonomy_attribute_id));
create index if not exists products_department_idx on products(department_id);
create index if not exists subcategories_category_idx on subcategories(category_id,is_published,display_order);
create index if not exists taxonomy_attributes_kind_idx on taxonomy_attributes(kind,is_active,display_order);
alter table departments enable row level security; alter table subcategories enable row level security; alter table taxonomy_attributes enable row level security; alter table product_subcategories enable row level security; alter table product_taxonomy_attributes enable row level security;
create policy "public published departments" on departments for select using(is_published and not is_archived);
create policy "public published subcategories" on subcategories for select using(is_published and not is_archived);
create policy "admin departments" on departments for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
create policy "admin subcategories" on subcategories for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
create policy "admin taxonomy attributes" on taxonomy_attributes for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
create policy "admin product subcategories" on product_subcategories for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
create policy "admin product taxonomy attributes" on product_taxonomy_attributes for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
