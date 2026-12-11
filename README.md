# SchoolPay

SchoolPay is a school meal-payment administration dashboard built with static HTML, JavaScript, and Supabase.

## Main features
- Administrator sign-in through Supabase Auth
- Class, student, teacher, and meal-price management
- Monthly billing periods, payments, reversals, and debtor tracking
- Payment history and administrator audit log
- Uzbek Latin, Uzbek Cyrillic, and English interface options
- Light and dark appearance settings

## Routes
- /dashboard/
- /classes/
- /class-details/
- /student-profile/
- /payments/
- /debtors/
- /add-student/
- /pricing/
- /teachers/
- /history/
- /settings/
- /login/

## Configuration
The browser uses the Supabase project URL and publishable key from `supabase-config.js`. The publishable key is not a secret; access control must be enforced by Supabase Auth, database grants, and Row Level Security policies.

The administrator invitation endpoint requires the server-side `SUPABASE_SERVICE_ROLE_KEY` environment variable in Vercel. Never put this key in browser code or commit it to Git.

## Development
This is a static frontend. Serve the repository with any static web server and open the root URL. Supabase schema, SQL functions, and RLS policies are managed in the connected Supabase project.

## Production verification
Before using real financial records, verify the active meal-price effective date, open a billing period, and test payment recording and reversal with explicitly approved test records. Keep backups before database migrations or financial corrections.
