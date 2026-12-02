# Step 8: Tenant Creation and the Platform Admin Area

Goal: you can onboard a new institution without touching the database by hand. This is the **only** place the service-role key is allowed in the API.

## 1. Platform Admin area (`/admin`, role `platform_admin` only)

| Screen | What it does |
|---|---|
| Access requests | Lists landing-page submissions (`access_requests`), with status new, approved, rejected |
| Create institution | Form: institution name, slug, allowed email domains (for RMKEC: `rmkec.ac.in`), first admin name and email |
| Institutions | List with status. Suspend or reactivate |

Creating an institution does three things in one server action: insert the `tenants` row, create an invite for the first Institution Admin (using the same token and email code as step 7), write an audit entry. If the email fails, show a copyable link.

## 2. API (apps/api/src/modules/admin/)

All routes under `/api/admin`. Guard: token claim `user_role = platform_admin` **and** a row in `platform_admins`. This module alone may import the service-role client, from one file `adminClient.ts`. A lint rule or a test should fail the build if any other file imports it.

Endpoints: `GET /api/admin/access-requests`, `PATCH /api/admin/access-requests/:id`, `POST /api/admin/tenants`, `GET /api/admin/tenants`, `PATCH /api/admin/tenants/:id` (status only).

Public endpoint (no login): `POST /api/public/access-requests`, writes to `access_requests` with the service-role client. It needs strict Zod validation, a honeypot field, and rate limiting by IP. Details are in step 9.

Suspending a tenant: members lose access at their next token refresh, because the hook stops adding claims.

## 3. The real RMKEC institution

Create it from this screen, in the **pilot** project, never the dev project. Name "RMK Engineering College", slug `rmkec`, allowed domain `rmkec.ac.in`. Do not create it until the privacy notice from step 9 exists.

## 4. Antigravity prompt

```
Read AGENTS.md first and follow it strictly.

Task: implement docs/steps/step-08-tenant-creation-and-platform-admin.md.
Create apps/api/src/modules/admin/ with adminClient.ts as the ONLY file that imports the Supabase service-role key. Add a test that fails if any other file imports it. Implement the admin endpoints and the public access-request endpoint with Zod validation, a honeypot field and IP rate limiting. Reuse the invite code from step 7 for the first admin invite.
Web: /admin with Access requests, Create institution and Institutions screens, visible only to platform_admin, using shared components.
Tests: a non-platform-admin token gets 403 on every /api/admin route; creating an institution creates the tenant and an invite and an audit entry; a suspended tenant's users lose their claims after refresh.
First write an implementation plan and wait for my approval, then run lint, typecheck and tests and give a walkthrough creating "Test College" with a .test domain.
```

## Done when

- You create an institution and its first admin invite from `/admin` with no SQL.
- Only a platform admin can open `/admin` or call its endpoints.
- No file outside `adminClient.ts` references the service-role key.
