# AGENTS.md: rules for AI coding agents in this repo

Read this before changing anything. It applies to Antigravity, Claude Code, Cursor or any other agent.
(Antigravity also reads `.agent/rules/`. If you prefer, copy this file there. Check your version's docs for which file it prefers.)

## Product
Multi-tenant campus SaaS beta, first institution RMK Engineering College (RMKEC). Responsive website only. Roles: platform_admin, institution_admin, hod, faculty, student, placement_officer.

## Stack
TypeScript everywhere. React + Vite + React Router (apps/web). Node + Express REST API (apps/api). Supabase (Postgres, Auth, Storage). Zod for validation. Tailwind CSS v4 with the tokens in `docs/design/tokens.css`. npm workspaces.

## Layout
- apps/web/src/modules/<module>/   one folder per module
- apps/web/src/shared/             layout shell, components, tokens
- apps/api/src/modules/<module>/   routes, services, schemas
- apps/api/src/core/               auth, tenant context, errors, audit
- packages/shared/                 types, Zod schemas, role names
- supabase/migrations, supabase/tests, supabase/seed
- docs/                            contracts, step docs, design

## Hard rules (never break these)
1. Row-level security is enabled in the same migration that creates a table. Every new table gets an isolation test.
2. `tenant_id` and the role come from the user's token claims (`tenant_id`, `user_role`). Never from the URL, query or body.
3. Never use the Supabase service-role key in tenant-facing code or in the browser. Allowed only in Platform Admin endpoints and migration or seed scripts.
4. The API queries Supabase as the logged-in user (forward the user's access token), so row-level security stays active.
5. Display names come from `public.people`, never from `public.profiles`. Emails are private.
6. Never edit a migration that has been merged or applied. Add a new one with the next timestamp.
7. Synthetic data only. No real student data in code, seeds, screenshots or tests.
8. Secrets live in environment variables. Commit `.env.example`, never `.env`.

## API conventions
Base path `/api`. Plural nouns. JSON camelCase. UUIDs and ISO 8601 UTC dates.
Success: `{ "data": ... }`. List: `{ "data": [...], "meta": { "page", "pageSize", "total" } }`.
Error: `{ "error": { "code": "UPPER_SNAKE", "message": "...", "details": {}, "requestId": "..." } }`.
Statuses: 400 validation, 401 not logged in, 403 wrong role, 404, 409 conflict, 422 rule violation.

## UI rules
- Use only tokens from `docs/design/tokens.css`. No hard-coded colours or font sizes.
- Buttons and active nav use `terracotta-600`, not `terracotta-500`.
- Never use `text-disabled`, sage or gold for readable text.
- Every screen has loading, empty and error states.
- Body text 14px minimum 12px for metadata, inputs 16px on mobile.
- Display font (Cormorant Garamond) only for hero and page titles. Everything else DM Sans.
- Keyboard accessible, visible focus ring, respects prefers-reduced-motion.
- No AI/"intelligence" features, no predictive analytics, no fake statistics or testimonials in the beta.

## Definition of done
Works for every role it applies to and is blocked for the rest. Tenant-safe with an isolation test. Loading, empty and error states. Endpoints documented. Uses shared components. Runs against the demo tenant. Lint, typecheck and tests pass.
