# IFC launch-readiness record

**Recorded:** 19 December 2026 (IST)  
**Classification:** **READY AFTER OWNER ACTION**

This record distinguishes checks that were actually performed from owner-only production workflows. It does not authorize a production data change.

## Source and deployment

- GitHub `main` verified at `c8662552379f63bd2018437fcccadb374d57ea0e` (`Validate product image upload signatures`). Local `main` matched `origin/main` at the time of verification.
- Production URL: <https://ifc-iota.vercel.app/>.
- Vercel deployment: `dpl_B4RSSrWWZGjNy839p8kt5vt8CPZB`, status **Ready**, created 19 December 2026 13:51:58 IST, and assigned to the production alias.
- The Vercel CLI deployment metadata did not expose a Git commit SHA. The deployment was created five seconds after commit `c866255`, but the owner must make the final Git-SHA association check in the Vercel dashboard before declaring that SHA deployed.

## Automated verification

| Check | Result |
| --- | --- |
| `npm run lint` | Passed with 26 pre-existing warnings and no errors. |
| `npm run typecheck` | Passed. |
| `npm test -- --run` | Passed: 5 files, 12 tests. |
| `npm run build` | Passed after the image-signature change. |
| `npm run test:integration` | Passed against isolated local Supabase only. The local project was confirmed unlinked from production; migrations and the required local buckets were present. |

## Production public smoke test

The Ready production alias was inspected in a real browser without creating or changing customer data.

- Homepage, navigation, logo, category navigation, contact details, footer and administrator-login link load.
- Catalogue loads **289 products**; cards and product images render, category filters, search controls, sort controls, budget controls and PDF controls are present.
- Product details load with an image and enquiry link.
- Customer-visible hidden prices render as **Price on request**.
- Contact page has the enquiry form, phone link (`+91 9831202628`) and WhatsApp control. Required-field validation is implemented and covered by unit tests. A live enquiry was deliberately not submitted.
- Visiting `/admin/enquiries` while unauthenticated presents the administrator login form; protected administration is not publicly exposed.

## Responsive checks

The production catalogue was tested at 360, 390, 768, 1024 and 1440 pixel widths. Each viewport showed 24 paginated product cards with images, filters, navigation and PDF controls, and no document-level horizontal overflow. The contact page and an individual product page also had no overflow at the tested mobile viewport.

## PDF export

The PDF-generation route was inspected and the production build includes it. It uses the selected products, approved image ordering, IFC logo/contact information and only displays prices where `show_price` permits it.

No production PDF was generated during launch verification because doing so writes an export-log record. An owner must perform the safe, no-customer-data check below before the official launch declaration.

1. Open **Catalogue**, select two non-sensitive products and choose **Generate PDF**.
2. Open the download and confirm images, product names, contact information, page breaks and price visibility.
3. Confirm a hidden-price product shows no price in the PDF.

## Admin and workflow verification

- Public and unauthenticated checks confirmed the spreadsheet import endpoint, product-image upload endpoint and private-original PDF endpoint return **403 Forbidden** without an admin token.
- Candidate import read access returned **405 Method Not Allowed** for an unsupported public method, rather than disclosing data.
- Server code enforces owner/editor authorization for import and image operations; viewers are rejected by `adminFromRequest`.
- Spreadsheet imports restrict types, apply a 15 MB limit, validate basic signatures, disable VBA reading, limit rows to 5,000, return safe parse errors and write an audit event.
- Product image uploads allow JPEG/PNG/WebP only, enforce an 8 MB limit, verify file signatures, retain originals in the private bucket and publish only approved public images.
- Private catalogue-original PDFs use 60-second signed URLs behind owner/editor authorization.

The following require a designated owner/editor account and deliberately were **not** performed against live business records:

1. Submit and process a clearly marked `TEST — DO NOT FULFIL` enquiry; verify assignment, status and private note handling.
2. Change and then restore inventory for a non-critical test product.
3. Reorder two approved images, verify catalogue/detail/PDF output, then restore the original order.
4. Verify owner, editor and viewer capabilities with real designated accounts.

## Security maintenance

`npm audit` reports 13 advisories overall: 2 critical, 6 high and 5 moderate. Production dependencies account for 7 findings (5 high and 2 moderate); the two critical findings are development-tooling dependencies. The outstanding items and their mitigations are documented in [security-remediation.md](security-remediation.md).

No emergency major dependency upgrades were made. Import and image operations are restricted to authorized administrators and guarded by file/type/size controls, but parser and framework upgrades remain scheduled maintenance rather than being represented as cleared risks.

## Exact owner actions before launch announcement

1. In the Vercel dashboard, open the Ready deployment above and confirm its **Git commit** is `c8662552379f63bd2018437fcccadb374d57ea0e` and its environment variables are configured (do not copy their values into chat or source control).
2. Complete the four authenticated workflow checks above using designated test data, restoring any temporary inventory/image change.
3. Generate and inspect the two-product PDF check.
4. Submit one approved test enquiry and verify it appears only in the admin enquiry queue; close it according to the business process.
5. Schedule the documented dependency-upgrade maintenance work, especially the admin-only parser stack.

## Protected local worktree content

This launch record did not modify `.gitignore`, migrations 007–012, or any untracked corporate-gift, photo-frame, wall-clock, desk-organizer, table-clock or wrist-watch image assets.
