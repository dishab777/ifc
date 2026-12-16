# IFC Admin Portal user guide

## What is ready locally

The portal has protected product and collection management routes, server-side admin checks, audit logging hooks and safe, additive Supabase migrations. It has **not** been deployed and its migrations have **not** been run against production. Do not treat new visibility fields as active until the migration is applied.

## One-time setup

1. In Supabase, open **SQL Editor** and review then execute `supabase/migrations/002_admin_portal_security.sql`.
2. Create the first user in **Authentication → Users → Add user**. Use a strong password or send an invitation; never place credentials in source code.
3. In SQL Editor, assign that user the owner role: `insert into admin_profiles (id, role) values ('AUTH_USER_UUID', 'owner') on conflict (id) do update set role='owner';` Replace only `AUTH_USER_UUID` with the UUID shown in Authentication.
4. In Vercel, add production values for `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and server-only `SUPABASE_SERVICE_ROLE_KEY`. The service-role key must never have a `NEXT_PUBLIC_` prefix.
5. Deploy the reviewed source. Then sign in at `/admin/login`.

The migration is additive: it adds publication, price-visibility, collection-content and audit fields. It also recreates `public_products` so unpublished products and hidden prices are not returned publicly. Test it in a staging Supabase project before production.

## Roles and access

- **Owner (Super Admin):** intended to manage company settings and future administrator accounts.
- **Editor (Admin):** can manage products and collections.
- **Viewer:** cannot use management APIs.

The browser never receives the service-role key. Each admin write sends the logged-in Supabase access token; the server validates the token and role before using its server-only client.

## Daily product workflow

1. Go to **Admin → Products** and choose **Add product**.
2. Enter product name, unique product code, standard price and MOQ. Name, code and non-negative price are required.
3. Optionally select a collection and write the description.
4. Leave **Publish on catalogue** enabled to show the product publicly. Turn it off to retain it as an admin-only draft.
5. Leave **Show price publicly** enabled to show the amount. Turn it off to replace public pricing with the existing enquiry flow; the public SQL view no longer returns the stored price.
6. Save. The portal revalidates the homepage and catalogue paths, so a new deployment is not required for routine product edits.

Use the product table search and collection filter to find an existing item. Select **Edit** to change it. Product codes should normally remain stable because they are unique source identifiers.

Use **Duplicate** to open a pre-filled unpublished draft with a new `-COPY` product code; change the code before saving. Use **Archive** to remove a product from public catalogue access without deleting its record. Archived rows can be restored, which republishes the product. In the editor, current image thumbnails include an explicit **Remove** action; removal deletes the image association and its public storage object only after confirmation.

### Images

In the product editor, choose a JPEG, PNG, or WebP file no larger than 8 MB. A preview appears before saving. Saving uploads the source image privately to `catalogue-originals`, writes a public copy to `catalogue-images`, and links that copy to the saved product. The upload route checks the logged-in administrator role on the server. Existing images are preserved; this first stage adds a new image rather than replacing one. Image replacement/reordering/removal controls remain pending.

## Collection workflow

Open **Admin → Collections**. Add a name, URL slug, description, public visibility, homepage-feature flag and display order. Existing product assignment is managed from the product editor’s Category selector. A hidden collection is excluded from the secure public products view after migration.

## Taxonomy workflow

After migration 003, open **Admin → Taxonomy**. Choose **Attributes**, **User types / industries**, **Subcategories**, or **Brands**; then add or edit a record. Subcategories require a parent category. Use inactive status rather than deleting an item that may already be assigned to products. The first set of suggested values (such as Tech, Utility, Pharma and School) is not pre-seeded automatically, so add only values that match IFC’s approved classification system.

In **Admin → Products**, the editor now loads these values from the database. Pick a department, category and brand; subcategories narrow to the selected category; and attributes/user types permit multiple selections. Save the product to persist the classifications. Existing products can remain unclassified.

## PDF catalogue imports

Open **Admin → Import PDF**. Select a PDF under 15 MB, enter the title and optional edition, choose available catalogue defaults, then select **Store PDF for review**. The system validates the file, counts its pages, stores the original privately in `catalogue-originals`, and records an import job. It does **not** invent product candidates. Automated product text/image extraction and the approval screen require an OCR/text-extraction service to be configured first; this is intentionally marked `review_required`.

## Prices

Open **Admin → Pricing** to search products, select several rows, choose Show/Hide Price or an increase/decrease, review the selected codes and existing values, and confirm the browser prompt. Every completed adjustment creates audit-log entries and revalidates public catalogue pages. Standard catalogue price is supported today. The existing imported branding prices remain source-labelled in product remarks; dedicated normalized “with branding” and “without branding” editors remain pending and should not be altered through raw database edits.

## Website customisation, users and activity

`site_content` and `admin_audit_log` are included in the migration to support these modules. Their complete admin UI, draft/publish workflow, invitation UI, and pricing bulk-edit interface remain pending. Until then, routine website copy should be changed through reviewed source changes, not by editing database rows manually.

## Troubleshooting

- **Login returns to login:** check that the user exists in Supabase Auth and has a matching `admin_profiles` row.
- **Admin page fails after deployment:** verify the three environment variables above, then inspect Vercel Function Logs.
- **Product is missing publicly:** confirm it is not archived, `is_published` is true, its category is published, and the migration is applied.
- **Price should be hidden:** set `show_price` false and confirm the public request uses `public_products`, not `products`.
- **RLS/policy error:** confirm migration 002 completed successfully and no pre-existing policy with the same name prevented creation.
- **Stale page:** product writes revalidate `/` and `/catalogue`; refresh the detail page or add a code-specific revalidation rule before relying on high-traffic caching.

## Information and actions required from the website owner

1. **Initial owner email** (essential): create the account directly in Supabase Auth and assign it `owner`; do not send its password to Codex.
2. **Email delivery configuration** (optional for invitations/reset): configure Supabase Auth SMTP if default emails are insufficient.
3. **Approval to execute migration 002** (essential before using new portal fields): review in a staging project first, then execute via Supabase SQL Editor.
4. **Pricing policy** (essential for next pricing module): confirm whether branded prices should become separate database columns or remain source-labelled JSON with a new normalized price table.
5. **Content approval** (optional): provide approved hero, footer, and collection copy before the CMS draft/publish editor is enabled.

## Production verification checklist

1. Log in at `/admin/login` as owner.
2. Add an unpublished test product; confirm it is absent publicly.
3. Publish it; confirm it appears in `/catalogue`.
4. Hide its price; inspect `/api/catalogue` and confirm the price fields are absent/null.
5. Add a hidden collection and confirm it is not returned publicly.
6. Review `admin_audit_log` in Supabase after each write.
7. Run `npm run typecheck`, `npm test -- --run`, and `npm run build` from `C:\Users\hp\Documents\IFC` before deployment.
