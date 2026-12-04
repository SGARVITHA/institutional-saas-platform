# Module: Student Activities

Clubs, memberships, personal activity logs and faculty-assigned student activities.

## Brief

| | |
|---|---|
| Primary users | Student, Faculty (read-only observer & activity assigner; coordinator for assigned clubs), HOD, Institution Admin, Placement Officer (verified log read-only) |
| Top tasks | 1. Students browse/join clubs, keep an activity log and submit assigned activities. 2. Faculty view all student activities, manage coordinated clubs, assign activities to students and mark outcomes. 3. HODs verify any activity-log entry and review any assigned activity. 4. Admins create/archive clubs and assign coordinators |
| Screens | `/student/clubs` · `/faculty/clubs` · `/hod/students` · `/admin/clubs` |
| Needs from others | Core: login, `tenant_id` & `user_role` claims, `public.people` (no emails). Institutional operations: `departments`, `programs`, `batches` (see "Follow-ups") |
| Gives to others | Verified `student_activity_log` entries (ready for placements and analytics); `clubs` and `club_memberships` |

## Rules

- Clubs are created, edited and archived by `institution_admin` only. A coordinator (if set) must be an active `faculty` or `hod` member of the same tenant.
- Students join `open` clubs immediately as `active`, or `approval` clubs as `pending`. One live (`pending` or `active`) membership per student per club. Capacity (`max_members`) is checked atomically inside `join_club` and `decide_club_membership`.
- Every `faculty` member and `hod` can read all clubs, memberships, club activities, student activity-log entries and assigned activities in their tenant.
- Only the club's coordinator (`clubs.coordinator_id`) or `institution_admin` can approve/reject join requests, change member roles (`member`/`lead`), remove members, post/edit club activities, or verify club-linked log entries.
- `hod` and `institution_admin` can verify or reject **any** pending `student_activity_log` entry (rejecting requires a note). Students can edit or soft-delete own `source = 'self'` entries only while `pending`, and cannot link a club unless they are an active member (`NOT_A_CLUB_MEMBER`).
- `placement_officer` can read **verified** `student_activity_log` entries only.
- `faculty`, `hod` and `institution_admin` can create `assigned_activities` targeting chosen `students`, active members of a `club` (faculty must coordinate that club), or `all` active students in the tenant.
- Students submit or resubmit `assigned_activities` while `status = 'open'` and `current_date <= due_date`.
- Reviewing an assignee as `completed` automatically inserts a `verified` row in `student_activity_log` with `source = 'assigned'` and links `log_entry_id`.
- Display names always come from `public.people`; emails are never exposed.

## Database

Migration: `supabase/migrations/20261206000000_student_activities.sql`
Tests: `supabase/tests/database/student_activities.test.sql` (65 pgTAP assertions)
Demo data: `supabase/seed/seed_student_activities.sql` (run after `seed_demo.sql`)

| Table | Who reads | Who writes |
|---|---|---|
| `clubs` | All authenticated members of the tenant | `institution_admin` |
| `club_memberships` | Owner student, club coordinator, `faculty`, `hod`, `institution_admin` | Only via RPCs (`join_club`, `leave_club`, `decide_club_membership`, `remove_club_member`, `set_club_member_role`) |
| `club_activities` | All tenant members (for non-deleted clubs) | Club coordinator, `institution_admin` |
| `student_activity_log` | Owner student; `faculty`, `hod`, `institution_admin` (all); `placement_officer` (`verified` only) | Student (`self` while `pending`); verification via `verify_activity_entry`; `assigned` entries via `review_assigned_activity` |
| `assigned_activities` | `faculty`, `hod`, `institution_admin`; assigned students | Created via `create_assigned_activity`; updated by creator, club coordinator, `hod`, `institution_admin` |
| `activity_assignees` | Owner student; `faculty`, `hod`, `institution_admin` | Only via RPCs (`create_assigned_activity`, `add_activity_assignees`, `remove_activity_assignee`, `submit_assigned_activity`, `review_assigned_activity`, `review_assigned_activity_bulk`) |

