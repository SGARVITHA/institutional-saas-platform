# Placements Module Integration Guide

## Overview
The Placements module integrates end-to-end campus recruitment into CampusOps using the shared authentication, multi-tenant RLS, design tokens, and dashboard shell from `main`.

## Connectivity
- **Authentication & Tenant Claims**: Uses `createAuthMiddleware` and Supabase JWT claims (`tenant_id`, `user_role`) forwarding the caller's access token to PostgreSQL so Row-Level Security stays active.
- **Identity**: Display names resolve from `public.people` (never `public.profiles` for other users).
- **Institutional Ops Integration**:
  - `placements.academic.ts` and `public.placement_student_academic_roster` read `student_enrollments -> batches -> programs -> departments` dynamically when deployed, and fall back cleanly to `placement_student_profiles` if Institutional Ops tables are not yet present.
  - `GET /api/placements/catalog` populates drive eligibility selectors from real institutional departments, programs, and batches.
- **Dashboard Widgets**: `PlacementWidgets.tsx` and `StudentWidgets.tsx` (`StudentPlacementsWidget`) fetch live records from `/api/placements/*` instead of `fakeData.ts`.

## Roles
- `placement_officer` & `institution_admin`: Full management over Placement Overview, Companies, Drives, Eligibility Pool, Applications, Interviews, Offers, and Analytics & Reports.
- `hod`: Read-only access to placement overview/analytics, student readiness, applications, interviews, and offers within the tenant.
- `student`: Self-service portal (`/student/placements/*`) with Opportunities, My Applications, My Interviews, My Offers, and Placement Profile (authoritative academic fields read-only; student may update resume URL, skills, LinkedIn, portfolio, and contact phone).

## Database Files
- Migration: `supabase/migrations/20261209000000_placements_module.sql`
- pgTAP Isolation Tests: `supabase/tests/database/placements_isolation.test.sql`
- Synthetic Demo Seed: `supabase/seed/seed_placements.sql`

> **Pending Shared DB Action**: Do not apply the migration or run `seed_placements.sql` against the shared Supabase project until reviewed and approved by the team.
