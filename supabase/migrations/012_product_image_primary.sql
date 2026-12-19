-- Existing lowest sort_order image is the deterministic fallback; this adds an explicit primary marker.
alter table product_images add column if not exists is_primary boolean not null default false;
with ranked as (select id, row_number() over (partition by product_id order by sort_order asc, id asc) as position from product_images)
update product_images image set is_primary=true from ranked where image.id=ranked.id and ranked.position=1 and not image.is_primary;
create unique index if not exists product_images_one_primary_idx on product_images(product_id) where is_primary;
create index if not exists product_images_display_idx on product_images(product_id,is_primary desc,sort_order asc,id asc);
