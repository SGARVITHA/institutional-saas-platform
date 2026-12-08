# Placements Module Setup & Integration Guide

## 1. Database Migration & Isolation Tests

Apply the Placements schema migration after the core migrations (`20261201*` – `20261204*`):

1. **Migration:** [20261207000000_placements_module.sql](file:///supabase/migrations/20261207000000_placements_module.sql)
   - Creates `placement_companies`, `placement_drives`, `placement_eligibility_rules`, `placement_applications`, `placement_application_history`, and `placement_announcements`.
   - Enables Row-Level Security (RLS) on every table in the same migration.
   - Enforces status transition validation and automatic status history recording via triggers.
2. **Database Isolation Tests (pgTAP):** [placements_isolation.test.sql](file:///supabase/tests/database/placements_isolation.test.sql)
   - Run via `supabase test db` (or in Supabase SQL Editor inside its rolling-back transaction).
   - Verifies tenant A vs tenant B isolation, student privacy, faculty restrictions, admin/HOD read-only oversight, duplicate application prevention, and status transition guards.
3. **Demo Seed (Synthetic Data Only):** [seed_placements_demo.sql](file:///supabase/seed/seed_placements_demo.sql)
   - Run after `supabase/seed/seed_demo.sql` to populate sample companies, drives, eligibility rules, announcements, and sample student applications for `RMKEC Demo`.

## 2. Academic Module Integration (`academicAdapter.ts`)

Because the institutional academic tables (`departments`, `programs`, `batches`, `student_academic_profiles`) are owned by another module and are not yet deployed in `supabase/migrations`, [academicAdapter.ts](file:///apps/api/src/modules/placements/academicAdapter.ts) provides a clean boundary:

- Reads live student identities (`id`, `full_name`) strictly from `public.people` (never `public.profiles`).
- Queries `public.student_academic_profiles` if available; otherwise falls back to a deterministic synthetic adapter and marks `academicDataSource: 'synthetic_adapter'` so the UI displays an explicit notice banner.
- Once the Academic module provisions `student_academic_profiles` (columns: `tenant_id`, `student_id`, `reg_no`, `department`, `program`, `batch`, `graduation_year`, `cgpa`, `active_backlogs`), the adapter automatically switches to `academic_module` without changing Placements UI or routes.

## 3. API Contract & Routes

- OpenAPI 3.1 contract: [placements.yaml](file:///docs/openapi/placements.yaml)
- Mounted at `/api/placements` in [app.ts](file:///apps/api/src/app.ts) behind `requireAuth` (verifies Bearer token, derives `tenant_id` and `user_role` from claims, and queries Supabase with the caller's token so RLS stays active).
- Role enforcement:
  - `placement_officer`: Full CRUD on companies, drives, eligibility, applications, announcements, analytics, and CSV reports.
  - `institution_admin` & `hod`: Read-only oversight on dashboard, companies, drives, eligibility, applications, and analytics.
  - `faculty`: Read-only access to active companies, published/closed drives, and announcements (no individual student application rows).
  - `student`: Read eligible/published drives, apply/withdraw own applications, and view own application progress and announcements only.
  - `platform_admin`: Blocked from tenant placement endpoints (403).

## 4. Frontend Routes (`apps/web`)

- `/placements` — Placement Officer Dashboard (`PlacementOfficerHome`)
- `/placements/companies` — Partner Companies directory & profile management (`CompaniesPage`)
- `/placements/drives` — Placement Drives management (`DrivesPage`)
- `/placements/drives/:id` — Drive Detail, Eligibility Rules & Student Roster, and Applications (`DriveDetailPage`)
- `/placements/applications` — Student Applications & Status Tracking (`ApplicationsPage`)
- `/placements/analytics` — Placement Analytics & CSV Reports (`AnalyticsPage`)
- `/student/placements` — Student Placement Portal (`StudentPlacementsPage`)
