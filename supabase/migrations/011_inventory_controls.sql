-- Additive inventory metadata. Availability is independent of publication and price visibility.
alter table products add column if not exists inventory_status text not null default 'unknown' check (inventory_status in ('unknown','available','low_stock','out_of_stock'));
alter table products add column if not exists low_stock_threshold integer check (low_stock_threshold is null or low_stock_threshold >= 0);
alter table products add column if not exists inventory_notes text;
create index if not exists products_inventory_status_idx on products(inventory_status, is_archived);
