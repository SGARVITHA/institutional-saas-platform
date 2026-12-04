<!-- # Step 7: Invites and CSV Import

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
- Resending invalidates the old link. Revoking works. -->


# Step 7: CSV Import and User Onboarding

## Goal

An Institution Admin can upload a CSV or add an individual person to their institution.

The system validates the submitted information and creates authorized institution memberships. Users can then sign in directly using their registered Google account.

There is no mandatory invitation-claim process for students, faculty, HODs, or Placement Officers.

**Core principle:** Google OAuth verifies a person's identity. The institution membership record determines whether that person is authorized to access the institution and which role they receive.

---

## 1. CSV Format

The CSV must contain a header row.

Beta limits:
- Maximum 1,000 data rows per upload.
- Maximum file size: 1 MB.
- UTF-8 CSV format.

| Column | Required | Rules |
|---|---|---|
| `email` | Yes | Trimmed, lower-cased, valid email address. Domain must be in the institution's allowed domains. |
| `fullName` | Yes | 2–100 characters. |
| `role` | Yes | `student`, `faculty`, `hod`, `placement_officer`, `institution_admin`. |
| `rollNumber` | For students | Stored in the institution membership/profile data. |
| `department` | No | Free text initially. The institution module can match it to a department later. |
| `batch` | No | Free text initially. |

Additional rules:
- Normalize email addresses before validation and duplicate checks.
- Reject duplicate email addresses within the same CSV.
- Check whether an email already has an active membership in the institution.
- Validate the assigned role against the permitted roles.
- Validate the email domain against the institution's configured allowed domains.
- Domain validation is an additional institutional policy, not the authorization mechanism. Access must always be determined by an authenticated email matching an active membership.
- Assigning the `institution_admin` role must be explicitly authorized and audited.

Provide:
- A downloadable CSV template.
- An example CSV with synthetic data.
- A `.test` example email address for documentation and testing.

---

## 2. User Onboarding Flow

### Step 1: Open People → Import

The Institution Admin opens the People section and selects Import.

The browser parses the uploaded CSV using a library such as Papa Parse.

Nothing is written to the database at this stage.

### Step 2: Preview and Validate

The browser sends the parsed records to:

`POST /api/people/import/preview`

The API validates every row and returns its validation result.

Each row must include:
- Original row number.
- Normalized email.
- Parsed user information.
- Validation status.
- Error code, if applicable.
- Human-readable error reason.

Possible error codes:

| Error code | Meaning |
|---|---|
| `INVALID_EMAIL` | Email address is invalid. |
| `DOMAIN_NOT_ALLOWED` | Email domain is not allowed for the institution. |
| `DUPLICATE_IN_FILE` | Same email appears more than once in the uploaded file. |
| `ALREADY_MEMBER` | Email already has a membership in this institution. |
| `INVALID_ROLE` | Role is not supported or permitted. |
| `INVALID_NAME` | Name is missing or does not meet the requirements. |
| `INVALID_ROW` | Row contains missing or malformed required data. |

The API must also validate the maximum row count and file-size limits.

### Step 3: Review Results

Display a preview table containing:
- Row number.
- Full name.
- Email.
- Role.
- Department.
- Batch.
- Validation status.
- Error reason.

Show a summary:
- Total rows.
- Valid rows.
- Duplicate rows.
- Invalid rows.
- Rows already registered as members.

Allow the admin to download the validation errors as a CSV.

The admin must review the preview before proceeding.

### Step 4: Confirm Import

After confirmation, the browser sends only valid rows to:

`POST /api/people/import`

The API must revalidate the submitted records before writing them. It must not blindly trust the earlier preview response.

For each accepted row:

1. Normalize the email.
2. Validate the role and institution scope.
3. Create an institution membership associated with the correct tenant.
4. Store the assigned role and relevant profile information.
5. Record an audit entry.

Membership creation must be performed securely and should use a transaction or another mechanism that prevents partially committed records.

The API must prevent duplicate memberships, including when two import requests are submitted concurrently.

### Step 5: Import Results

