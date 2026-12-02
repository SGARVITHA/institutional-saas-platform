# Step 10: Hardening and Core Ready

Goal: prove the platform is safe to hand to five teammates, and later to RMKEC.

## 1. Security checks (run these, do not assume)

1. **Every table has row-level security.** Run in SQL Editor and expect zero rows:
   ```sql
   select schemaname, tablename
   from pg_tables
   where schemaname = 'public' and not rowsecurity;
   ```
2. Open the dashboard's Security Advisor (under Database, Advisors) and fix every error it reports.
3. **Isolation tests.** Every table has a test proving tenant A cannot read or write tenant B. All tests from steps 2 and 2b pass again.
4. **Role tests.** Each role is tested against every endpoint it should and should not reach.
5. **Service-role key.** Search the repo: only `adminClient.ts` may reference it, and it must never appear in `apps/web`, in logs, or in git history. If it ever leaked, rotate it in the dashboard.
6. **Secrets.** `.env` is ignored by git. `.env.example` exists.
7. **Public form.** Rate limit works, honeypot works, input length limits exist.
8. **Token claims.** Suspending a membership or tenant removes access at the next refresh. Know the delay (the token lifetime).

## 2. Reliability

- **Backups.** Automatic backups are a paid-plan feature. On the free plan, export the database on a schedule yourself and store it outside the project. Upgrade the pilot project before real data goes in.
- **Pausing.** Free projects pause after about a week of inactivity. Wake the dev project before demos.
- **Errors.** Add error monitoring to web and API (pick a tool with a free tier and check its limits).
- **Load check.** Seed about 5,000 synthetic people into a throwaway project and check that the home pages and lists stay fast. Add indexes where queries are slow.

## 3. Quality

- Lighthouse and axe on the landing page, login and every role home.
- Keyboard-only pass through login, claim, import and the role homes.
- Test on a real phone and a slow connection.

## 4. Privacy before RMKEC data

- A privacy notice page exists and says what is collected and why.
- Consent wording is agreed with the college. Check the current requirements of India's Digital Personal Data Protection Act with someone qualified before the pilot.
- Only data each feature needs is collected.
- Agree with the college who is responsible for the data and how a person can ask for correction or deletion.

## 5. Core Ready gate (the moment teammates start)

Tick all of these, then tell the team:
- [ ] A new institution can be created from `/admin` and its first admin invited
- [ ] An admin can import a CSV and everyone can claim an account
- [ ] Every role logs in and lands on the right home with the right navigation
- [ ] The widget registry works with a throwaway widget
- [ ] Design system page `/design` complete, tokens documented
- [ ] All database tests pass, no table without row-level security
- [ ] Demo institution seeded, `AGENTS.md` and contracts doc current
- [ ] Module brief template ready for each teammate

## 6. Antigravity prompt (audit mode)

```
Read AGENTS.md first.
Task: audit the repo against docs/steps/step-10-hardening-and-core-ready.md without changing behaviour. Report, do not fix, anything that breaks the hard rules in AGENTS.md: tables without row-level security, any use of the service-role key outside apps/api/src/modules/admin/adminClient.ts, tenant_id or role read from request input, hard-coded colours, readable text below 4.5:1, missing loading/empty/error states, and endpoints without role tests. Produce a prioritised list with file paths. Then wait for my instruction before changing anything.
```
