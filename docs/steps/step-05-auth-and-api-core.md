# Step 5: Auth Flows and API Core

Goal: real login, claim-account and password reset in the web app, and a Node API that knows who is calling and queries the database **as that user**.

## 1. Web app pages (apps/web/src/modules/auth/)

| Route | Purpose |
|---|---|
| `/login` | Email and password, with clear errors. Optional Google sign-in later |
| `/claim` | Opened from the invite link. Reads the token from the URL **fragment** (`#token=...`, so it never reaches server logs), asks for a full name and password, signs the person up, then calls `claim_invite` |
| `/forgot-password`, `/reset-password` | Supabase password reset |
| Route guard | Redirects to `/login` when logged out. Reads `tenant_id` and `user_role` from the token |

Claim sequence:
1. Sign up with Supabase Auth using the invite's email. The user verifies the email.
2. Log in, then call `supabase.rpc('claim_invite', { p_token, p_full_name })`.
3. On success call `supabase.auth.refreshSession()` so the new `tenant_id` and `user_role` claims appear. Without this refresh the person has no role.
4. Redirect to their role's home.

Error codes returned by `claim_invite` and the message to show: `INVITE_INVALID` "This invite link is invalid or has expired. Ask your administrator for a new one." `INVITE_EMAIL_MISMATCH` "Log in with the email address the invite was sent to." `EMAIL_DOMAIN_NOT_ALLOWED` "This email is not from your institution's domain." `EMAIL_NOT_VERIFIED` "Verify your email first." `ALREADY_MEMBER` "This account already belongs to an institution." `TENANT_UNAVAILABLE` "Your institution is currently unavailable."

## 2. API core (apps/api/src/core/)

1. **Auth middleware.** Reads `Authorization: Bearer <token>`. For the beta, verify the token with `supabase.auth.getUser(token)` (always correct, one extra call per request). Optimise later.
2. **Request context.** Attach `{ userId, tenantId, role, userClient }`. `tenantId` and `role` come from the **token claims**, never the request body.
3. **User-scoped database client.** Build a Supabase client with the anon key and the user's token in the `Authorization` header, so row-level security applies. The service-role key is **not** used here.
4. **Role guard.** `requireRole('institution_admin', ...)`. Returns 403 `FORBIDDEN`.
5. **Errors.** One handler that returns `{ error: { code, message, details, requestId } }`. Map Postgres RLS errors (code 42501) to 403.
6. **Zod validation** on every body and query.
7. **Audit helper.** `audit(ctx, action, entityType, entityId, metadata)` calls `public.write_audit`.
8. **Endpoints now:** `GET /api/health`, `GET /api/me` (id, full name, role, tenant name).

Environment variables (`.env.example`, never commit `.env`): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `WEB_URL`. `SUPABASE_SERVICE_ROLE_KEY` exists only in Platform Admin code (step 8) and is never imported anywhere else.

## 3. Antigravity prompt

```
Read AGENTS.md first and follow it strictly.

Task: implement docs/steps/step-05-auth-and-api-core.md.
Web (apps/web/src/modules/auth/): /login, /claim (token from the URL fragment), /forgot-password, /reset-password, a route guard, and an AuthProvider exposing { session, tenantId, role, signOut }. After claim_invite succeeds, call supabase.auth.refreshSession() before redirecting. Show the specific error messages listed in the doc.
API (apps/api/src/core/): Express with TypeScript. Auth middleware using supabase.auth.getUser, request context, a per-request Supabase client that forwards the user's access token (anon key, never the service-role key), requireRole, Zod validation, one error handler with the standard error shape, and a write_audit helper. Endpoints: GET /api/health and GET /api/me.
Tests: write API tests proving that a student token cannot reach an institution_admin route (403) and that a request without a token returns 401.
First write an implementation plan and wait for my approval. Afterwards, run lint, typecheck and tests, and give me a walkthrough that includes logging in as each demo user.
```

## Done when

- Each of the six demo users logs in and `GET /api/me` returns the right role.
- Claiming `demo-token-student-1` as `newstudent@demo.rmkec.test` works and the new user lands on a student home after the session refresh.
- A wrong-role request gets 403 and a missing token gets 401.
