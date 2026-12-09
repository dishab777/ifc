-- Additive admin-portal controls. Review and apply in Supabase SQL Editor before enabling the new portal in production.
alter table products add column if not exists is_published boolean not null default true;
alter table products add column if not exists show_price boolean not null default true;
alter table products add column if not exists short_description text;
alter table products add column if not exists display_order integer not null default 0;
alter table products add column if not exists archived_at timestamptz;

alter table categories add column if not exists short_description text;
alter table categories add column if not exists description text;
alter table categories add column if not exists image_url text;
alter table categories add column if not exists display_order integer not null default 0;
alter table categories add column if not exists is_featured boolean not null default false;
alter table categories add column if not exists is_published boolean not null default true;
alter table categories add column if not exists seo_title text;
alter table categories add column if not exists seo_description text;

create table if not exists site_content (
  key text primary key,
  draft jsonb not null default '{}'::jsonb,
  published jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
create table if not exists admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists products_public_idx on products(is_archived,is_published,display_order,created_at desc);
create index if not exists category_public_idx on categories(is_published,display_order);
create index if not exists audit_log_created_idx on admin_audit_log(created_at desc);

drop view if exists public_products;
create view public_products as
select p.id,p.product_code,p.product_name,p.description,p.short_description,
  case when p.show_price then p.corporate_price else null end as corporate_price,
  case when p.show_price then p.mrp else null end as mrp,
  p.show_price,p.moq,p.stock_quantity,p.ready_stock,p.colours,p.material,p.branding_options,p.branding_area,p.dimensions,p.catalogue_page_url,p.keywords,
  case when p.show_price then p.customer_remarks else null end as customer_remarks,
  p.is_new_arrival,p.is_featured,p.display_order,p.created_at,c.name as category_name,c.slug as category_slug,b.name as brand_name
from products p left join categories c on p.category_id=c.id left join brands b on p.brand_id=b.id
where not p.is_archived and p.is_published and coalesce(c.is_published,true);
grant select on public_products to anon, authenticated;

drop policy if exists "public taxonomy" on categories;
create policy "published taxonomy" on categories for select using(is_published);
drop policy if exists "admin profile self read" on admin_profiles;
create policy "admin profile self read" on admin_profiles for select using(id=auth.uid());
drop policy if exists "admin audit access" on admin_audit_log;
alter table admin_audit_log enable row level security;
create policy "admin audit access" on admin_audit_log for select using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
alter table site_content enable row level security;
drop policy if exists "public published site content" on site_content;
create policy "public published site content" on site_content for select using(true);
