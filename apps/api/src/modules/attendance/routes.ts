import { Router } from 'express';
import { z } from 'zod';
import { unwrap } from '../../core/db.js';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import { validateBody } from '../../core/validate.js';
import { enrolSchema, submitSessionSchema } from './schemas.js';

export const attendanceRouter = Router();
const staff = requireRole('faculty', 'hod');

attendanceRouter.post(
  '/attendance-courses/:courseId/students',
  requireRole('institution_admin', 'hod'),
  validateBody(enrolSchema),
  async (req, res) => {
    const { userClient, tenantId } = req.ctx!;
    const courseId = z.string().uuid().safeParse(req.params.courseId);
    if (!courseId.success) throw new ApiError(404, 'NOT_FOUND', 'Course not found.');
    const { studentIds } = req.body as z.infer<typeof enrolSchema>;
    unwrap(
      await userClient.from('course_students').insert(
        [...new Set(studentIds)].map((id) => ({ tenant_id: tenantId, course_id: courseId.data, student_id: id }))
      )
    );
    res.status(201).json({ data: { id: courseId.data } });
  }
);

attendanceRouter.get('/attendance-courses', staff, async (req, res) => {
  const { userClient, userId } = req.ctx!;
  const rows = unwrap<{ id: string; section: string; course_title: string }[]>(
    await userClient
      .from('course_assignments')
      .select('id, section, course_title')
      .eq('faculty_id', userId)
      .is('deleted_at', null)
      .order('course_title')
  );
  res.json({ data: rows.map((r) => ({ id: r.id, className: r.section, subjectName: r.course_title })) });
});

attendanceRouter.get('/attendance-courses/:courseId/students', requireRole('faculty', 'hod', 'institution_admin'), async (req, res) => {
  const courseId = z.string().uuid().safeParse(req.params.courseId);
  if (!courseId.success) throw new ApiError(404, 'NOT_FOUND', 'Course not found.');
  const rows = unwrap<{ id: string; full_name: string }[]>(
    await req.ctx!.userClient.rpc('course_roster', { p_course: courseId.data })
  );
  res.json({ data: rows.map((p) => ({ id: p.id, fullName: p.full_name })) });
});

attendanceRouter.post('/attendance-sessions', staff, validateBody(submitSessionSchema), async (req, res) => {
  const body = req.body as z.infer<typeof submitSessionSchema>;
  const id = unwrap<string>(
    await req.ctx!.userClient.rpc('submit_attendance', {
      p_course: body.courseId,
      p_date: body.date,
      p_period: body.period,
      p_records: body.records,
    })
  );
  res.status(201).json({ data: { id } });
});

attendanceRouter.get('/my-attendance', requireRole('student'), async (req, res) => {
  const rows = unwrap<Record<string, unknown>[]>(await req.ctx!.userClient.rpc('my_attendance'));
  res.json({
    data: rows.map((r) => ({
      courseId: r.course_id,
      className: r.class_name,
      subjectName: r.subject_name,
      present: r.present,
      absent: r.absent,
      onDuty: r.on_duty,
      total: r.total,
      percentage: r.percentage,
      minPercentage: r.min_percentage,
      shortage: r.shortage,
    })),
  });
});
