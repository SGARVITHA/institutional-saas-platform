# Module: Faculty Workflow

Course assignments, faculty leave requests and approvals.

## Brief

| | |
|---|---|
| Primary users | Faculty, HOD. Institution Admin as reviewer of last resort |
| Top tasks | 1. Faculty applies for leave and tracks its status. 2. HOD approves or rejects leave. 3. HOD assigns courses to faculty and sees their teaching load |
| Screens | `/faculty/leave` (apply, history, cancel) · `/faculty/classes` (my course assignments) · `/hod/faculty` (leave approvals, faculty roster with load, course assignments) |
| Needs from others | Core: login, tenant and role claims, `public.people`. Institutional operations: `departments` and `courses` (see "Dependencies") |
| Gives to others | `course_assignments` (attendance can use it to know who teaches what); approved leave (analytics: faculty availability) |

## Rules

- Faculty and HODs apply for leave **for themselves**, always created as `pending`.
- HODs and Institution Admins review. **Nobody reviews their own leave**: an HOD's leave goes to the Institution Admin.
- Only `pending` requests can be reviewed. Rejecting requires a note for the applicant.
- The applicant can cancel a `pending` request, or an `approved` one that has not started yet.
- One person cannot have two live (pending or approved) requests whose dates overlap. Enforced by an exclusion constraint, so it is race-safe.
- A request covers at most 61 calendar days and can be backdated by at most 30 days (medical leave filed on return).
- Days are calendar days, inclusive. Holiday and weekend rules are not in the beta.
- Course assignments are created by HODs and Institution Admins only. The assignee must be an active `faculty` or `hod` member of the same institution. One faculty member per course section per term.
- Removing an assignment is a soft delete (`deleted_at`).
- "Full load" on the roster means 16 or more weekly hours. Display only; nothing is blocked.

## Database

Migration: `supabase/migrations/20261205000000_faculty_workflow.sql`
Tests: `supabase/tests/database/faculty_workflow.test.sql` (37 pgTAP tests)
Demo data: `supabase/seed/seed_faculty_workflow.sql` (run after `seed_demo.sql`)

| Table | Who reads | Who writes |
|---|---|---|
| `course_assignments` | the assignee; HOD and admin see the whole tenant | HOD, admin (insert, update, soft delete) |
| `faculty_leave_requests` | the applicant; HOD and admin see the whole tenant | applicant inserts; status changes only through the two functions below |

| Function | Purpose | Errors (message text) |
|---|---|---|
| `review_faculty_leave(id, decision, note)` | approve or reject | `NOT_AUTHORIZED`, `INVALID_DECISION`, `LEAVE_NOT_FOUND`, `SELF_REVIEW_NOT_ALLOWED`, `LEAVE_NOT_PENDING` |
| `cancel_faculty_leave(id)` | applicant cancels | `NOT_AUTHORIZED`, `LEAVE_NOT_FOUND`, `LEAVE_NOT_CANCELLABLE` |

Every insert and update on both tables is written to `audit_log` by the core `app.audit_row_change()` trigger.

## API

All endpoints need a logged-in user. Tenant and role come from the token, never the request.

### Leave requests: `/api/leave-requests`

| Method and path | Roles | Notes |
|---|---|---|
| `GET /api/leave-requests?scope=mine` | faculty, hod | Own requests, newest first. `status` = `pending`, `approved`, `rejected`, `cancelled` or `all` (default). `page`, `pageSize` |
| `GET /api/leave-requests?scope=review` | hod, institution_admin | Other people's requests. `status` defaults to `pending`; pending is ordered by start date (most urgent first) |
| `GET /api/leave-requests/summary` | faculty, hod, institution_admin | `{ mine: { pending, approvedDaysThisYear, upcomingApproved } \| null, review: { pending } \| null }` |
| `POST /api/leave-requests` | faculty, hod | `{ leaveType, startDate, endDate, reason }`. 201 |
| `POST /api/leave-requests/:id/cancel` | faculty, hod (own only) | |
| `POST /api/leave-requests/:id/approve` | hod, institution_admin | `{ note? }` |
| `POST /api/leave-requests/:id/reject` | hod, institution_admin | `{ note }` required |

`leaveType`: `casual`, `medical`, `earned`, `on_duty`, `other`. Dates are `YYYY-MM-DD`.

Leave object:

```json
{
  "id": "uuid", "facultyId": "uuid", "facultyName": "Demo Faculty",
  "leaveType": "on_duty", "startDate": "2026-12-11", "endDate": "2026-12-12", "days": 2,
  "reason": "Academic conference", "status": "pending",
  "reviewerId": null, "reviewerName": null, "reviewerNote": null, "reviewedAt": null,
  "createdAt": "2026-12-04T09:00:00Z", "canCancel": true
}
```

### Course assignments: `/api/course-assignments`

| Method and path | Roles | Notes |
|---|---|---|
| `GET /api/course-assignments?scope=mine` | faculty, hod | Own assignments. Optional `academicTerm` |
| `GET /api/course-assignments?scope=all` | hod, institution_admin | Optional `facultyId`, `academicTerm`, `page`, `pageSize` (default 50) |
| `GET /api/course-assignments/teaching-staff` | hod, institution_admin | Faculty and HODs with `courseCount`, `weeklyHours`, `loadStatus` (`none`, `balanced`, `full`), `onLeaveToday`. Optional `academicTerm` |
| `POST /api/course-assignments` | hod, institution_admin | `{ facultyId, courseCode, courseTitle, section?, academicTerm, semester?, weeklyHours, notes? }`. 201 |
| `PATCH /api/course-assignments/:id` | hod, institution_admin | Any of the above except `courseCode` |
| `DELETE /api/course-assignments/:id` | hod, institution_admin | Soft delete. Returns `{ data: { id } }` |

### Error codes

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad body or query (details in `details.issues`) |
| 403 | `FORBIDDEN` / `NOT_AUTHORIZED` | Wrong role |
| 404 | `LEAVE_NOT_FOUND` / `NOT_FOUND` | Missing, other tenant, or not yours |
| 409 | `LEAVE_OVERLAP` | Dates overlap a live request |
| 409 | `LEAVE_NOT_PENDING` | Already decided |
| 409 | `ASSIGNMENT_CONFLICT` | Section already assigned for that term |
| 422 | `SELF_REVIEW_NOT_ALLOWED`, `LEAVE_NOT_CANCELLABLE`, `FACULTY_NOT_FOUND` | Business rule |

## Dependencies and follow-ups

- **Departments.** There is no `departments` table yet, so an HOD currently sees and manages the whole institution. When institutional operations merges departments, add a migration that scopes HOD policies to their department.
- **Courses.** `course_code`, `course_title` and `section` are text for now. When `public.courses` (and batches/sections) exist, add `course_id` with a foreign key, backfill by code, and switch the form to a course picker.
- **Home widgets.** The HOD and faculty home pages still show the design-system sample widgets (`hod.approvals`, `hod.roster`, `faculty.classes`). Swapping them to this module's real data is a one-line change per widget in `registerDashboardWidgets.ts`; agree it with the platform owner before changing that file.
- **Student leave.** The faculty home sample shows student leave approvals. That is not in this module's beta scope.

## Try it

1. Apply the migration, then run `seed_demo.sql` and `seed_faculty_workflow.sql` on the dev project.
2. Log in as `faculty@demo.rmkec.test`: open **Leave**, apply, cancel. Open **My Classes**.
3. Log in as `hod@demo.rmkec.test`: open **Faculty**, approve or reject, assign a course.
4. Log in as `admin@demo.rmkec.test` to approve the HOD's own leave through the API (`scope=review`).
