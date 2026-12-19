# Dependency security remediation

## Baseline

The 2026-12 audit reported 13 findings: 2 critical, 6 high, and 5 moderate. The audit must be rerun after every dependency change; its results are not suppressed by this project.

## Implemented mitigation

The spreadsheet product-import endpoint now requires the existing owner/editor server-side authorization check. It accepts only CSV or XLSX uploads below 15 MB, verifies basic CSV/XLSX signatures before parsing, disables VBA reading, limits imports to 5,000 rows, returns non-internal parse errors, and writes a minimal audit event. This endpoint previously accepted every authenticated Supabase user.

## Deferred upgrades

- **Vitest 3 / tinypool / @vitest/mocker:** critical development-tooling findings; audit fixes require Vitest 5, a major upgrade that must be tested in a separate compatibility increment.
- **pdfjs-dist 5:** high; PDF preview is admin-only, but v6 requires a compatibility review of the browser worker and cropper.
- **sharp 0.34:** high; server-side export and offline extraction use it. Upgrade to 0.35 requires image-processing regression tests.
- **Zod 3:** high; public and admin validators use it broadly. Zod 4 is a breaking upgrade.
- **xlsx:** high with no upstream patched release. Import is now owner/editor-only and limited; evaluate replacement before accepting untrusted partner spreadsheets.
- **Next/PostCSS:** the audit reports a route only through Next 16; no framework major upgrade was made in launch closure.
- **csv-parse:** moderate; a v7 upgrade is deferred until catalogue import scripts receive regression coverage.

## Owner actions

Keep catalogue PDF, image, and spreadsheet operations restricted to authorised administrators. Do not expose private originals or candidate assets publicly. Schedule a dedicated dependency-upgrade branch for parser and validation major versions.
