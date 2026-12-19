# Placements Module Integration Guide

## Overview
The Placements module integrates end-to-end campus recruitment into CampusOps using the shared authentication, multi-tenant RLS, design tokens, and dashboard shell from `main`.

## Architecture & Security Model
- **Authentication & Tenant Claims**: Uses `createAuthMiddleware` and forwards the caller's Supabase JWT (`userClient`) so PostgreSQL Row-Level Security remains active. Never uses `SUPABASE_SERVICE_ROLE_KEY`.
- **Identity & Academic Data**: Display names resolve from `public.people` (never `public.profiles` for other users). `placements.academic.ts` reads `public.profiles` only for the calling student's own email. Authoritative academic fields (`roll_number`, `cgpa`, `department`, `program`, `batch`) resolve dynamically from `student_enrollments -> batches -> programs -> departments` when Institutional Ops is deployed.
- **Navigation**: Preserves all existing student navigation items (`Home`, `Attendance`, `Events`, `Clubs`, `Placements`, `Profile`) plus `/profile` and `/design` sidebar footer links.
- **Live Dashboard Widgets**: `PlacementWidgets.tsx` and `StudentWidgets.tsx` (`StudentPlacementsWidget`) fetch real database-backed records from `/api/placements/*` (no fake/demo placement data).

## Role Access Matrix
| Role | Access |
|---|---|
| `placement_officer` & `institution_admin` | Full tenant-scoped management (`/placements`, `/placements/companies`, `/placements/drives`, `/placements/eligibility`, `/placements/applications`, `/placements/interviews`, `/placements/offers`, `/placements/analytics`) covering Overview, Companies, Drives, Eligibility Pool, Applications, Interviews, Offers, and Analytics & Reports. No hard `DELETE` privileges (use status transitions). |
| `hod` | Read-only access to placement overview/analytics, student roster, applications, history, interviews, and offers **strictly scoped to assigned departments** (`public.departments.hod_user_id = auth.uid()`). Stale profile department snapshots cannot override an existing enrollment in another department; fails closed if `public.departments` is absent. |
| `faculty` | Read-only access to drives, eligibility rules, and **non-PII** company catalog via `public.placement_companies_student` (no recruiter contact info or notes). Zero access to student profiles, applications, interviews, or offers. |
| `student` | Self-service portal (`/student/placements/*`). Base tables containing sensitive columns are blocked on direct PostgREST queries. Students read dedicated `security_barrier` views (`placement_companies_student`, `placement_applications_student`, `placement_application_history_student`, `placement_interviews_student`, `placement_offers_student`) and mutate applications/offers exclusively via `SECURITY DEFINER` RPCs (`placement_student_apply_to_drive`, `placement_student_withdraw_application`, `placement_student_respond_offer`). |
| `platform_admin` (no tenant) / `anon` | Zero access (all privileges revoked from `anon`/`public`). |

## Required Migrations (in strict order)
Never modify existing core migrations (`20261201*–20261204*`). Ensure `20261208000000_institutional_ops.sql` is applied before Placements on environments using Institutional Ops.

1. `supabase/migrations/20261209000000_placements_module.sql`
   - Creates all 8 Placements tables, `public.placement_student_academic_roster`, composite `(tenant_id, id)` FKs, triggers, RLS, and `audit_row_change()` triggers.
2. `supabase/migrations/20261209000100_placements_hardening.sql`
   - Restricts base-table `SELECT` on sensitive tables to staff; creates 5 `security_barrier` student-safe views and 3 student `SECURITY DEFINER` RPCs.
   - Revokes all `DELETE` grants and replaces `FOR ALL` policies with explicit `INSERT`/`UPDATE`.
   - Replaces `UNIQUE(application_id)` on `placement_offers` with partial unique index `placement_offers_one_active_per_app_idx` (`WHERE status IN ('pending', 'accepted')`), allowing re-issue after `revoked`, `expired`, or `declined`.
   - Adds `app.is_hod_for_student()` and `app.is_hod_for_application()` scoping HOD reads to assigned departments.
3. `supabase/migrations/20261209000200_placements_security_fixes.sql`
   - Adds full DB-side eligibility enforcement inside `placement_student_apply_to_drive()` (`app.check_student_drive_eligibility()`).
   - Adds per-student transaction advisory lock (`pg_advisory_xact_lock`) to `placement_student_apply_to_drive()` and `placement_student_respond_offer()` to prevent concurrent double-offer acceptance.
   - Fixes `app.is_hod_for_student()` so stale `placement_student_profiles.department` never overrides an existing enrollment row.
   - Replaces table-level `UPDATE` grants with column-level `UPDATE (...)` grants and adds `app.guard_finalized_offer_update()` trigger (finalized offer terms are immutable; only `accepted -> revoked` transition allowed).
   - Hardens `placement_student_profiles_student_insert_own` (`enrollment_id IS NULL`, valid `created_by`).
   - Removes `faculty` from base `placement_companies` `SELECT` (routes faculty through `placement_companies_student`).
   - Adds `http(s)://` URL scheme and length `CHECK ... NOT VALID` constraints on URL/note columns.
   - Changes drive/application/history/interview FKs from `ON DELETE CASCADE` to `ON DELETE RESTRICT` (documenting unavoidable `tenants`/`auth.users` erasure cascades).
   - Revokes `EXECUTE` on internal `app.*` helper/trigger functions from `public`, `anon`, and `authenticated`.

