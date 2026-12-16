-- Additive import-job history. Requires migrations 002 and 003 first.
create table if not exists catalogue_imports (
  id uuid primary key default gen_random_uuid(), title text not null, edition text, department_id uuid references departments(id), category_id uuid references categories(id),
  description text, default_moq integer not null default 1 check(default_moq>0), page_range text, quality text not null default 'standard',
  original_path text not null, original_filename text not null, file_size bigint not null, page_count integer,
  status text not null default 'review_required' check(status in ('uploaded','processing','review_required','failed','archived')),
  error_message text, created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists catalogue_imports_status_idx on catalogue_imports(status,created_at desc);
alter table catalogue_imports enable row level security;
create policy "admin catalogue imports" on catalogue_imports for all using(exists(select 1 from admin_profiles where id=auth.uid() and role in ('owner','editor')));