Display:
- Total submitted.
- Successfully created memberships.
- Skipped records.
- Failed records.

Provide a downloadable error report for failed records.

The newly created memberships are immediately eligible for Google sign-in, subject to the authentication and authorization checks described below.

---

## 3. Individual Person Creation

The Institution Admin must also be able to add one person without uploading a CSV.

The individual-add workflow must:
1. Collect full name, email, role, and optional profile details.
2. Validate the email, allowed domain, role, and existing membership.
3. Create the institution membership.
4. Record an audit entry.
5. Display the creation result.

Individual creation and CSV import must use the same underlying validation and membership-creation logic.

---

## 4. Google Authentication and Membership Authorization

This is the core access-control flow.

### User sign-in

1. A person opens CampusOps.
2. They select Continue with Google.
3. Supabase Google OAuth authenticates the Google account.
4. The application obtains the authenticated user's verified email.
5. The backend checks for an active institution membership matching that email.
6. If an active membership exists, the application resolves the associated tenant and role.
7. The user is routed to the dashboard associated with that role.

### Authorization rules

- A Google-authenticated email must match an active membership.
- An email domain alone must never grant access.
- A user without an active membership must not access an institution workspace.
- A revoked or inactive membership must not grant access.
- The user must not be able to choose or modify their own role.
- The tenant ID and role must be derived from trusted server-side membership data.
- All tenant-specific data access must remain protected by the existing authorization and RLS policies.

### Important distinction

CSV import does not:
- Create Google accounts.
- Set passwords.
- Store Google credentials.
- Require students or faculty to open invitation links.
- Require users to claim accounts.

It creates the institution's authorization records. Users authenticate independently through Google.

---

## 5. Email Notifications

Email notifications can be supported, but they must not be required for account activation.

Create a small `EmailProvider` interface that can be extended later.

Possible notification methods:
- `sendWelcomeNotification(to, fullName, institutionName)`
- `sendMembershipNotification(to, institutionName, role)`

Use an implementation selected through environment configuration.

For development, provide a console implementation.

For production, use a transactional email provider. Check its pricing, free-tier limits, sender-domain requirements, SPF, and DKIM before the pilot.

Important:
- Email delivery failure must not undo a successfully created membership.
- A user must still be able to sign in even if the notification is not delivered.
- Do not generate invitation tokens for ordinary membership creation.
- Do not use Supabase's built-in authentication email sender as a bulk-notification service.

Email notifications are optional and must not be part of the authorization mechanism.

---

## 6. API Endpoints

All endpoints must require an authenticated `institution_admin` belonging to the relevant tenant.

### Import and membership creation

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/people/import/preview` | Validate CSV records without writing to the database. |
| `POST` | `/api/people/import` | Create memberships for valid records after confirmation. |
| `POST` | `/api/people` | Add one person and create their membership. |
| `GET` | `/api/people` | List institution members with filtering and pagination. |
| `GET` | `/api/people/:id` | Retrieve a member's details. |
| `PATCH` | `/api/people/:id` | Update permitted profile or membership information. |
| `POST` | `/api/people/:id/deactivate` | Deactivate a membership and revoke access. |
| `POST` | `/api/people/:id/reactivate` | Reactivate a membership after authorization checks. |

### Security requirements

- Validate all request bodies using Zod.
- Derive the tenant ID from the authenticated administrator's trusted claims or server-side membership.
- Never accept a client-supplied tenant ID as proof of authorization.
- Enforce role permissions on the backend.
- Prevent cross-tenant access.
- Record membership creation, modification, deactivation, and reactivation in audit logs.
- Use pagination for member lists.
- Protect all database operations with appropriate RLS policies.
- Ensure deactivated memberships cannot continue accessing protected resources.

### Concurrency and duplicate protection

The import endpoint must recheck membership existence when committing records.

Use database constraints and appropriate transactional handling to prevent duplicate memberships, even if multiple admins or requests attempt to add the same email concurrently.

---

## 7. Antigravity Prompt

```text
Read AGENTS.md first and follow it strictly.