| Function | Purpose | Key errors |
|---|---|---|
| `join_club(p_club_id)` | Join open club or request approval | `NOT_AUTHORIZED`, `CLUB_NOT_FOUND`, `ALREADY_MEMBER`, `CLUB_FULL` |
| `leave_club(p_club_id)` | Leave or cancel pending request | `NOT_AUTHORIZED`, `MEMBERSHIP_NOT_FOUND` |
| `decide_club_membership(p_membership_id, p_decision, p_note)` | Approve or reject join request | `NOT_AUTHORIZED`, `INVALID_DECISION`, `MEMBERSHIP_NOT_FOUND`, `MEMBERSHIP_NOT_PENDING`, `CLUB_FULL` |
| `remove_club_member(p_membership_id, p_note)` | Remove active member | `NOT_AUTHORIZED`, `MEMBERSHIP_NOT_FOUND` |
| `set_club_member_role(p_membership_id, p_member_role)` | Set `member` or `lead` | `NOT_AUTHORIZED`, `INVALID_DECISION`, `MEMBERSHIP_NOT_FOUND` |
| `club_member_counts()` | Tenant-scoped active & pending counts | — |
| `verify_activity_entry(p_entry_id, p_decision, p_note)` | Verify or reject log entry | `NOT_AUTHORIZED`, `INVALID_DECISION`, `ENTRY_NOT_FOUND`, `SELF_REVIEW_NOT_ALLOWED`, `ENTRY_NOT_PENDING` |
| `create_assigned_activity(...)` | Create activity + assignees atomically | `NOT_AUTHORIZED`, `CLUB_NOT_FOUND`, `CLUB_NOT_COORDINATED`, `STUDENT_NOT_FOUND`, `NO_STUDENTS` |
| `add_activity_assignees(...)` | Add more students to open activity | `NOT_AUTHORIZED`, `ACTIVITY_NOT_FOUND`, `ACTIVITY_CLOSED`, `STUDENT_NOT_FOUND`, `NO_STUDENTS`, `CLUB_NOT_COORDINATED` |
| `remove_activity_assignee(p_assignee_id)` | Remove unassigned-submission row | `NOT_AUTHORIZED`, `ASSIGNMENT_NOT_FOUND`, `ALREADY_SUBMITTED` |
| `submit_assigned_activity(p_assignee_id, p_note, p_achievement, p_hours)` | Student submits or resubmits | `NOT_AUTHORIZED`, `ASSIGNMENT_NOT_FOUND`, `ACTIVITY_CLOSED`, `DEADLINE_PASSED`, `ALREADY_REVIEWED` |
| `review_assigned_activity(p_assignee_id, p_outcome, p_note, p_hours)` | Mark `completed`/`absent`/`not_completed` | `NOT_AUTHORIZED`, `INVALID_OUTCOME`, `ASSIGNMENT_NOT_FOUND`, `ALREADY_REVIEWED` |
| `review_assigned_activity_bulk(p_activity_id, p_assignee_ids, p_outcome, p_note)` | Bulk mark outcomes | `NOT_AUTHORIZED`, `INVALID_OUTCOME`, `ACTIVITY_NOT_FOUND`, `ALREADY_REVIEWED` |

Every insert and update on all 6 tables is logged to `public.audit_log` via `app.audit_row_change()`.

## API

All endpoints require a Bearer token; `tenant_id` and `user_role` come strictly from the token.

### Clubs & Memberships (`/api/clubs`, `/api/club-memberships`)

