# NODUS Cloud setup

1. Set the Vite environment values (see `.env.example`): `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Use only the publishable/anon key. Never put a `service_role` key in frontend environment variables.
2. In Supabase Auth settings, disable email confirmations. This first release uses a generated technical email (`<normalized-username>@accounts.nodus.invalid`) as the Auth email identifier; users do not supply an email address. No email recovery is implemented. If confirmations are enabled, signup will not establish a session and the UI reports that configuration requirement.
3. Apply `supabase/migrations/20261129_nodus_cloud.sql` in the Supabase SQL editor. It creates/locks down the `cloud_backups` table, private bucket, owner-only policies and a database-side five-archive quota. It also restricts object size to 100 MiB and ZIP MIME type.
4. Restart the Vite dev server after adding environment variables.

The SQL migration is based on the table and bucket contract expected by this client. Since this ZIP contains no existing Supabase SQL/policy definitions and no connected project was available, it cannot verify or reconcile any differently named pre-existing policies. Review the project's current policies before applying if they differ from this migration. The migration replaces policies with the same names only.
