# Step 7: Invites and CSV Import

Goal: an Institution Admin uploads a CSV (or adds one person), people receive an email invite, claim their account, and appear in the institution.

## 1. CSV format

Header row required. Maximum 1,000 rows and 1 MB per upload in the beta.

| Column | Required | Rules |
|---|---|---|
| `email` | yes | Trimmed, lower-cased, valid, domain must be in the institution's allowed domains |
| `fullName` | yes | 2 to 100 characters |
| `role` | yes | `student`, `faculty`, `hod`, `placement_officer`, `institution_admin` |
| `rollNumber` | students | Stored in the invite payload for the institution module |
| `department` | no | Free text for now. The institution module matches it to a department later |
| `batch` | no | Free text for now |

Offer a downloadable template and an example row with a `.test` address.

## 2. Flow

1. Admin opens People, Import. The file is parsed **in the browser** (for example with Papa Parse). Nothing is sent yet.
2. The browser sends the parsed rows to `POST /api/invites/bulk/preview`. The API validates every row and returns, per row: valid, or an error code (`INVALID_EMAIL`, `DOMAIN_NOT_ALLOWED`, `DUPLICATE_IN_FILE`, `ALREADY_MEMBER`, `ALREADY_INVITED`, `INVALID_ROLE`).
3. The screen shows a preview table with row numbers and error reasons, and a summary (valid, skipped, errors). Errors can be downloaded as a CSV.
4. Admin confirms. The browser calls `POST /api/invites/bulk` with the valid rows.
5. For each row the API generates a random token, stores `sha256(token)` hex as `token_hash`, saves the row data in `payload`, sends the email, and writes an audit entry.
6. A result screen shows created, emailed, and failed counts. Failed emails get a **Copy invite link** button.

## 3. Endpoints (all `institution_admin` only)

`POST /api/invites` single invite. `POST /api/invites/bulk/preview`. `POST /api/invites/bulk`. `GET /api/invites` with status filter and pagination. `POST /api/invites/:id/revoke`. `POST /api/invites/:id/resend` (new token, old one stops working).

Invite link format: `${WEB_URL}/claim#token=<raw token>`. The raw token is shown once and never stored.

## 4. Email sending

Create a small `EmailProvider` interface with `sendInvite(to, link, institutionName)` and one implementation behind an environment variable, so you can swap providers. Use a transactional email service with a free tier and **check its limits before the pilot**. Supabase's built-in sender is for auth emails and is rate-limited, so do not use it for bulk invites. Set up the sender domain properly (SPF and DKIM) or college mail filters may quarantine the invites. Keep the **Copy invite link** fallback regardless.

## 5. Antigravity prompt

```
Read AGENTS.md first and follow it strictly.

Task: implement docs/steps/step-07-invites-and-csv-import.md.
API (apps/api/src/modules/invites/): the six endpoints, institution_admin only, Zod validation, audit entries, token generation with crypto.randomBytes, sha256 hex hash stored in invites.token_hash, rows saved in invites.payload, an EmailProvider interface with a console implementation for development.
Web (apps/web/src/modules/people/): an Import screen with template download, client-side CSV parsing, a preview table with row errors, confirm, a results screen with a Copy invite link button, and an Invites list with revoke and resend.
Tests: a student token cannot call any invite endpoint; a row from another domain is rejected; a duplicate row is rejected; a revoked invite cannot be claimed.
First write an implementation plan and wait for my approval. Afterwards run lint, typecheck and tests, and give a walkthrough importing a CSV of 20 synthetic users into the demo institution.
```

## Done when

- A CSV of 20 synthetic users imports end to end and every invited user claims an account.
- Every error type in the preview is reachable with a test file.
- Resending invalidates the old link. Revoking works.