Task: Implement docs/steps/step-07-invites-and-csv-import.md
according to the revised membership-based onboarding workflow.

IMPORTANT ARCHITECTURAL REQUIREMENT:

This implementation must NOT use mandatory invitation claiming
for students, faculty, HODs, or Placement Officers.

CSV import and individual person creation must create authorized
institution membership records directly.

Users authenticate independently using Google OAuth.

After authentication, the application must match the verified
Google email against an active institution membership and resolve
the tenant and role from trusted server-side data.

Do not use email-domain matching alone for authorization.
Do not create Google accounts or passwords.
Do not generate mandatory claim tokens for ordinary users.

API:
- Work inside apps/api/src/modules/people/.
- Implement the CSV preview endpoint.
- Implement the CSV import endpoint.
- Implement individual person creation.
- Implement member listing and details.
- Implement membership update, deactivation, and reactivation.
- Use Zod validation.
- Enforce institution_admin authorization.
- Enforce tenant isolation.
- Add audit entries.
- Prevent duplicate memberships, including concurrent imports.
- Keep email notifications optional and independent of membership creation.
- Use an EmailProvider interface with a console implementation
  for development if notifications are implemented.

WEB:
- Work inside apps/web/src/modules/people/.
- Build a CSV import screen.
- Include template download.
- Parse CSV files in the browser.
- Show a validation preview table.
- Show row-level errors and summary counts.
- Support error-report CSV download.
- Require confirmation before importing.
- Show import results.
- Build an individual-add-person flow.
- Build a members list with filtering and pagination.
- Include appropriate membership management actions.

AUTHENTICATION INTEGRATION:
- Inspect the existing Supabase authentication implementation first.
- Verify how authenticated Google emails are resolved against
  institution memberships.
- Do not introduce a second or conflicting authentication flow.
- Preserve existing role-based dashboard routing.
- Do not weaken existing RLS or tenant-isolation rules.

TESTS:
- A student cannot call institution_admin-only endpoints.
- A user cannot import members into another tenant.
- An email from a disallowed domain is rejected.
- Invalid email addresses are rejected.
- Duplicate rows in a CSV are detected.
- Existing memberships are detected.
- Invalid roles are rejected.
- A valid import creates the expected membership records.
- Concurrent imports cannot create duplicate memberships.
- A Google-authenticated email with an active membership
  receives the correct tenant and role.
- A Google-authenticated email without an active membership
  cannot access the institution workspace.
- A deactivated membership cannot access protected resources.
- Email delivery failure does not undo membership creation.

WORK PROCESS:
1. Inspect the existing repository, database schema, RLS policies,
   authentication implementation, API conventions, and AGENTS.md.
2. Identify reusable components and existing membership structures.
3. Write a detailed implementation plan.
4. Identify schema changes and migration requirements.
5. Explain how the implementation will integrate with existing
   authentication and authorization.
6. Wait for my approval before modifying files.
7. After approval, implement incrementally.
8. Run lint, typecheck, and relevant tests.
9. Report completed work, test results, remaining limitations,
   and any required manual Supabase configuration.

Do not make unrelated changes to the landing page, design system,
authentication UI, or existing dashboards.
Do not overwrite existing work without explaining why.
```

---

## 8. Done When

- An Institution Admin can download the CSV template.
- A CSV containing 20 synthetic users can be parsed and previewed.
- Every validation error type has a corresponding test.
- Duplicate records are detected.
- Invalid domains and roles are rejected.
- Valid records create the correct institution memberships.
- Individual person creation works.
- Import results and error reports are displayed correctly.
- Users can sign in directly using their registered Google accounts.
- The authenticated email is matched against an active membership.
- The correct tenant and role are resolved.
- Users without active memberships are denied access.
- Deactivated memberships cannot access the institution workspace.
- Email notification failure does not affect membership creation.
- Tenant isolation and RLS tests pass.
- Lint, typecheck, and relevant tests pass.

**Step 7 completion means institution administrators can onboard and manage users, and those users can access CampusOps through Google authentication without a mandatory invitation-claim process.**