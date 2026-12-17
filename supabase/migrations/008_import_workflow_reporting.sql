-- Additive import workflow and reporting fields. Run after migrations 001-007.
alter table catalogue_product_candidates add column if not exists workflow_status text not null default 'draft' check(workflow_status in ('draft','needs_correction','ready','approved','rejected'));
alter table catalogue_product_candidates add column if not exists approval_outcome text check(approval_outcome in ('created','updated','duplicate_conflict','failed'));
alter table catalogue_product_candidates add column if not exists approved_at timestamptz;
alter table catalogue_product_candidates add column if not exists approved_by uuid references auth.users(id) on delete set null;
alter table catalogue_product_candidates add column if not exists rejected_at timestamptz;
alter table catalogue_product_candidates add column if not exists rejected_by uuid references auth.users(id) on delete set null;
alter table catalogue_product_candidates add column if not exists last_error text;
alter table catalogue_imports add column if not exists processing_status text not null default 'uploaded' check(processing_status in ('uploaded','processing','review','completed','failed','cancelled'));
alter table catalogue_imports add column if not exists processed_pages integer not null default 0;
alter table catalogue_imports add column if not exists failed_pages integer not null default 0;
alter table catalogue_imports add column if not exists completed_at timestamptz;
create index if not exists candidate_import_workflow_idx on catalogue_product_candidates(import_id,workflow_status);
create index if not exists candidate_outcome_idx on catalogue_product_candidates(import_id,approval_outcome);
