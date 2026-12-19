# Enquiry workflow

The public contact form validates customer input, saves a successful submission through `POST /api/enquiries`, and keeps WhatsApp as an explicit fallback. A storage failure never appears as a successful submission.

`/admin/enquiries` is an authenticated operational view. Owners and editors can use the protected API to update status, assignment, and internal notes; viewers cannot mutate enquiries. Internal notes are never returned by the public API.

## Migration checklist

`supabase/migrations/010_enquiries.sql` is additive and has **not** been applied to hosted production. Apply it only after owner approval, from the approved Supabase migration workflow. It creates the private `enquiries` table, indexes, and RLS policies. After it is applied, test one non-production submission and verify that `/admin/enquiries` is accessible to authenticated administrators.