| Method & Path | Roles | Notes |
|---|---|---|
| `GET /api/clubs` | All tenant roles | Query: `category`, `status` (`active`), `search`, `mine=true`, `page`, `pageSize` |
| `GET /api/clubs/coordinated` | `faculty`, `hod` | Clubs where caller is `coordinator_id` |
| `GET /api/clubs/:id` | All tenant roles | Returns club with `coordinatorName`, counts, `myMembership` |
| `POST /api/clubs` | `institution_admin` | `{ name, category, description?, coordinatorId?, joinPolicy?, maxMembers? }` → `201` |
| `PATCH /api/clubs/:id` | `institution_admin` | Edit or archive/unarchive (`status`) |
| `POST /api/clubs/:id/join` | `student` | Calls `join_club` |
| `POST /api/clubs/:id/leave` | `student` | Calls `leave_club` |
| `GET /api/clubs/:id/members` | `faculty`, `hod`, `institution_admin` | Query: `status`, `page`, `pageSize` |
| `GET /api/clubs/:id/activities` | All tenant roles | Club activity feed |
| `POST /api/clubs/:id/activities` | Coordinator, `institution_admin` | `{ title, activityType, activityDate, description? }` → `201` |
| `PATCH /api/clubs/:id/activities/:activityId` | Coordinator, `institution_admin` | Update club activity |
| `DELETE /api/clubs/:id/activities/:activityId` | Coordinator, `institution_admin` | Soft delete |
| `POST /api/club-memberships/:id/approve` | Coordinator, `institution_admin` | `{ note? }` |
| `POST /api/club-memberships/:id/reject` | Coordinator, `institution_admin` | `{ note }` (min 3 chars) |
| `POST /api/club-memberships/:id/remove` | Coordinator, `institution_admin` | `{ note }` (min 3 chars) |
| `POST /api/club-memberships/:id/role` | Coordinator, `institution_admin` | `{ memberRole: "member" \| "lead" }` |

### Activity Log (`/api/activity-log`)

| Method & Path | Roles | Notes |
|---|---|---|
| `GET /api/activity-log?scope=mine` | `student` | Own entries |
| `GET /api/activity-log?scope=all` | `faculty`, `hod`, `institution_admin` | Filters: `status`, `category`, `clubId`, `search` |
| `GET /api/activity-log?scope=review` | Coordinator, `hod`, `institution_admin` | Default `status=pending`; coordinators see their clubs only |
| `GET /api/activity-log?scope=verified` | `placement_officer`, `hod`, `institution_admin` | Verified entries only |
| `GET /api/activity-log/stats` | `faculty`, `hod`, `institution_admin` | Real counts + `openAssignedActivities`, `submissionsToReview` |
| `GET /api/activity-log/summary` | `student` | `{ total, verified, pending, verifiedHours }` |
| `POST /api/activity-log` | `student` | `{ clubId?, title, category, activityDate, roleOrPosition?, achievement?, hours?, description? }` → `201` |
| `PATCH /api/activity-log/:id` | `student` (own, `pending` only) | Content fields |
| `DELETE /api/activity-log/:id` | `student` (own, `pending` only) | Soft delete |
| `POST /api/activity-log/:id/verify` | Coordinator, `hod`, `institution_admin` | `{ note? }` |
| `POST /api/activity-log/:id/reject` | Coordinator, `hod`, `institution_admin` | `{ note }` (required) |

### Assigned Activities (`/api/assigned-activities`)

