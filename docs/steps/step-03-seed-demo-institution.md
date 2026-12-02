# Step 3: Seed the Demo Institution

You decided teammates start after Core Ready, so **skip mocked endpoints**. This step only needs a demo institution with a user for every role, so you can log in as each role from step 5 onward.

## Do this

1. Dashboard, Authentication, Users, Add user, Create new user. Tick **Auto Confirm User**. Create these six, all with one dev password you store in a password manager:
   - admin@demo.rmkec.test
   - hod@demo.rmkec.test
   - faculty@demo.rmkec.test
   - student@demo.rmkec.test
   - student2@demo.rmkec.test
   - placement@demo.rmkec.test
2. SQL Editor, paste `supabase/seed/seed_demo.sql`, run it. If a user is missing it prints a `SKIPPED` notice. Create that user and run it again. It is safe to run repeatedly.
3. Make yourself a platform admin: create your own account in the same Users screen (your real email), then run the commented block at the bottom of the seed file with your email.
4. Turn on the hook if you have not: Authentication, Hooks, Custom Access Token, choose `public.custom_access_token_hook`.
5. Check it: log in as `student@demo.rmkec.test` in any tool that shows the token (for example call the Supabase auth endpoint, or use your app once step 5 exists) and decode the access token at jwt.io. You should see `tenant_id` and `user_role: student`. Your own account should show `user_role: platform_admin` and no `tenant_id`.

## Why `.test` addresses

Nobody can receive mail at `.test` addresses, so the demo can never email a real person. The demo institution only allows the domain `demo.rmkec.test`. The real RMKEC institution (`rmkec.ac.in`) is created later, in the pilot project, in step 8.

## Two pending invites for testing

The seed creates invites for `newstudent@demo.rmkec.test` (token `demo-token-student-1`) and `newfaculty@demo.rmkec.test` (token `demo-token-faculty-1`). You will use them to test the claim flow in step 5. These tokens are deliberately public and only valid for the demo institution.

## Done when

- Logging in as each of the six users gives the right `tenant_id` and `user_role`.
- In SQL Editor: `select * from public.people;` run as a normal user shows names only, never emails.
