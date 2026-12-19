-- Customer enquiry persistence. Review and apply manually after migrations 001-009.
create table if not exists enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check(char_length(customer_name) between 2 and 160),
  email text,
  phone text,
  company_name text,
  subject text,
  product_interest text,
  quantity_required integer check(quantity_required is null or quantity_required > 0),
  message text not null check(char_length(message) between 2 and 5000),
  source text not null default 'contact_form' check(source in ('contact_form','whatsapp')),
  status text not null default 'new' check(status in ('new','in_progress','responded','closed')),
  admin_notes text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enquiries_status_created_idx on enquiries(status,created_at desc);
create index if not exists enquiries_search_idx on enquiries using gin((coalesce(customer_name,'')||' '||coalesce(email,'')||' '||coalesce(phone,'')||' '||coalesce(subject,'')||' '||coalesce(product_interest,'')) gin_trgm_ops);
alter table enquiries enable row level security;
create policy "admin enquiry read" on enquiries for select using(exists(select 1 from admin_profiles where id=auth.uid()));
create policy "admin enquiry update" on enquiries for update using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor'))) with check(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