## Local / Staging Rollout & Verification Checklist
1. **Never** run `supabase/seed/seed_placements.sql` against production. It is strictly for synthetic local/demo environments (`rmkec-demo`).
2. Take an off-project backup before applying migrations to staging or production.
3. Verify no conflicting `placement_*` tables exist via an untruncated catalog export.
4. Apply the 3 migrations in timestamp order on a disposable local or staging Supabase project.
5. Run the Placements pgTAP isolation test (`supabase/tests/database/placements_isolation.test.sql` — 94 assertions).
   - *Running separately:* `supabase test db` executes **all** pgTAP files in `supabase/tests/database/`, which currently fails on two untouched core suites from `main` (`core_isolation.test.sql` and `core_people.test.sql`, both omitting `memberships.email` required since `20261203000000_membership_onboarding.sql`). To run only Placements against a local stack, execute `psql "<local_db_url>" -v ON_ERROR_STOP=1 -f supabase/tests/database/placements_isolation.test.sql` (or run via `npx supabase test db supabase/tests/database/placements_isolation.test.sql` where supported by your CLI version).
   - *API test stability note:* The earlier intermittent `apps/api/src/__tests__/admin.test.ts` mock failure (`vi.mocked(...).mockReturnValue is not a function`, caused by Windows `c:\` vs `C:\` drive-letter casing splits in Vitest) was fixed in commit `9b34946` by mocking the bare `@supabase/supabase-js` specifier.
6. Run a 2-session concurrency test against staging confirming two simultaneous `placement_student_respond_offer` calls cannot both accept offers when `allow_already_placed = false` (verifies per-student `pg_advisory_xact_lock` under real concurrent connections).
7. Check Supabase Security Advisor (expect `security_definer_view` informational notices only for the intentional tenant-filtered `security_barrier` views matching `public.people`; zero RLS-disabled tables).
8. After confirming existing rows pass URL/length rules, validate the six `NOT VALID` check constraints added in `20261209000200_placements_security_fixes.sql`:

```sql
alter table public.placement_student_profiles
  validate constraint placement_student_profiles_resume_url_chk;
alter table public.placement_student_profiles
  validate constraint placement_student_profiles_linkedin_url_chk;
alter table public.placement_student_profiles
  validate constraint placement_student_profiles_portfolio_url_chk;
alter table public.placement_applications
  validate constraint placement_applications_resume_url_chk;
alter table public.placement_applications
  validate constraint placement_applications_cover_note_len_chk;
alter table public.placement_companies
  validate constraint placement_companies_website_url_chk;
```

## Rollback & Irreversibility Notes
- All 3 Placements migrations are strictly additive and do not alter or drop core platform tables or existing institutional data.
- Once real placement records exist, **do not** drop tables (would permanently destroy application, interview, and offer history); prefer rolling back application deployments or disabling routes/flags while keeping schema and audit records intact.
- `ON DELETE RESTRICT` on drive/application/history/interview FKs intentionally prevents cascading history loss during normal operations. Unavoidable `ON DELETE CASCADE` remains only on tenant deletion (`tenants`) and user account erasure (`auth.users`) references where required for administrative lifecycle cleanup.
- **Pre-data rollback (local/staging only, before real records exist):** restore the pre-migration backup, or drop objects in strict reverse dependency order:

```sql
begin;

-- 1. Views (6)
drop view if exists public.placement_offers_student;
drop view if exists public.placement_interviews_student;
drop view if exists public.placement_application_history_student;
drop view if exists public.placement_applications_student;
drop view if exists public.placement_companies_student;
drop view if exists public.placement_student_academic_roster;

-- 2. Public student RPCs (3)
drop function if exists public.placement_student_respond_offer(uuid, text);
drop function if exists public.placement_student_withdraw_application(uuid);
drop function if exists public.placement_student_apply_to_drive(uuid, text, text);

-- 3. Tables (8, child-to-parent respecting ON DELETE RESTRICT FKs)
drop table if exists public.placement_offers;
drop table if exists public.placement_interviews;
drop table if exists public.placement_application_history;
drop table if exists public.placement_applications;
drop table if exists public.placement_eligibility_rules;
drop table if exists public.placement_drives;
drop table if exists public.placement_companies;
drop table if exists public.placement_student_profiles;

-- 4. Internal app.* helper and trigger functions (9)
drop function if exists app.check_student_drive_eligibility(uuid, uuid, uuid);
drop function if exists app.is_hod_for_application(uuid, uuid);
drop function if exists app.is_hod_for_student(uuid, uuid);
drop function if exists app.guard_finalized_offer_update();
drop function if exists app.guard_student_offer_response();
drop function if exists app.record_placement_application_history();
drop function if exists app.guard_student_application_update();
drop function if exists app.guard_student_profile_update();
drop function if exists app.verify_placement_student_tenant();

commit;
```

## OpenAPI Reference
- Canonical REST specification: `docs/openapi/placements.yaml` (v1.1.0, aligned with the hardened offer re-issue workflow, student/faculty view redaction, and RPC-backed mutations).