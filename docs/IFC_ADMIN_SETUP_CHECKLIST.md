# IFC Admin Portal setup checklist

## Before enabling new modules

1. Back up the Supabase database through the Supabase dashboard.
2. In **SQL Editor**, run `supabase/migrations/002_admin_portal_security.sql` first.
3. Review its public `public_products` view: it is the security boundary for unpublished products and hidden prices.
4. Then run `supabase/migrations/003_taxonomy_departments.sql`. This adds departments, subcategories, attributes and user-type relationships without altering existing products.
5. Confirm both migrations report success; do not run them twice outside their `if not exists` safeguards.

## Storage

- `catalogue-images` must be a public bucket for customer-visible product images.
- `catalogue-originals` must remain private.
- Do not grant browser users write permission to either bucket. Uploads go through the protected application route using the server-only service role.

## Auth and first owner

1. Create the owner in **Supabase → Authentication → Users**.
2. Copy the user UUID (not their password).
3. In SQL Editor run: `insert into admin_profiles (id, role) values ('USER_UUID', 'owner') on conflict (id) do update set role='owner';`.
4. Visit `/admin/login` and sign in. Do not use public registration.

## Vercel

Set these production variables in **Project → Settings → Environment Variables**:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never prefix with `NEXT_PUBLIC_`)

Redeploy after changing variables or shipping new code. Routine portal data edits do not need redeployment because the app revalidates public pages.

## Local checks

From `C:\Users\hp\Documents\IFC`, run:

```powershell
npm install
npm run typecheck
npm test -- --run
npm run build
```

## Owner decisions still needed

- Approve production execution of migrations 002 and 003.
- Decide whether branded prices should migrate from their source remarks into a normalized price table.
- Choose an email/Supabase SMTP provider before administrator invitations or password-recovery email is relied upon.
- Approve any OCR/AI vendor and budget before enabling automatic PDF product extraction.

## PDF import limitation

The current `/admin/import` route supports PDFs up to 15 MB because it uses a normal server request. For 200 MB catalogues, configure Supabase Storage direct or resumable upload and an asynchronous worker. For product candidates, configure and approve a document text/OCR service; no OCR provider or API key is currently part of this project.
