import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { evaluateEligibility } from '../modules/placements/placements.eligibility.js';

type Row = Record<string, unknown>;

interface InMemoryDb {
  memberships: Row[];
  people: Row[];
  student_enrollments?: Row[];
  batches?: Row[];
  programs?: Row[];
  departments?: Row[];
  placement_student_profiles: Row[];
  placement_companies: Row[];
  placement_drives: Row[];
  placement_eligibility_rules: Row[];
  placement_applications: Row[];
  placement_interviews: Row[];
  placement_offers: Row[];
}

const dbState: { current: InMemoryDb | null; activeUserId: string; activeRole: string } = {
  current: null,
  activeUserId: '',
  activeRole: '',
};

const mockGetUser = vi.fn();
const mockRpc = vi.fn();

function createQueryBuilder(table: keyof InMemoryDb) {
  const filters: Array<(row: Row) => boolean> = [];
  let pendingInsert: Row | null = null;
  let pendingUpdate: Row | null = null;
  let pendingUpsert: Row | null = null;
  let orderField: string | null = null;
  let orderAsc = true;

  const execSelect = (): Row[] => {
    const store = dbState.current!;
    const tableRows = store[table];
    if (!Array.isArray(tableRows)) {
      return [];
    }
    let rows = [...tableRows];
    if (dbState.activeRole === 'student') {
      if (table === 'placement_applications' || table === 'placement_offers') {
        rows = rows.filter((r) => r.student_user_id === dbState.activeUserId);
      } else if (table === 'placement_student_profiles') {
        rows = rows.filter((r) => r.user_id === dbState.activeUserId);
      } else if (table === 'student_enrollments') {
        rows = rows.filter((r) => r.student_user_id === dbState.activeUserId);
      }
    }
    for (const f of filters) rows = rows.filter(f);
    if (orderField) {
      const f = orderField;
      rows.sort((a, b) => {
        const av = String(a[f] ?? '');
        const bv = String(b[f] ?? '');
        return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    return rows;
  };

  const applyMutation = (): { rows: Row[]; error: { code: string; message: string } | null } => {
    const store = dbState.current!;
    const tableRows = store[table];
    if (!Array.isArray(tableRows)) {
      return {
        rows: [],
        error: { code: '42P01', message: `relation "public.${table}" does not exist` },
      };
    }
    const now = new Date().toISOString();

    if (pendingInsert) {
      const id = (pendingInsert.id as string | undefined) ?? crypto.randomUUID();
      const row: Row = {
        id,
        tenant_id: 'tenant-1',
        created_at: now,
        updated_at: now,
        applied_at: now,
        issued_at: now,
        ...pendingInsert,
      };
      tableRows.push(row);
      return { rows: [row], error: null };
    }

    if (pendingUpsert) {
      const existingIdx = tableRows.findIndex((r) =>
        table === 'placement_eligibility_rules'
          ? r.drive_id === pendingUpsert!.drive_id
          : r.user_id === pendingUpsert!.user_id
      );
      if (existingIdx >= 0) {
        const updated = { ...tableRows[existingIdx], ...pendingUpsert, updated_at: now };
        tableRows[existingIdx] = updated;
        return { rows: [updated], error: null };
      }
      const row: Row = {
        id: `${table.slice(0, 4)}-${tableRows.length + 1}`,
        tenant_id: 'tenant-1',
        created_at: now,
        updated_at: now,
        ...pendingUpsert,
      };
      tableRows.push(row);
      return { rows: [row], error: null };
    }

    if (pendingUpdate) {
      const updatedRows: Row[] = [];
      store[table] = tableRows.map((r) => {
        if (filters.every((f) => f(r))) {
          const next = { ...r, ...pendingUpdate, updated_at: now };
          updatedRows.push(next);
          return next;
        }
        return r;
      }) as never;
      return { rows: updatedRows, error: null };
    }

    return { rows: execSelect(), error: null };
  };

  const builder: Record<string, unknown> = {
    select: () => builder,
    insert: (payload: Row) => {
      pendingInsert = payload;
      return builder;
    },
    update: (payload: Row) => {
      pendingUpdate = payload;
      return builder;
    },
    upsert: (payload: Row) => {
      pendingUpsert = payload;
      return builder;
    },
    eq: (col: string, val: unknown) => {
      filters.push((r) => r[col] === val);
      return builder;
    },
    neq: (col: string, val: unknown) => {
      filters.push((r) => r[col] !== val);
      return builder;
    },
    is: (col: string, val: unknown) => {
      filters.push((r) => (r[col] ?? null) === val);
      return builder;
    },
    order: (col: string, opts?: { ascending?: boolean }) => {
      orderField = col;
      orderAsc = opts?.ascending ?? true;
      return builder;
    },
    single: async () => {
      const { rows, error } = applyMutation();
      if (error) return { data: null, error };
      return rows.length > 0
        ? { data: rows[0], error: null }
        : { data: null, error: { code: 'PGRST116', message: 'Not found' } };
    },
    maybeSingle: async () => {
      const { rows, error } = applyMutation();
      if (error) return { data: null, error };
      return { data: rows[0] ?? null, error: null };
    },
    then: (resolve: (value: { data: Row[]; error: { code: string; message: string } | null }) => void) => {
      const { rows, error } = applyMutation();
      resolve({ data: rows, error });
    },
  };

  return builder;
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(
    (_url: string, _key: string, options?: { global?: { headers?: Record<string, string> } }) => {
      if (options?.global?.headers?.Authorization) {
        return {
          from: (table: keyof InMemoryDb) => createQueryBuilder(table),
          rpc: mockRpc,
        };
      }
      return {
        auth: {
          getUser: mockGetUser,
        },
      };
    }
  ),
}));

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

const TEST_ENV = {
  PORT: 3001,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
  WEB_URL: 'http://localhost:5173',
};

describe('Placements eligibility unit checks', () => {
  it('passes when student meets all rules and rejects already placed when restricted', () => {
    const student = {
      userId: 'stu-1',
      fullName: 'Student One',
      rollNumber: 'RMK001',
      department: 'CSE',
      program: 'B.Tech',
      batch: '2027',
      graduationYear: 2027,
      cgpa: 8.6,
      activeBacklogs: 0,
      academicStanding: 'good' as const,
      resumeUrl: null,
    };
    const rule = {
      minCgpa: 7.5,
      maxActiveBacklogs: 0,
      allowedDepartments: ['CSE', 'IT'],
      allowedPrograms: ['B.Tech'],
      allowedBatches: ['2027'],
      allowedGraduationYears: [2027],
      allowAlreadyPlaced: false,
      additionalRequirements: null,
    };

    expect(evaluateEligibility(student, rule, false).eligible).toBe(true);
    const placedCheck = evaluateEligibility(student, rule, true);
    expect(placedCheck.eligible).toBe(false);
    expect(placedCheck.reasons[0]).toContain('Placement Policy');
  });
});

describe('CampusOps Placements End-to-End API Workflows', () => {
  const app = createApp(TEST_ENV);

  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: null, error: null });
    dbState.current = {
      memberships: [
        { user_id: 'officer-1', tenant_id: 'tenant-1', role: 'placement_officer', status: 'active', deleted_at: null },
        { user_id: 'stu-eligible', tenant_id: 'tenant-1', role: 'student', status: 'active', deleted_at: null },
        { user_id: 'stu-ineligible', tenant_id: 'tenant-1', role: 'student', status: 'active', deleted_at: null },
      ],
      people: [
        { id: 'officer-1', full_name: 'Placement Officer', role: 'placement_officer' },
        { id: 'stu-eligible', full_name: 'Aarav Demo', role: 'student' },
        { id: 'stu-ineligible', full_name: 'Rohan Demo', role: 'student' },
      ],
      placement_student_profiles: [
        {
          id: 'sp-1',
          user_id: 'stu-eligible',
          roll_number: 'RMK001',
          department: 'CSE',
          program: 'B.Tech',
          batch: '2027',
          graduation_year: 2027,
          cgpa: 8.9,
          active_backlogs: 0,
          academic_standing: 'good',
          resume_url: 'https://example.edu/aarav.pdf',
        },
        {
          id: 'sp-2',
          user_id: 'stu-ineligible',
          roll_number: 'RMK002',
          department: 'MECH',
          program: 'B.Tech',
          batch: '2027',
          graduation_year: 2027,
          cgpa: 6.8,
          active_backlogs: 1,
          academic_standing: 'good',
          resume_url: null,
        },
      ],
      placement_companies: [],
      placement_drives: [],
      placement_eligibility_rules: [],
      placement_applications: [],
      placement_interviews: [],
      placement_offers: [],
    };
  });

  function asUser(userId: string, role: string) {
    dbState.activeUserId = userId;
    dbState.activeRole = role;
    const token = makeJwt({ sub: userId, tenant_id: 'tenant-1', user_role: role });
    mockGetUser.mockResolvedValue({
      data: { user: { id: userId, app_metadata: {} } },
      error: null,
    });
    return token;
  }

  it('executes complete Officer and Student workflows plus authorization & isolation checks', async () => {
    const officerToken = asUser('officer-1', 'placement_officer');

    // 1. Create and edit a company
    const createCoRes = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        name: 'CloudScale Systems',
        industry: 'Cloud SaaS',
        location: 'Chennai',
        tier: 'dream',
        packageRangeLpa: '12 - 16 LPA',
        contactName: 'Priya Menon',
        contactEmail: 'campus@cloudscale.test',
      });
    expect(createCoRes.status).toBe(201);
    const companyId = createCoRes.body.data.id as string;

    const editCoRes = await request(app)
      .patch(`/api/placements/companies/${companyId}`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ location: 'Bengaluru' });
    expect(editCoRes.status).toBe(200);
    expect(editCoRes.body.data.location).toBe('Bengaluru');

    // 2. Create a placement drive and configure eligibility
    const deadline = new Date(Date.now() + 7 * 86400000).toISOString();
    const createDriveRes = await request(app)
      .post('/api/placements/drives')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        companyId,
        title: 'CloudScale 2027 Campus Drive',
        roleTitle: 'SDE I',
        employmentType: 'full_time',
        jobDescription: 'Build backend services.',
        workLocation: 'Bengaluru',
        ctcLpa: 14.5,
        openingsCount: 4,
        applicationDeadline: deadline,
        status: 'open',
        eligibility: {
          minCgpa: 7.5,
          maxActiveBacklogs: 0,
          allowedDepartments: ['CSE', 'IT'],
          allowedPrograms: ['B.Tech'],
          allowedBatches: ['2027'],
          allowedGraduationYears: [2027],
          allowAlreadyPlaced: false,
        },
      });
    expect(createDriveRes.status).toBe(201);
    const driveId = createDriveRes.body.data.id as string;

    // 3. Verify eligible and ineligible students via eligibility pool
    const poolRes = await request(app)
      .get(`/api/placements/drives/${driveId}/eligibility-pool`)
      .set('Authorization', `Bearer ${officerToken}`);
    expect(poolRes.status).toBe(200);
    const eligibleRow = poolRes.body.data.find(
      (x: { student: { userId: string } }) => x.student.userId === 'stu-eligible'
    );
    const ineligibleRow = poolRes.body.data.find(
      (x: { student: { userId: string } }) => x.student.userId === 'stu-ineligible'
    );
    expect(eligibleRow.evaluation.eligible).toBe(true);
    expect(ineligibleRow.evaluation.eligible).toBe(false);

    // 4. Student workflows: ineligible rejected (422), eligible applies, withdraws, re-applies
    const ineligibleToken = asUser('stu-ineligible', 'student');
    const badApplyRes = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${ineligibleToken}`)
      .send({});
    expect(badApplyRes.status).toBe(422);
    expect(badApplyRes.body.error.code).toBe('NOT_ELIGIBLE');

    const studentToken = asUser('stu-eligible', 'student');
    const applyRes1 = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ coverNote: 'First application' });
    expect(applyRes1.status).toBe(201);
    const firstAppId = applyRes1.body.data.id as string;

    // Withdraw
    const withdrawRes = await request(app)
      .post(`/api/placements/applications/${firstAppId}/withdraw`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(withdrawRes.status).toBe(200);
    expect(withdrawRes.body.data.stage).toBe('withdrawn');

    // Re-apply after withdrawal succeeds cleanly, and second active apply returns 409 DUPLICATE_APPLICATION
    const applyRes2 = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ coverNote: 'Re-applied' });
    expect(applyRes2.status).toBe(201);
    const appId = applyRes2.body.data.id as string;

    const dupApplyRes = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ coverNote: 'Duplicate' });
    expect(dupApplyRes.status).toBe(409);
    expect(dupApplyRes.body.error.code).toBe('DUPLICATE_APPLICATION');

    // Cross-student isolation: ineligible student cannot see or withdraw eligible student's application
    asUser('stu-ineligible', 'student');
    const crossWithdrawRes = await request(app)
      .post(`/api/placements/applications/${appId}/withdraw`)
      .set('Authorization', `Bearer ${ineligibleToken}`);
    expect([403, 404]).toContain(crossWithdrawRes.status);
    expect(
      dbState.current!.placement_applications.find((a) => a.id === appId)?.stage
    ).toBe('applied');

    // Student cannot access officer-only endpoints
    const stuCreateCo = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${ineligibleToken}`)
      .send({
        name: 'Hack',
        industry: 'IT',
        location: 'BLR',
        contactName: 'X',
        contactEmail: 'x@x.test',
      });
    expect(stuCreateCo.status).toBe(403);

    const stuReports = await request(app)
      .get('/api/placements/reports')
      .set('Authorization', `Bearer ${ineligibleToken}`);
    expect(stuReports.status).toBe(403);

    // 5. Officer reviews application and shortlists
    asUser('officer-1', 'placement_officer');
    const shortlistRes = await request(app)
      .patch(`/api/placements/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ stage: 'shortlisted', officerNotes: 'Strong DSA score' });
    expect(shortlistRes.status).toBe(200);
    expect(shortlistRes.body.data.stage).toBe('shortlisted');

    // 6. Officer schedules interview, reschedules, and records feedback
    const scheduleRes = await request(app)
      .post(`/api/placements/applications/${appId}/interviews`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        roundNumber: 1,
        roundName: 'Technical Round 1',
        mode: 'online',
        scheduledAt: new Date(Date.now() + 2 * 86400000).toISOString(),
        durationMinutes: 45,
        locationOrLink: 'https://meet.example.test/r1',
        interviewerName: 'Vikram',
      });
    expect(scheduleRes.status).toBe(201);
    const interviewId = scheduleRes.body.data.id as string;

    const rescheduleRes = await request(app)
      .patch(`/api/placements/interviews/${interviewId}`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        mode: 'in_person',
        locationOrLink: 'Placement Seminar Hall',
        durationMinutes: 60,
      });
    expect(rescheduleRes.status).toBe(200);
    expect(rescheduleRes.body.data.mode).toBe('in_person');

    const feedbackRes = await request(app)
      .patch(`/api/placements/interviews/${interviewId}`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ result: 'passed', score: 92, feedback: 'Clear distributed systems design.' });
    expect(feedbackRes.status).toBe(200);
    expect(feedbackRes.body.data.result).toBe('passed');

    // 7. Officer issues offer, edits package details, and student accepts
    const offerRes = await request(app)
      .post(`/api/placements/applications/${appId}/offer`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        offeredRole: 'SDE I',
        packageCtcLpa: 14.5,
        offerReference: 'CS-2027-001',
      });
    expect(offerRes.status).toBe(201);
    const offerId = offerRes.body.data.id as string;

    const editOfferRes = await request(app)
      .patch(`/api/placements/offers/${offerId}`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ packageCtcLpa: 15.0 });
    expect(editOfferRes.status).toBe(200);
    expect(editOfferRes.body.data.packageCtcLpa).toBe(15.0);

    // Cross-student isolation on offer and officer-only offer edit
    asUser('stu-ineligible', 'student');
    const stuEditOfferRes = await request(app)
      .patch(`/api/placements/offers/${offerId}`)
      .set('Authorization', `Bearer ${ineligibleToken}`)
      .send({ packageCtcLpa: 99.0 });
    expect(stuEditOfferRes.status).toBe(403);

    const crossOfferRes = await request(app)
      .patch(`/api/placements/offers/${offerId}/status`)
      .set('Authorization', `Bearer ${ineligibleToken}`)
      .send({ status: 'accepted' });
    expect([403, 404]).toContain(crossOfferRes.status);
    expect(
      dbState.current!.placement_offers.find((o) => o.id === offerId)?.status
    ).toBe('pending');

    // Eligible student accepts offer
    asUser('stu-eligible', 'student');
    const acceptRes = await request(app)
      .patch(`/api/placements/offers/${offerId}/status`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'accepted' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe('accepted');

    // 8. Verify analytics reports reflect the placed student & package
    asUser('officer-1', 'placement_officer');
    const reportsRes = await request(app)
      .get('/api/placements/reports')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(reportsRes.status).toBe(200);
    expect(reportsRes.body.data.metrics.placedStudents).toBe(1);
    expect(reportsRes.body.data.metrics.placementPercentage).toBe(50);
    expect(reportsRes.body.data.metrics.highestPackageLpa).toBe(15.0);
    expect(reportsRes.body.data.metrics.medianPackageLpa).toBe(15.0);
    expect(reportsRes.body.data.metrics.minPackageLpa).toBe(15.0);
    expect(reportsRes.body.data.companyReports[0].acceptedOffersCount).toBe(1);
    expect(reportsRes.body.data.departmentReports.find((d: { department: string }) => d.department === 'CSE').placedStudents).toBe(1);
  });

  it('resolves authoritative student academic data from institutional enrollments without duplicate placement profile columns', async () => {
    dbState.current = {
      memberships: [
        { user_id: 'officer-1', tenant_id: 'tenant-1', role: 'placement_officer', status: 'active', deleted_at: null },
        { user_id: 'stu-enrolled', tenant_id: 'tenant-1', role: 'student', status: 'active', deleted_at: null },
      ],
      people: [
        { id: 'officer-1', full_name: 'Placement Officer', role: 'placement_officer' },
        { id: 'stu-enrolled', full_name: 'Divya Enrolled', role: 'student' },
      ],
      departments: [{ id: 'dept-1', tenant_id: 'tenant-1', name: 'Computer Science', code: 'CSE' }],
      programs: [
        {
          id: 'prog-1',
          tenant_id: 'tenant-1',
          department_id: 'dept-1',
          name: 'B.Tech',
          degree_type: 'UG',
          duration_years: 4,
        },
      ],
      batches: [
        {
          id: 'batch-1',
          tenant_id: 'tenant-1',
          program_id: 'prog-1',
          name: '2027',
          academic_year: '2023-2027',
          semester: 7,
          section: 'A',
        },
      ],
      student_enrollments: [
        {
          id: 'enr-1',
          tenant_id: 'tenant-1',
          student_user_id: 'stu-enrolled',
          batch_id: 'batch-1',
          roll_number: '23CSE101',
          cgpa: 9.15,
          created_at: new Date().toISOString(),
        },
      ],
      placement_student_profiles: [],
      placement_companies: [
        {
          id: 'co-1',
          tenant_id: 'tenant-1',
          name: 'FinGrid Tech',
          industry: 'Fintech',
          location: 'Chennai',
          tier: 'dream',
          contact_name: 'HR',
          contact_email: 'hr@fingrid.test',
          status: 'active',
        },
      ],
      placement_drives: [
        {
          id: 'dr-1',
          tenant_id: 'tenant-1',
          company_id: 'co-1',
          title: 'FinGrid 2027',
          role_title: 'Platform Engineer',
          employment_type: 'full_time',
          job_description: 'Cloud systems',
          work_location: 'Chennai',
          ctc_lpa: 18,
          openings_count: 2,
          application_deadline: new Date(Date.now() + 86400000).toISOString(),
          status: 'open',
        },
      ],
      placement_eligibility_rules: [
        {
          id: 'rule-1',
          tenant_id: 'tenant-1',
          drive_id: 'dr-1',
          min_cgpa: 8.5,
          max_active_backlogs: 0,
          allowed_departments: ['CSE'],
          allowed_programs: ['B.Tech'],
          allowed_batches: ['2027'],
          allowed_graduation_years: [2027],
          allow_already_placed: false,
        },
      ],
      placement_applications: [],
      placement_interviews: [],
      placement_offers: [],
    };

    const officerToken = asUser('officer-1', 'placement_officer');
    const poolRes = await request(app)
      .get('/api/placements/drives/dr-1/eligibility-pool')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(poolRes.status).toBe(200);
    expect(poolRes.body.data).toHaveLength(1);
    expect(poolRes.body.data[0].student.rollNumber).toBe('23CSE101');
    expect(poolRes.body.data[0].student.cgpa).toBe(9.15);
    expect(poolRes.body.data[0].student.department).toBe('CSE');
    expect(poolRes.body.data[0].student.academicSource).toBe('institutional_ops');
    expect(poolRes.body.data[0].evaluation.eligible).toBe(true);

    // Enrolled student can update resume without pre-existing placement_student_profiles row and apply
    const stuToken = asUser('stu-enrolled', 'student');
    const resumeRes = await request(app)
      .patch('/api/placements/student-profiles/me/resume')
      .set('Authorization', `Bearer ${stuToken}`)
      .send({ resumeUrl: 'https://example.edu/divya.pdf' });
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.resumeUrl).toBe('https://example.edu/divya.pdf');

    const storedProfile = dbState.current!.placement_student_profiles[0];
    expect(storedProfile.enrollment_id).toBe('enr-1');
    expect(storedProfile.roll_number).toBeUndefined();

    const applyRes = await request(app)
      .post('/api/placements/drives/dr-1/apply')
      .set('Authorization', `Bearer ${stuToken}`)
      .send({});
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.data.resume_url).toBe('https://example.edu/divya.pdf');
  });
});
