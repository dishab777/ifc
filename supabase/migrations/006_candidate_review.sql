alter table catalogue_product_candidates add column if not exists moq integer;
alter table catalogue_product_candidates add column if not exists admin_notes text;
alter table catalogue_product_candidates add column if not exists approved_product_id uuid references products(id);
create index if not exists candidates_code_idx on catalogue_product_candidates(product_code);
