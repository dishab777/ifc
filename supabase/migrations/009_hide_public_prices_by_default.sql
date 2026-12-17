-- Preserve all stored prices while disabling public display for existing and future products.
alter table products alter column show_price set default false;
update products set show_price = false where show_price is distinct from false;
