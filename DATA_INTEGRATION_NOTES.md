# SchoolPay data integration — milestone 2

Implemented:
- Classes list reads active classes from Supabase.
- Create-first-class action inserts a class into `public.classes` when the table is empty.
- Student form loads classes from Supabase and inserts a student into `public.students`.
- Class details reads students for the class ID in the URL and sorts by full name.
- All reads/writes use the signed-in browser Supabase client and depend on the existing authenticated-admin RLS policies.

Not yet implemented:
- Teacher creation/editing and assigning a teacher to a class.
- Billing periods, meal charges, payments, payment history and reversals.
- Dashboard statistics, debtor calculations and student profile history.
- Excel file parsing/import, deduplication and validation.
- Full Uzbek Cyrillic translation.

Important:
- Use fictional test data until the remaining workflows and security checks are complete.
- The payment columns currently show `—` because payment/billing is not connected yet; this avoids displaying invented demo amounts.
- This is a static HTML app with browser-side Supabase calls. RLS protects database rows, but production deployment still needs full end-to-end testing, hardened hosting, backup/restore verification, and review of all page access paths.
