# Platform Core: Step 2 Setup Guide

Tenants, profiles, roles, invites, audit log, row-level security and the token claims hook.

## What is in this package

| File | Purpose |
|---|---|
| `supabase/migrations/20261201000000_core_helpers.sql` | Private `app` schema, claim helpers, `updated_at` trigger |
| `supabase/migrations/20261201000100_core_tables.sql` | Tables, row-level security, least-privilege grants |
| `supabase/migrations/20261201000200_core_auth_hook_and_functions.sql` | Token hook, `claim_invite`, `write_audit`, audit triggers |
| `supabase/tests/database/core_isolation.test.sql` | 30 pgTAP tests: isolation, roles, hook, invites |

## Apply it

1. Copy `supabase/` into the repo root (merge with the existing folder).
2. Local: `supabase start`, then `supabase db reset`.
   Hosted project: `supabase link`, then `supabase db push`.
3. Enable the hook.
   - Local, in `supabase/config.toml`:
     ```toml
     [auth.hook.custom_access_token]
     enabled = true
     uri = "pg-functions://postgres/public/custom_access_token_hook"
     ```
   - Hosted: in the dashboard's Authentication section, under Hooks, choose `public.custom_access_token_hook` for the custom access token hook.
4. Run the tests: `supabase test db`. All 30 should pass. (Dashboard users: see the next section.)

## Using the Supabase website (no CLI)

If you work only in the Supabase dashboard, this replaces the "Apply it" steps above.

1. **Use a separate dev project for the team.** The free plan allows two active projects. Keep one for development and testing, and create the pilot project for RMKEC later. Do not run the tests on a project that holds real data.
2. Open **SQL Editor**, create a new query, paste the first migration file, and run it. Do the same for the second file, then the third. **Order matters**, and run each file once.
3. Keep the three files in the repo's `supabase/migrations/` folder anyway. The dashboard does not track which migrations ran, so the repo is the record. Write "applied to dev project" next to each file in your notes.
4. Turn on the hook: **Authentication**, then **Hooks**, then **Custom Access Token**, choose the Postgres function `public.custom_access_token_hook`, and save.
5. Confirm the hook works: log in as any test user, copy the access token, and decode it at jwt.io. You should see `tenant_id` and `user_role`. A platform admin shows `user_role` only.
6. Tests: in **Database**, then **Extensions**, enable `pgtap`. Paste `core_isolation.test.sql` into the SQL Editor and run it. The test runs inside a transaction and rolls back, so it leaves no data behind. I validated it only on a stand-in database, so if a test fails in the dashboard, send me the output.
7. Changing a migration later: never edit a file you already ran. Add a new file with the next timestamp.

## Create a first platform admin and a dev tenant

Use synthetic data only. Use `.test` email addresses so no real person is ever emailed.

1. Create a user in the dashboard (or sign up through the app).
2. Run, with that user's id:
   ```sql
   insert into public.platform_admins (user_id) values ('<user-id>');
   insert into public.tenants (name, slug, allowed_email_domains)
   values ('RMKEC Demo', 'rmkec-demo', '{demo.rmkec.test}');
   ```
3. The real RMKEC tenant uses the confirmed domain. Create it in the pilot project, not the dev project:
   ```sql
   insert into public.tenants (name, slug, allowed_email_domains)
   values ('RMK Engineering College', 'rmkec', '{rmkec.ac.in}');
   ```
   Only people invited with an `@rmkec.ac.in` address can claim an invite for this tenant.

## The claims

Every token carries two custom claims after the hook is on:

| Claim | Value |
|---|---|
| `tenant_id` | The user's institution. Missing for platform admins and for users with no active membership |
| `user_role` | `institution_admin`, `hod`, `faculty`, `student`, `placement_officer` or `platform_admin` |

It is `user_role`, not `role`: Supabase reserves `role` for the database role. **The Platform Contracts doc said `role`. It has been corrected.**

Claims change only when the token is refreshed. A newly claimed user, a suspended member or a suspended tenant sees the change after the next refresh, not instantly.

## Invite and claim flow (for the API and login pages)

1. Admin creates an invite. The API generates a random token, stores `sha256(token)` as hex in `invites.token_hash`, and emails a link containing the raw token. Never store the raw token.
2. The invited person signs up or logs in with the same email and verifies it.
3. The frontend calls `claim_invite(token, fullName)` through Supabase.
4. On success the frontend **refreshes the session** so the new claims appear.

`claim_invite` error codes (the message text):

| Code | Meaning |
|---|---|
| `NOT_AUTHENTICATED` | No logged-in user |
| `EMAIL_NOT_VERIFIED` | The login email is not verified yet |
| `INVITE_INVALID` | Unknown, used, revoked or expired token |
| `INVITE_EMAIL_MISMATCH` | Logged in with a different email than the invite |
| `TENANT_UNAVAILABLE` | Institution suspended or removed |
| `EMAIL_DOMAIN_NOT_ALLOWED` | Email outside the institution's allowed domains |
| `ALREADY_MEMBER` | This user already belongs to an institution |

Put the CSV row (`fullName`, roll number, department, batch) in `invites.payload`. The institution operations module reads it when building student and faculty profiles.

## Who can do what

| Table | Tenant users | Writes |
|---|---|---|
| `tenants` | Read own tenant | Platform Admin endpoints only (service role) |
| `profiles` | Read everyone in their tenant. Edit own name. Admin edits any name | Created by `claim_invite` |
| `memberships` | Read everyone in their tenant. Admin changes role or status | Created by `claim_invite` |
| `invites` | Institution Admin only | Institution Admin creates, revokes, extends |
| `audit_log` | Institution Admin reads | Triggers and `write_audit()` only |
| `access_requests`, `platform_admins` | No access | Platform Admin endpoints only |

Platform Admin endpoints are the only API code that may use the service-role key.

## Decisions and limits to know about

1. **Profiles are readable by everyone in the tenant** (name and email only). This keeps modules simple, since every screen shows names. If you want students to see only themselves, replace `profiles_select_tenant` with a policy plus a public-safe view. Say so and I will write it.
2. **`write_audit()` can be called by any logged-in user of the tenant.** A malicious student could add noise to their own institution's audit log. Acceptable for a beta. Tighten it later by moving audit writes behind a server-only role.
3. **One user, one tenant** in the beta (`unique (user_id)` on memberships).
4. **Admins can change roles directly.** Every change is written to the audit log by a trigger. An admin can demote themselves, so add a guard in the API if that matters.
5. **Claims lag by up to the token lifetime** after a suspension.
6. **Tested on a stand-in, not real Supabase.** The 30 tests passed on plain PostgreSQL 16 with pgTAP and a minimal copy of Supabase's `auth` schema and roles. Run `supabase test db` on the real stack before relying on it. If a test fails there, send me the output.

## Data Access Rules — People and Profiles

- Use `public.people` to read people's names and roles within the active tenant.
- Never use `public.profiles` to retrieve other users' names.
- `public.profiles` contains private profile information, including email addresses.
- Students can read only their own profile and membership.
- Institution admins, HODs, faculty, and placement officers can access profiles and memberships according to their assigned role and tenant.
- The `public.people` view excludes inactive memberships and deleted profiles.
- Never bypass these database access rules in frontend code.