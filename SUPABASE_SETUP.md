# SchoolPay — Supabase backend foundation

This is a database/security foundation only. The existing static HTML screens are **not yet connected** to Supabase.

## Setup
1. Create a Supabase project owned by the school/project owner.
2. Run `supabase/migrations/001_initial_schema.sql` in Supabase SQL Editor.
3. In Authentication → Users, create the one administrator account. Disable public sign-ups.
4. Copy that user's UUID and run:
   ```sql
   insert into public.admin_users(user_id, display_name)
   values ('AUTH-USER-UUID-HERE', 'School Administrator');
   ```
5. Add the school's actual monthly meal fee:
   ```sql
   insert into public.meal_prices(amount, effective_from, created_by)
   values (/* actual UZS amount */ 0, current_date, 'AUTH-USER-UUID-HERE');
   ```
   Replace `0` with the approved fee before running.
6. Enable/configure Supabase backups or PITR and test a restore.
7. Put only the Supabase project URL and anon/publishable key in frontend environment variables. Never expose `service_role` in browser code or GitHub.
8. Implement the UI connection, server-side session protection, and end-to-end tests before real data is entered.

## Included business rules
- A billing cycle opens on the 5th and closes on the 4th of the following month.
- Unpaid debt remains attached to its original billing period. Outstanding balance is the sum of unpaid balances across periods; do not duplicate old debt into a new charge.
- Payments are recorded transactionally and cannot exceed the selected period's remaining charge in this initial design.
- Reversals preserve the original payment and require a reason; the audit log records both operations.

## Still required
- Connect every existing page to Supabase Auth, tables, and RPCs.
- Protect every route and server action; verify the single-admin allowlist on the server.
- Implement Excel parsing, column mapping, preview, validation, duplicate detection, and import.
- Complete all Uzbek Latin/Cyrillic translations.
- Finish class/student/teacher CRUD, price history UI, settings/profile and secure photo upload.
- Configure and test backups, restore, mobile/desktop workflows, concurrent payments, and error states.

Do not enter real student, guardian, or payment information until these steps are completed.
