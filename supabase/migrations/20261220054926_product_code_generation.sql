-- Centralized hierarchical product-code configuration and atomic reservations.
-- This migration deliberately does not renumber existing products. Bulk migration
-- is an owner-confirmed operation after the generated preview is reviewed.

alter table public.departments add column if not exists product_code_prefix text;
alter table public.categories add column if not exists product_code_prefix text;

alter table public.departments add constraint departments_product_code_prefix_format
  check (product_code_prefix is null or product_code_prefix ~ '^[A-Z]{2,3}$');
alter table public.categories add constraint categories_product_code_prefix_format
  check (product_code_prefix is null or product_code_prefix ~ '^[A-Z]{2,3}$');

create unique index if not exists departments_product_code_prefix_unique
  on public.departments (product_code_prefix) where product_code_prefix is not null;
create unique index if not exists categories_department_product_code_prefix_unique
  on public.categories (department_id, product_code_prefix)
  where department_id is not null and product_code_prefix is not null;

create table if not exists public.product_code_sequences (
  category_id uuid primary key references public.categories(id) on delete restrict,
  next_number bigint not null default 1 check (next_number > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_code_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  previous_code text,
  generated_code text not null,
  reason text not null check (reason in ('created', 'category_changed', 'owner_override', 'bulk_migration')),
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);
create index if not exists product_code_history_product_idx on public.product_code_history(product_id, created_at desc);

alter table public.product_code_sequences enable row level security;
alter table public.product_code_history enable row level security;
revoke all on public.product_code_sequences from anon, authenticated;
revoke all on public.product_code_history from anon, authenticated;
grant select on public.product_code_history to authenticated;
create policy "admins read product-code history" on public.product_code_history for select to authenticated
  using (exists (select 1 from public.admin_profiles where id = (select auth.uid()) and role in ('owner', 'editor')));

-- Reserve the next number under a row lock. The number is never reused if a later
-- insert fails, which keeps historic codes unique and makes retries safe.
create or replace function public.reserve_generated_product_code(
  p_department_id uuid,
  p_category_id uuid
)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  primary_prefix text;
  secondary_prefix text;
  allocated_number bigint;
begin
  select d.product_code_prefix, c.product_code_prefix
    into primary_prefix, secondary_prefix
  from public.departments d
  join public.categories c on c.id = p_category_id and c.department_id = d.id
  where d.id = p_department_id
    and not d.is_archived
    and d.is_published
    and c.is_published;

  if primary_prefix is null or secondary_prefix is null then
    raise exception 'A valid primary/secondary hierarchy with configured code prefixes is required';
  end if;

  insert into public.product_code_sequences(category_id, next_number)
  values (p_category_id, 2)
  on conflict (category_id) do update
    set next_number = public.product_code_sequences.next_number + 1,
        updated_at = now()
  returning next_number - 1 into allocated_number;

  return primary_prefix || '-' || secondary_prefix || '-' || lpad(allocated_number::text, 2, '0');
end;
$$;

revoke all on function public.reserve_generated_product_code(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_generated_product_code(uuid, uuid) to service_role;

-- Prefixes only for categories already in the verified, owner-defined hierarchy.
update public.departments set product_code_prefix = values_map.prefix
from (values
  ('corporate-gift', 'CG'),
  ('awards-trophies', 'AT'),
  ('office-stationery', 'OS')
) as values_map(slug, prefix)
where departments.slug = values_map.slug;

update public.categories set product_code_prefix = values_map.prefix
from (values
  ('corporate-gift', 'notebooks', 'NO'), ('corporate-gift', 'premium-pens', 'PP'),
  ('corporate-gift', 'tshirts', 'TS'), ('corporate-gift', 'caps', 'CA'),
  ('corporate-gift', 'jackets', 'JA'), ('corporate-gift', 'keychains', 'KC'),
  ('corporate-gift', 'promotional-pens', 'PR'), ('corporate-gift', 'mobile-stand-mouse-pad', 'MM'),
  ('corporate-gift', 'coasters-fridge-magnets', 'CM'), ('corporate-gift', 'table-clocks-desk-organiser', 'TD'),
  ('corporate-gift', 'wall-clock', 'WC'), ('corporate-gift', 'wrist-watch', 'WW'),
  ('corporate-gift', 'photo-frame', 'PF'), ('corporate-gift', 'paper-weight', 'PW'),
  ('corporate-gift', 'bags', 'BA'), ('corporate-gift', 'drinkware', 'DR'),
  ('corporate-gift', 'shirts', 'SH'), ('corporate-gift', 'combos-gift-sets', 'GS'),
  ('corporate-gift', 'tech-innovative', 'TI'), ('corporate-gift', 'utility-household', 'UH'),
  ('corporate-gift', 'calendars', 'CL'), ('corporate-gift', 'card-holders', 'CH'),
  ('corporate-gift', 'lifestyle-products', 'LP'),
  ('awards-trophies', 'economic-trophy-abs', 'EA'), ('awards-trophies', 'small-medium-cups-awards', 'SM'),
  ('awards-trophies', 'diamond-awards', 'DA'), ('awards-trophies', 'big-cups-awards', 'BA'),
  ('awards-trophies', 'jumbo-cups', 'JC'), ('awards-trophies', 'metal-cups', 'MC'),
  ('awards-trophies', 'metal-awards', 'MA'), ('awards-trophies', 'acrylic-awards', 'AA'),
  ('awards-trophies', 'wooden-mirror-awards', 'WM'), ('awards-trophies', 'jewellery-gloss-with-frame-foil', 'JG'),
  ('awards-trophies', 'wooden-laser-glossy', 'WL'), ('awards-trophies', 'cricket', 'CR'),
  ('awards-trophies', 'football', 'FB'), ('awards-trophies', 'badminton', 'BD'),
  ('awards-trophies', 'pickleball', 'PB'), ('awards-trophies', 'other-sports', 'SP'),
  ('awards-trophies', 'plate-awards', 'PA'), ('awards-trophies', 'retirement-awards', 'RA'),
  ('awards-trophies', 'crystal-awards', 'CY')
) as values_map(primary_slug, secondary_slug, prefix)
join public.departments d on d.slug = values_map.primary_slug
where categories.department_id = d.id and categories.slug = values_map.secondary_slug;
