# SchoolPay Auth integration (first milestone)

## Included
- Supabase browser client configured with the project's public publishable key.
- Email/password sign-in on `/login/`.
- Active-admin allowlist check against `public.admin_users` after authentication.
- Protected-page redirect when there is no valid active administrator session.
- Sign-out handling for existing Sign Out controls.
- No public sign-up flow.

## Important security boundary
This is a static-site client-side route guard. It improves the user experience but does not make the HTML itself private: static page source can still be downloaded. Actual school data must only be read/written through Supabase with RLS and narrowly scoped database functions. The existing preview forms still use browser storage and are NOT connected to the database. Do not enter real student, guardian, or payment information yet.

## Supabase settings to verify before login testing
1. Authentication > Providers: Email provider enabled.
2. Authentication > URL Configuration: add the deployed site URL and local test URL to Site URL / Redirect URLs as appropriate.
3. Authentication > Security and Protection: enable leaked-password protection.
4. Disable public sign-ups. Create the second administrator manually only when the owner is ready.

## Public config
`supabase-config.js` contains only the Supabase project URL and publishable key. Never place a service_role or secret key in browser files.

## First test
Open `/login/`, sign in with the existing administrator email and the password already set in Supabase Auth. Confirm the dashboard opens. Then sign out and try opening `/dashboard/` directly; it should redirect to login. A non-allowlisted Auth user should be signed out and denied.

## Data integration milestone 2 (classes and students)
- `school-data.js` loads active classes and active students from Supabase.
- The Classes page renders classes from the database; if the database has no classes yet, it offers a first-class creation action.
- The Add Student page loads class options from Supabase and inserts new students into `public.students`.
- Class details reads the selected class ID from the URL and displays its students from Supabase in alphabetical order.
- Payment status and balances are intentionally shown as unavailable (`—`) until billing periods and payment screens are connected. This milestone does not implement payments, Excel import, teacher CRUD, or the dashboard statistics.
- Test using fictional data only. Verify class creation, student creation, refresh persistence, and that a second admin account (when added) sees the same records.
