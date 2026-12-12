# SchoolPay source audit

## Fixed in this pass
- Reorganized the 12 standalone Stitch HTML screens into consistent route folders.
- Repaired sidebar navigation URLs to point to the actual route paths.
- Added a root entry page that opens the dashboard.
- Removed prefilled administrator credentials and stopped the login screen from accepting arbitrary credentials as a successful login.
- Added shared browser-preview behavior for clock, language preference, theme preference, basic search filtering, and selected form/modal interactions.
- Added an explicit preview-mode warning to every screen.

## Critical blockers still present
1. **No real authentication:** the login page is intentionally blocked from pretending to authenticate. Server-side admin authentication must be integrated.
2. **No backend/database:** preview records are stored only in the current browser's `localStorage`; they do not sync across devices, users, or browsers and can be edited by the browser owner.
3. **Financial correctness is not production-verified:** monthly obligations beginning on the 5th, partial payments, debt carry-forward, reversals, and immutable audit records need backend transactions and automated tests.
4. **Excel import is not implemented:** the current upload control only selects a file; parsing, validation, duplicate detection, and commit are not complete.
5. **Localization is incomplete:** the source pages expose language buttons, but most page copy is not translated end-to-end.
6. **Tailwind Play CDN is used:** this is convenient for prototyping but should be replaced with a pinned, compiled Tailwind build for production.
7. **No accessibility/browser QA guarantee:** screen-reader flows, keyboard navigation, contrast, and responsive behavior still need full testing.

## Recommendation
Treat this build as a UI preview only. Do not use it to record real school payments until the backend, access controls, database constraints, backups, and financial test suite are implemented and independently verified.


## 2026-12-08: Backend foundation added (not yet connected)
- [GREEN] Added Supabase migration for admin allowlist, RLS, classes, students, teachers, effective-dated prices, billing periods, charges, payments, reversals, and audit log.
- [GREEN] Added transaction-safe RPCs for payment recording/reversal and monthly billing period creation from the 5th.
- [GREEN] Added setup guide, safe public environment template, and CSV import template.
- [YELLOW] Migration has not been run against a real Supabase project; no project credentials are available in this workspace.
- [YELLOW] Existing HTML pages are not yet connected to Supabase Auth, tables, or RPCs.
- [YELLOW] No end-to-end browser or backup-restore test has been run.

## 2026-12-12: Current verification status

The sections above include historical findings from the initial UI-preview stage. They are not a statement of the current branch's full status.

- [GREEN] Supabase Auth integration and active-administrator allowlist checks are present in the current branch.
- [GREEN] The current branch connects the payment, debtor, pricing, student-profile, and history screens to Supabase data and RPCs.
- [GREEN] Database audit confirmed RLS policies scoped to authenticated administrators; payment RPCs are not executable by anon.
- [GREEN] Current database has one active administrator, two active classes, and two active students.
- [GREEN] Added security response headers in `vercel.json`; latest branch preview deployment reached READY.
- [GREEN] Fixed student-profile payment selection so fully transferred old balances are not offered for duplicate payment; payment-history balances now account for transferred amounts.
- [YELLOW] Real payment flow cannot yet be end-to-end tested: no meal price, billing periods, student charges, or payment records currently exist in the database.
- [YELLOW] Supabase Leaked Password Protection remains disabled; enable it in Authentication → Settings → Security and Protection.
- [YELLOW] Chrome Safe Browsing warning is unresolved until the exact URL shown in the browser is identified and checked.
- [YELLOW] Preview headers, responsive layouts, dark mode, and all browser workflows still require hands-on browser verification.
- [YELLOW] Production branch and production deployment have not been changed by this verification pass.

Do not record real payments until the meal price is configured and the payment, reversal, carry-forward, and audit workflows have been tested with approved test data.
