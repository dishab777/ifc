-- Owner-defined taxonomy. This migration is additive and deliberately does not
-- reassign products; owners review every proposed product move separately.
insert into departments (name, slug, description, display_order, is_published, is_archived)
values
  ('Corporate Gift', 'corporate-gift', 'Owner-defined corporate gifting catalogue.', 10, true, false),
  ('Awards & Trophies', 'awards-trophies', 'Owner-defined awards and trophies catalogue.', 20, true, false),
  ('Office Stationery', 'office-stationery', 'Owner-defined office stationery catalogue.', 30, true, false)
on conflict (name) do nothing;

with requested(primary_slug, name, slug, display_order) as (
  values
    ('corporate-gift','Notebooks','notebooks',10),
    ('corporate-gift','Premium Pens','premium-pens',20),
    ('corporate-gift','Tshirts','tshirts',30),
    ('corporate-gift','Caps','caps',40),
    ('corporate-gift','Jackets','jackets',50),
    ('corporate-gift','Keychains','keychains',60),
    ('corporate-gift','Promotional Pens','promotional-pens',70),
    ('corporate-gift','Mobile Stand & Mouse Pad','mobile-stand-mouse-pad',80),
    ('corporate-gift','Coasters & Fridge Magnets','coasters-fridge-magnets',90),
    ('corporate-gift','Table Clocks & Desk Organiser','table-clocks-desk-organiser',100),
    ('corporate-gift','Wall.Clock','wall-clock',110),
    ('corporate-gift','Wrist Watch','wrist-watch',120),
    ('corporate-gift','Photo Frame','photo-frame',130),
    ('corporate-gift','Paper Weight','paper-weight',140),
    ('corporate-gift','Bags','bags',150),
    ('corporate-gift','Drinkware','drinkware',160),
    ('corporate-gift','Shirts','shirts',170),
    ('corporate-gift','Combos & Gift Sets','combos-gift-sets',180),
    ('corporate-gift','Tech & innovative','tech-innovative',190),
    ('corporate-gift','Utility & Household','utility-household',200),
    ('corporate-gift','Calendars','calendars',210),
    ('corporate-gift','Card Holders','card-holders',220),
    ('corporate-gift','Lifestyle Products','lifestyle-products',230),
    ('awards-trophies','Economic Trophy - ABS','economic-trophy-abs',10),
    ('awards-trophies','Small & Medium Cups & Awards','small-medium-cups-awards',20),
    ('awards-trophies','Diamond Awards','diamond-awards',30),
    ('awards-trophies','Big Cups & Awards','big-cups-awards',40),
    ('awards-trophies','Jumbo Cups','jumbo-cups',50),
    ('awards-trophies','Metal Cups','metal-cups',60),
    ('awards-trophies','Metal Awards','metal-awards',70),
    ('awards-trophies','Acrylic Awards','acrylic-awards',80),
    ('awards-trophies','Wooden Mirror Awards','wooden-mirror-awards',90),
    ('awards-trophies','Jewellery Gloss With Frame & Foil','jewellery-gloss-with-frame-foil',100),
    ('awards-trophies','Wooden Laser Glossy','wooden-laser-glossy',110),
    ('awards-trophies','Cricket','cricket',120),
    ('awards-trophies','Football','football',130),
    ('awards-trophies','Badminton','badminton',140),
    ('awards-trophies','Pickleball','pickleball',150),
    ('awards-trophies','Other Sports','other-sports',160),
    ('awards-trophies','Plate Awards','plate-awards',170),
    ('awards-trophies','Retirement Awards','retirement-awards',180),
    ('awards-trophies','Crystal Awards','crystal-awards',190)
)
insert into categories (name, slug, department_id, display_order, is_published, is_featured)
select requested.name, requested.slug, departments.id, requested.display_order, true, false
from requested join departments on departments.slug = requested.primary_slug
on conflict (name) do nothing;

-- Only owner-defined secondary categories receive a parent. Legacy categories
-- and their 446 product relationships are intentionally left untouched.
with requested(primary_slug, slug) as (
  values
    ('corporate-gift','notebooks'),('corporate-gift','premium-pens'),('corporate-gift','tshirts'),('corporate-gift','caps'),('corporate-gift','jackets'),('corporate-gift','keychains'),('corporate-gift','promotional-pens'),('corporate-gift','mobile-stand-mouse-pad'),('corporate-gift','coasters-fridge-magnets'),('corporate-gift','table-clocks-desk-organiser'),('corporate-gift','wall-clock'),('corporate-gift','wrist-watch'),('corporate-gift','photo-frame'),('corporate-gift','paper-weight'),('corporate-gift','bags'),('corporate-gift','drinkware'),('corporate-gift','shirts'),('corporate-gift','combos-gift-sets'),('corporate-gift','tech-innovative'),('corporate-gift','utility-household'),('corporate-gift','calendars'),('corporate-gift','card-holders'),('corporate-gift','lifestyle-products'),
    ('awards-trophies','economic-trophy-abs'),('awards-trophies','small-medium-cups-awards'),('awards-trophies','diamond-awards'),('awards-trophies','big-cups-awards'),('awards-trophies','jumbo-cups'),('awards-trophies','metal-cups'),('awards-trophies','metal-awards'),('awards-trophies','acrylic-awards'),('awards-trophies','wooden-mirror-awards'),('awards-trophies','jewellery-gloss-with-frame-foil'),('awards-trophies','wooden-laser-glossy'),('awards-trophies','cricket'),('awards-trophies','football'),('awards-trophies','badminton'),('awards-trophies','pickleball'),('awards-trophies','other-sports'),('awards-trophies','plate-awards'),('awards-trophies','retirement-awards'),('awards-trophies','crystal-awards')
)
update categories set department_id = departments.id
from requested join departments on departments.slug = requested.primary_slug
where categories.slug = requested.slug;

create table if not exists taxonomy_reconciliation_items (
  product_id uuid primary key references products(id) on delete restrict,
  source_category_id uuid references categories(id) on delete set null,
  proposed_department_id uuid references departments(id) on delete set null,
  proposed_category_id uuid references categories(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','in_progress','ready_for_approval','needs_clarification')),
  owner_confirmed boolean not null default false,
  notes text,
  updated_at timestamptz not null default now(),
  constraint reconciliation_target_requires_hierarchy check (
    (proposed_department_id is null and proposed_category_id is null) or
    (proposed_department_id is not null and proposed_category_id is not null)
  )
);

insert into taxonomy_reconciliation_items (product_id, source_category_id)
select id, category_id from products
on conflict (product_id) do nothing;

create index if not exists reconciliation_status_idx on taxonomy_reconciliation_items(status, owner_confirmed);
create index if not exists reconciliation_target_idx on taxonomy_reconciliation_items(proposed_department_id, proposed_category_id);
create index if not exists reconciliation_updated_idx on taxonomy_reconciliation_items(updated_at desc);
alter table taxonomy_reconciliation_items enable row level security;
create policy "admin reconciliation items" on taxonomy_reconciliation_items for all
  using (exists(select 1 from admin_profiles where id = auth.uid() and role in ('owner','editor')))
  with check (exists(select 1 from admin_profiles where id = auth.uid() and role in ('owner','editor')));
