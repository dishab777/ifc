# Inventory and product images

Inventory has four independent states: `unknown`, `available`, `low_stock`, and `out_of_stock`. It never changes publication, archival, or public-price visibility. Owners and editors use `/admin/inventory` to preview and explicitly confirm bulk updates; viewers are rejected by the server API.

Product images remain public only in `catalogue-images`; originals remain private in `catalogue-originals`. Migration `012_product_image_primary.sql` adds one explicit primary image per product. The editor's selected primary is placed first in deterministic display order, which is the existing catalogue and PDF fallback. Removing a primary selects the lowest ordered remaining image.

## Owner migration checklist

`011_inventory_controls.sql` and `012_product_image_primary.sql` are additive and **not applied to production**. Apply them only after approval through the normal Supabase migration process, after migration 010. Then verify an owner/editor inventory update and product-image reorder in a non-production environment first.