| Method & Path | Roles | Notes |
|---|---|---|
| `GET /api/assigned-activities?scope=mine` | `student` | Assigned items + submission & review state |
| `GET /api/assigned-activities?scope=created` | `faculty`, `hod`, `institution_admin` | Activities created by caller |
| `GET /api/assigned-activities?scope=all` | `faculty`, `hod`, `institution_admin` | All activities with assignee counts & `canManage` |
| `GET /api/assigned-activities/:id` | Staff; `student` if assigned | Activity detail + assignees |
| `GET /api/assigned-activities/students` | `faculty`, `hod`, `institution_admin` | Active students (`id`, `fullName`) |
| `GET /api/assigned-activities/summary` | `student` | `{ toDo, submitted, completed }` |
| `POST /api/assigned-activities` | `faculty`, `hod`, `institution_admin` | `{ title, activityType, description?, activityDate, dueDate?, maxHours?, clubId?, target }` → `201` |
| `PATCH /api/assigned-activities/:id` | Creator, club coordinator, `hod`, `institution_admin` | Edit, close or cancel |
| `POST /api/assigned-activities/:id/assignees` | Can manage | `{ target }` |
| `DELETE /api/assigned-activities/assignees/:assigneeId` | Can manage | Only while status is `assigned` |
| `POST /api/assigned-activities/assignees/:assigneeId/submit` | `student` (own) | `{ note?, achievement?, hours? }` |
| `POST /api/assigned-activities/assignees/:assigneeId/review` | Can manage | `{ outcome, note?, hours? }` |
| `POST /api/assigned-activities/:id/review-bulk` | Can manage | `{ assigneeIds, outcome, note? }` |

Example `POST /api/assigned-activities` request:

```json
{
  "title": "Hackathon internal round",
  "activityType": "competition",
  "description": "Submit your team prototype link.",
  "activityDate": "2026-12-10",
  "dueDate": "2026-12-14",
  "maxHours": 6,
  "clubId": "uuid",
  "target": { "type": "students", "studentIds": ["uuid-1", "uuid-2"] }
}
```

Example response (`201`):

```json
{ "data": { "activityId": "uuid", "assignedCount": 2 } }
```

### Error Codes

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` / `INVALID_DECISION` / `INVALID_OUTCOME` | Invalid input or decision |
| 403 | `FORBIDDEN` / `NOT_AUTHORIZED` / `CLUB_NOT_COORDINATED` | Wrong role or uncoordinated club |
| 404 | `CLUB_NOT_FOUND` / `MEMBERSHIP_NOT_FOUND` / `ACTIVITY_NOT_FOUND` / `ASSIGNMENT_NOT_FOUND` / `ENTRY_NOT_FOUND` | Missing or cross-tenant ID |
| 409 | `ALREADY_MEMBER` / `MEMBERSHIP_NOT_PENDING` / `ENTRY_NOT_PENDING` / `ALREADY_REVIEWED` / `ALREADY_SUBMITTED` / `CONFLICT` | State or uniqueness conflict |
| 422 | `CLUB_FULL` / `NOT_A_CLUB_MEMBER` / `COORDINATOR_NOT_FOUND` / `SELF_REVIEW_NOT_ALLOWED` / `STUDENT_NOT_FOUND` / `NO_STUDENTS` / `ACTIVITY_CLOSED` / `DEADLINE_PASSED` | Business rule violation |

## Try it

1. Run `supabase/migrations/20261206000000_student_activities.sql` once in the Supabase SQL Editor.
2. Ensure `faculty@demo.rmkec.test`, `student@demo.rmkec.test` and `student2@demo.rmkec.test` exist and have active `memberships`, then run `supabase/seed/seed_student_activities.sql`.
3. Log in as `faculty@demo.rmkec.test`, open **Clubs**, go to **Assigned activities**, assign an activity to both demo students, log in as `student@demo.rmkec.test` to submit under **Clubs → Assigned to me**, then return as faculty and mark it **Completed** so it appears in the student's verified **Activity log**.

## Follow-ups

- **Department and batch scoping:** Once the institutional operations module merges `departments`, `programs` and `batches`, add a follow-up migration to scope HODs to their department and enable "assign to batch / department" targets.
- **Faculty & HOD visibility:** Currently all faculty and HODs see student activities across the whole institution; once departments exist, scope HOD verification/overview to their department.
- **Student home widget:** `student.clubs` in `registerDashboardWidgets.ts` still renders sample data and can be wired to `/api/clubs?mine=true` once agreed with the platform owner.
- **Placements integration:** Verified `student_activity_log` entries are readable via `GET /api/activity-log?scope=verified` for `placement_officer`.
