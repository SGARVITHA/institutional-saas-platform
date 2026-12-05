# Attendance and Events: who can do what

Roles come from the user's active membership. The database (row-level security and functions) enforces these rules; the API repeats the role check.

## Attendance
| Action | Institution admin | HOD | Faculty | Student | Placement officer | Platform admin |
|---|---|---|---|---|---|---|
| Assign a course to faculty (faculty-workflow) | Yes | Yes | No | No | No | No |
| Add students to a course | Yes (API only) | Yes (API only) | No | No | No | No |
| Mark and submit attendance | No | Own courses (API only) | Own courses | No | No | No |
| View a class list | Any course (API only) | Any course (API only) | Own courses | No | No | No |
| Read attendance records | Whole institution (database only, no endpoint yet) | Own courses (database only) | Own courses (database only) | Own only | No | No |
| See percentage and shortage alert | No | No | No | Own only | No | No |

## Events
| Action | Institution admin | HOD | Faculty | Student | Placement officer | Platform admin |
|---|---|---|---|---|---|---|
| See published events | Yes (API only) | Yes (API only) | Screen lists own events only | Yes | Yes (API only) | No |
| See drafts | All | Own | Own | No | No | No |
| Create a draft | Yes (API only) | Yes (API only) | Yes | No | No | No |
| Publish | Any event (API only) | Own (API only) | Own | No | No | No |
| Register | No | No | No | Yes | No | No |
| View registrants and check in | Any event (API only) | Own (API only) | Own | No | No | No |

"API only" means allowed but there is no screen for that role yet.

## Notes
- "Own course" means an active `course_assignments` row with the user as `faculty_id`. "Own event" means the user created it. HOD has no department-wide access.
- Suspended or removed members lose access. Suspended students drop off class lists.
- Nobody can edit or delete submitted attendance; there is no correction flow yet.
- A person added by CSV can be enrolled only after their first sign-in (until then they have no user id).
- Student clubs and coordinators are not implemented.
