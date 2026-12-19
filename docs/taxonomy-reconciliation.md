# Taxonomy reconciliation and owner approval

> Superseded for customer-facing taxonomy by the owner-defined three-primary
> taxonomy in migration `20261219163450_owner_defined_taxonomy_staging.sql`.
> The six-primary proposal below is historical only and must not be applied.

This is a read-only production-data review. It does **not** create primary
categories, change category parents, or update any product.

Reviewed: 2026-12-19

## Current verified records

- Products: 446
- Primary categories: 0
- Secondary categories: 9
- Products with a secondary category: 446
- Products with a direct primary-category assignment: 0
- Optional internal product subcategories: 0

Every currently published product belongs to exactly one of the secondary
categories below. No duplicate product codes or uncategorised product records
were found in this review.

## Proposed customer-facing hierarchy

| Proposed primary category | Existing secondary category | Products affected | Confidence | Reason |
| --- | --- | ---: | --- | --- |
| Corporate Gifts | Corporate Gift Sets | 84 | High | This is an explicitly named gift-set range (CGS products). |
| Branded Everyday Essentials | Metal Keychain | 28 | Medium | A compact branded accessory range; the primary merchandising name needs owner confirmation. |
| Branded Everyday Essentials | Metal Pen | 30 | Medium | A branded writing-instrument range; paired with keychains as everyday branded items. |
| Desk & Workspace | Desk Organizers | 12 | High | The product type is explicit in source names and descriptions (DO products). |
| Desk & Workspace | Table Clocks | 51 | Medium | The products are table/desk timepieces (TC products); the owner should confirm whether they belong with desk items or display items. |
| Home & Office Display | Wall Clocks | 59 | Medium | Wall-mounted timepieces are display-oriented (WC products). |
| Home & Office Display | Photo Frames | 16 | Medium | Photo frames are home/office display items (PF products). |
| Awards & Recognition | Trophies & Awards | 143 | High | The source category and product descriptions explicitly identify trophies and awards (TR products). |
| Personal Accessories | Wrist Watches | 23 | High | The product type is explicit in source names and descriptions (WW products). |

The proposed grouping covers all 446 existing products. Product relationships
are preserved: each product remains in its current secondary category.

## Exact production change preview — not applied

If approved, the authorised update consists only of:

1. Create six primary-category records: `Corporate Gifts`, `Branded Everyday
   Essentials`, `Desk & Workspace`, `Home & Office Display`, `Awards &
   Recognition`, and `Personal Accessories`.
2. Set the `department_id` parent on the nine existing secondary categories as
   shown above. No category ID, slug, visibility state, or display order is
   replaced.
3. Set `products.department_id` for all 446 products from the primary category
   of their already assigned secondary category. This makes existing public
   `?primary=` filtering and hierarchy-aware PDF export work without changing
   a product's code, name, price, stock, publication, image, or secondary
   category.

No products, categories, images, prices, inventory records, or private source
files would be deleted or duplicated. No schema migration is needed.

## Owner decision required

The following 184 products are in medium-confidence groups and must remain
unassigned to a primary category until the owner confirms the customer-facing
merchandising names:

- 28 Metal Keychain products
- 30 Metal Pen products
- 51 Table Clock products
- 59 Wall Clock products
- 16 Photo Frame products

There are no product-level conflicts in the remaining high-confidence groups.
The owner can approve all six proposed primary categories, approve only the
high-confidence groups, or rename/reassign any of the five medium-confidence
secondary categories before applying the change.

## Admin approval workflow

The existing admin workflow is intentionally used instead of a bulk automatic
write:

1. Open **Admin → Primary categories** and create/confirm the approved primary
   categories.
2. Open **Admin → Secondary categories**. Review the visible product counts,
   search a category, select its approved parent, and save one explicit change
   at a time.
3. Confirm that each primary category has the expected secondary-category and
   product count before publishing it.
4. After the owner approves the full table above, run the controlled product
   primary-category backfill and verify the public catalogue and PDF filters.

The UI prevents a secondary category from referencing a nonexistent primary
category. It leaves unassigned categories visible for review and does not show
empty primary categories on the public website.
