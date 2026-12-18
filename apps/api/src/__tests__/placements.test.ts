import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { evaluateEligibility } from '../modules/placements/placements.eligibility.js';

type Row = Record<string, unknown>;

interface InMemoryDb {
  memberships: Row[];
  people: Row[];
  profiles: Row[];
  student_enrollments?: Row[];
  batches?: Row[];
  programs?: Row[];
  departments?: Row[];
  placement_student_profiles: Row[];
  placement_companies: Row[];
  placement_drives: Row[];
  placement_eligibility_rules: Row[];
  placement_applications: Row[];
  placement_application_history: Row[];
  placement_interviews: Row[];
  placement_offers: Row[];
}

const dbState: {
  current: InMemoryDb | null;
  activeUserId: string;
  activeRole: string;
  activeTenantId: string;
} = {
  current: null,
  activeUserId: '',
  activeRole: '',
  activeTenantId: '',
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
  let limitCount: number | null = null;

  const execSelect = (): { rows: Row[]; error: { code: string; message: string } | null } => {
    const store = dbState.current!;
    const tableRows = store[table];
    if (!Array.isArray(tableRows)) {
      return {
        rows: [],
        error: { code: '42P01', message: `relation "public.${table}" does not exist` },
      };
    }

    let rows = [...tableRows];

    // Enforce tenant isolation on all tenant-scoped tables (simulating RLS app.tenant_id())
    rows = rows.filter((r) => !r.tenant_id || r.tenant_id === dbState.activeTenantId);

    // Enforce student row-level privacy (simulating RLS policies)
    if (dbState.activeRole === 'student') {
      if (table === 'placement_applications' || table === 'placement_offers') {
        rows = rows.filter((r) => r.student_user_id === dbState.activeUserId);
      } else if (table === 'placement_student_profiles') {
        rows = rows.filter((r) => r.user_id === dbState.activeUserId);
      } else if (table === 'student_enrollments') {
        rows = rows.filter((r) => r.student_user_id === dbState.activeUserId);
      } else if (table === 'profiles') {
        rows = rows.filter((r) => r.id === dbState.activeUserId);
      } else if (table === 'placement_drives') {
        rows = rows.filter((r) => ['open', 'closed', 'completed'].includes(String(r.status)));
      } else if (table === 'placement_interviews') {
        const ownAppIds = new Set(
          store.placement_applications
            .filter(
              (a) =>
                a.tenant_id === dbState.activeTenantId &&
                a.student_user_id === dbState.activeUserId
            )
            .map((a) => a.id)
        );
        rows = rows.filter((r) => ownAppIds.has(r.application_id));
      } else if (table === 'placement_application_history') {
        const ownAppIds = new Set(
          store.placement_applications
            .filter(
              (a) =>
                a.tenant_id === dbState.activeTenantId &&
                a.student_user_id === dbState.activeUserId
            )
            .map((a) => a.id)
        );
        rows = rows.filter((r) => ownAppIds.has(r.application_id));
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
    if (limitCount !== null) {
      rows = rows.slice(0, limitCount);
    }
    return { rows, error: null };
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
      if (table === 'placement_companies') {
        const normName = String(pendingInsert.name ?? '').trim().toLowerCase();
        const dup = tableRows.some(
          (r) =>
            r.tenant_id === dbState.activeTenantId &&
            String(r.name ?? '').trim().toLowerCase() === normName
        );
        if (dup) {
          return { rows: [], error: { code: '23505', message: 'duplicate company name' } };
        }
      }
      if (table === 'placement_applications') {
        const dup = tableRows.some(
          (r) =>
            r.tenant_id === dbState.activeTenantId &&
            r.drive_id === pendingInsert!.drive_id &&
            r.student_user_id === pendingInsert!.student_user_id &&
            r.stage !== 'withdrawn'
        );
        if (dup) {
          return { rows: [], error: { code: '23505', message: 'duplicate application' } };
        }
      }

      const id = (pendingInsert.id as string | undefined) ?? crypto.randomUUID();
      const row: Row = {
        id,
        tenant_id: dbState.activeTenantId,
        created_at: now,
        updated_at: now,
        applied_at: now,
        issued_at: now,
        ...pendingInsert,
      };
      tableRows.push(row);

      if (table === 'placement_applications') {
        store.placement_application_history.push({
          id: crypto.randomUUID(),
          tenant_id: dbState.activeTenantId,
          application_id: id,
          from_stage: null,
          to_stage: row.stage ?? 'applied',
          note: row.cover_note ?? null,
          changed_by: dbState.activeUserId,
          created_at: now,
        });
      }

      return { rows: [row], error: null };
    }

    if (pendingUpsert) {
      const existingIdx = tableRows.findIndex(
        (r) =>
          r.tenant_id === dbState.activeTenantId &&
          (table === 'placement_eligibility_rules'
            ? r.drive_id === pendingUpsert!.drive_id
            : r.user_id === pendingUpsert!.user_id)
      );
      if (existingIdx >= 0) {
        const updated = { ...tableRows[existingIdx], ...pendingUpsert, updated_at: now };
        tableRows[existingIdx] = updated;
        return { rows: [updated], error: null };
      }
      const row: Row = {
        id: crypto.randomUUID(),
        tenant_id: dbState.activeTenantId,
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
        if (
          (!r.tenant_id || r.tenant_id === dbState.activeTenantId) &&
          filters.every((f) => f(r))
        ) {
          const prevStage = r.stage;
          const next: Row = { ...r, ...pendingUpdate, updated_at: now };
          updatedRows.push(next);
          if (table === 'placement_applications' && next.stage !== prevStage) {
            store.placement_application_history.push({
              id: crypto.randomUUID(),
              tenant_id: dbState.activeTenantId,
              application_id: r.id,
              from_stage: prevStage,
              to_stage: next.stage,
              note:
                next.stage === 'rejected'
                  ? next.rejection_reason ?? next.officer_notes ?? null
                  : next.officer_notes ?? null,
              changed_by: dbState.activeUserId,
              created_at: now,
            });
          }
          return next;
        }
        return r;
      }) as never;
      return { rows: updatedRows, error: null };
    }

    return execSelect();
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
      orderAsc = opts?.ascending !== false;
      return builder;
    },
    limit: (n: number) => {
      limitCount = n;
      return builder;
    },
    single: async () => {
      const res = applyMutation();
      if (res.error) return { data: null, error: res.error };
      if (res.rows.length === 0) {
        return { data: null, error: { code: 'PGRST116', message: 'Not found' } };
      }
      return { data: res.rows[0], error: null };
    },
    maybeSingle: async () => {
      const res = applyMutation();
      if (res.error) return { data: null, error: res.error };
      return { data: res.rows[0] ?? null, error: null };
    },
    then: (onFulfilled: (val: { data: Row[] | null; error: unknown }) => unknown) => {
      const res = applyMutation();
      return Promise.resolve({
        data: res.error ? null : res.rows,
        error: res.error,
      }).then(onFulfilled);
    },
  };

  return builder;
}

vi.mock('../core/supabase.js', () => ({
  createAnonClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
  createUserClient: () => ({
    from: (table: keyof InMemoryDb) => createQueryBuilder(table),
    rpc: mockRpc,
  }),
}));

const testEnv = {
  PORT: 3001,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  WEB_URL: 'http://localhost:5173',
};

function makeToken(userId: string, tenantId: string, role: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, tenant_id: tenantId, user_role: role })
  ).toString('base64url');
  return `${header}.${payload}.sig`;
}

function seedDb(): InMemoryDb {
  return {
    memberships: [
      { user_id: 'officer-1', tenant_id: 'tenant-1', role: 'placement_officer', status: 'active', deleted_at: null },
      { user_id: 'admin-1', tenant_id: 'tenant-1', role: 'institution_admin', status: 'active', deleted_at: null },
      { user_id: 'hod-1', tenant_id: 'tenant-1', role: 'hod', status: 'active', deleted_at: null },
      { user_id: 'stu-1', tenant_id: 'tenant-1', role: 'student', status: 'active', deleted_at: null },
      { user_id: 'stu-2', tenant_id: 'tenant-1', role: 'student', status: 'active', deleted_at: null },
      { user_id: 'officer-2', tenant_id: 'tenant-2', role: 'placement_officer', status: 'active', deleted_at: null },
    ],
    people: [
      { id: 'officer-1', tenant_id: 'tenant-1', full_name: 'Placement Officer', role: 'placement_officer' },
      { id: 'stu-1', tenant_id: 'tenant-1', full_name: 'Ananya Student', role: 'student' },
      { id: 'stu-2', tenant_id: 'tenant-1', full_name: 'Vikram Student', role: 'student' },
      { id: 'officer-2', tenant_id: 'tenant-2', full_name: 'Other Tenant Officer', role: 'placement_officer' },
    ],
    profiles: [
      { id: 'stu-1', tenant_id: 'tenant-1', full_name: 'Ananya Student', email: 'ananya@rmkec.test' },
      { id: 'stu-2', tenant_id: 'tenant-1', full_name: 'Vikram Student', email: 'vikram@rmkec.test' },
    ],
    departments: [{ id: 'dept-1', tenant_id: 'tenant-1', name: 'Computer Science', code: 'CSE' }],
    programs: [{ id: 'prog-1', tenant_id: 'tenant-1', department_id: 'dept-1', name: 'B.Tech', degree_type: 'UG', duration_years: 4 }],
    batches: [{ id: 'batch-1', tenant_id: 'tenant-1', program_id: 'prog-1', name: '2027', academic_year: '2023-2027', semester: 7, section: 'A' }],
    student_enrollments: [
      { id: 'enr-1', tenant_id: 'tenant-1', student_user_id: 'stu-1', batch_id: 'batch-1', roll_number: '24CS082', cgpa: 8.65, created_at: '2026-01-01T00:00:00Z' },
    ],
    placement_student_profiles: [
      {
        id: 'prof-1',
        tenant_id: 'tenant-1',
        user_id: 'stu-1',
        enrollment_id: 'enr-1',
        roll_number: null,
        department: null,
        program: null,
        batch: null,
        graduation_year: 2027,
        cgpa: null,
        active_backlogs: 0,
        academic_standing: 'good',
        skills: ['TypeScript', 'React'],
        resume_url: 'https://example.test/ananya.pdf',
        linkedin_url: null,
        portfolio_url: null,
        phone: null,
      },
      {
        id: 'prof-2',
        tenant_id: 'tenant-1',
        user_id: 'stu-2',
        enrollment_id: null,
        roll_number: '24CS099',
        department: 'CSE',
        program: 'B.Tech',
        batch: '2027',
        graduation_year: 2027,
        cgpa: 6.2,
        active_backlogs: 2,
        academic_standing: 'good',
        skills: ['Java'],
        resume_url: null,
        linkedin_url: null,
        portfolio_url: null,
        phone: null,
      },
    ],
    placement_companies: [
      {
        id: 'co-2',
        tenant_id: 'tenant-2',
        name: 'Tenant Two Corp',
        industry: 'Software',
        description: null,
        location: 'Mumbai',
        website: null,
        tier: 'core',
        package_range_lpa: null,
        contact_name: 'HR Two',
        contact_email: 'hr@t2.test',
        contact_phone: null,
        status: 'active',
        notes: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ],
    placement_drives: [],
    placement_eligibility_rules: [],
    placement_applications: [],
    placement_application_history: [],
    placement_interviews: [],
    placement_offers: [],
  };
}

describe('Placements Module API & Eligibility', () => {
  beforeEach(() => {
    dbState.current = seedDb();
    mockRpc.mockResolvedValue({ data: null, error: null });
    mockGetUser.mockImplementation(async (token: string) => {
      const payloadPart = token.split('.')[1];
      const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
      dbState.activeUserId = payload.sub;
      dbState.activeRole = payload.user_role;
      dbState.activeTenantId = payload.tenant_id;
      return { data: { user: { id: payload.sub, app_metadata: {} } }, error: null };
    });
  });

  it('evaluates eligibility rules accurately including case-insensitive dept matching', () => {
    const evalPass = evaluateEligibility(
      {
        userId: 'stu-1',
        fullName: 'Ananya',
        rollNumber: '24CS082',
        department: 'CSE',
        program: 'B.Tech',
        batch: '2027',
        graduationYear: 2027,
        cgpa: 8.65,
        activeBacklogs: 0,
        academicStanding: 'good',
        resumeUrl: null,
      },
      {
        minCgpa: 7.5,
        maxActiveBacklogs: 0,
        allowedDepartments: ['cse', 'IT'],
        allowedPrograms: ['B.Tech'],
        allowedBatches: [],
        allowedGraduationYears: [2027],
        allowAlreadyPlaced: false,
        additionalRequirements: null,
      },
      false
    );
    expect(evalPass.eligible).toBe(true);
    expect(evalPass.reasons).toEqual([]);

    const evalFail = evaluateEligibility(
      {
        userId: 'stu-2',
        fullName: 'Vikram',
        rollNumber: '24CS099',
        department: 'CSE',
        program: 'B.Tech',
        batch: '2027',
        graduationYear: 2027,
        cgpa: 6.2,
        activeBacklogs: 2,
        academicStanding: 'good',
        resumeUrl: null,
      },
      {
        minCgpa: 7.5,
        maxActiveBacklogs: 0,
        allowedDepartments: ['CSE'],
        allowedPrograms: ['B.Tech'],
        allowedBatches: [],
        allowedGraduationYears: [2027],
        allowAlreadyPlaced: false,
        additionalRequirements: null,
      },
      true
    );
    expect(evalFail.eligible).toBe(false);
    expect(evalFail.reasons.length).toBe(3);
  });

  it('resolves Institutional Ops academic catalog and student enrollments', async () => {
    const app = createApp(testEnv);
    const officerToken = makeToken('officer-1', 'tenant-1', 'placement_officer');

    const catRes = await request(app)
      .get('/api/placements/catalog')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.academicSource).toBe('institutional_ops');
    expect(catRes.body.data.departments[0].code).toBe('CSE');

    const profRes = await request(app)
      .get('/api/placements/student-profiles')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(profRes.status).toBe(200);
    const stu1 = profRes.body.data.find((p: Row) => p.userId === 'stu-1');
    expect(stu1.academicSource).toBe('institutional_ops');
    expect(stu1.cgpa).toBe(8.65);
    expect(stu1.rollNumber).toBe('24CS082');
  });

  it('enforces RBAC: blocks students from officer mutations and blocks cross-tenant access', async () => {
    const app = createApp(testEnv);
    const stuToken = makeToken('stu-1', 'tenant-1', 'student');
    const officer1Token = makeToken('officer-1', 'tenant-1', 'placement_officer');
    const officer2Token = makeToken('officer-2', 'tenant-2', 'placement_officer');

    const stuCreateCo = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${stuToken}`)
      .send({
        name: 'Blocked Co',
        industry: 'IT',
        location: 'Chennai',
        contactName: 'HR',
        contactEmail: 'hr@blocked.test',
      });
    expect(stuCreateCo.status).toBe(403);

    const stuOverview = await request(app)
      .get('/api/placements/overview')
      .set('Authorization', `Bearer ${stuToken}`);
    expect(stuOverview.status).toBe(403);

    // Officer 1 cannot see Tenant 2's companies
    const co1 = await request(app)
      .get('/api/placements/companies')
      .set('Authorization', `Bearer ${officer1Token}`);
    expect(co1.status).toBe(200);
    expect(co1.body.data).toEqual([]);

    // Officer 2 sees Tenant 2's company only
    const co2 = await request(app)
      .get('/api/placements/companies')
      .set('Authorization', `Bearer ${officer2Token}`);
    expect(co2.status).toBe(200);
    expect(co2.body.data).toHaveLength(1);
    expect(co2.body.data[0].name).toBe('Tenant Two Corp');
  });

  it('rejects invalid inputs and duplicate company names', async () => {
    const app = createApp(testEnv);
    const officerToken = makeToken('officer-1', 'tenant-1', 'placement_officer');

    const badCo = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ name: '', contactEmail: 'not-email' });
    expect(badCo.status).toBe(400);

    const okCo = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        name: 'Meridian Systems',
        industry: 'Cloud',
        location: 'Chennai',
        tier: 'dream',
        contactName: 'HR Lead',
        contactEmail: 'hr@meridian.test',
      });
    expect(okCo.status).toBe(201);

    const dupCo = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        name: 'meridian systems',
        industry: 'Cloud',
        location: 'Chennai',
        contactName: 'HR Lead',
        contactEmail: 'hr@meridian.test',
      });
    expect(dupCo.status).toBe(409);
    expect(dupCo.body.error.code).toBe('DUPLICATE_COMPANY');
  });

  it('runs complete end-to-end placement lifecycle and verifies analytics match records', async () => {
    const app = createApp(testEnv);
    const officerToken = makeToken('officer-1', 'tenant-1', 'placement_officer');
    const stu1Token = makeToken('stu-1', 'tenant-1', 'student');
    const stu2Token = makeToken('stu-2', 'tenant-1', 'student');
    const hodToken = makeToken('hod-1', 'tenant-1', 'hod');

    // 1. Create Company
    const coRes = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        name: 'Acme Cloud',
        industry: 'Cloud',
        description: 'Distributed systems platform',
        location: 'Chennai',
        tier: 'dream',
        contactName: 'Recruiter',
        contactEmail: 'hr@acme.test',
      });
    expect(coRes.status).toBe(201);
    const companyId = coRes.body.data.id;

    // 2. Create Open Drive
    const openAt = new Date(Date.now() - 86400000).toISOString();
    const deadline = new Date(Date.now() + 7 * 86400000).toISOString();
    const drRes = await request(app)
      .post('/api/placements/drives')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        companyId,
        title: 'Acme SDE 2027',
        roleTitle: 'SDE I',
        employmentType: 'full_time',
        workMode: 'hybrid',
        jobDescription: 'Backend TypeScript & Postgres engineering',
        workLocation: 'Chennai',
        ctcLpa: 12.5,
        openingsCount: 3,
        applicationOpenAt: openAt,
        applicationDeadline: deadline,
        status: 'open',
        eligibility: {
          minCgpa: 7.5,
          maxActiveBacklogs: 0,
          allowedDepartments: ['CSE'],
          allowedPrograms: ['B.Tech'],
          allowedBatches: [],
          allowedGraduationYears: [2027],
          allowAlreadyPlaced: false,
        },
      });
    expect(drRes.status).toBe(201);
    const driveId = drRes.body.data.id;

    // 3. Student 1 updates own self-service profile
    const meProfRes = await request(app)
      .patch('/api/placements/student-profiles/me')
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({
        skills: ['TypeScript', 'PostgreSQL', 'Node.js'],
        phone: '+91-9000000001',
      });
    expect(meProfRes.status).toBe(200);
    expect(meProfRes.body.data.skills).toContain('PostgreSQL');

    // 4. Student 2 (ineligible) blocked from applying
    const stu2Apply = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${stu2Token}`)
      .send({});
    expect(stu2Apply.status).toBe(422);
    expect(stu2Apply.body.error.code).toBe('NOT_ELIGIBLE');

    // 5. Student 1 applies, duplicate application rejected
    const stu1Apply = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({ coverNote: 'Excited to apply!' });
    expect(stu1Apply.status).toBe(201);
    const appId = stu1Apply.body.data.id;

    const dupApply = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({});
    expect(dupApply.status).toBe(409);

    // Student 2 cannot see Student 1's application
    const stu2Apps = await request(app)
      .get('/api/placements/applications')
      .set('Authorization', `Bearer ${stu2Token}`);
    expect(stu2Apps.status).toBe(200);
    expect(stu2Apps.body.data).toHaveLength(0);

    // 6. Officer advances stage -> shortlisted -> schedules interview -> updates interview
    const stageRes = await request(app)
      .patch(`/api/placements/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ stage: 'shortlisted', officerNotes: 'Strong DSA profile' });
    expect(stageRes.status).toBe(200);

    const ivRes = await request(app)
      .post(`/api/placements/applications/${appId}/interviews`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        roundNumber: 1,
        roundName: 'System Design',
        mode: 'online',
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        durationMinutes: 60,
        locationOrLink: 'https://meet.example.test/round1',
        interviewerName: 'Senior Architect',
      });
    expect(ivRes.status).toBe(201);
    const ivId = ivRes.body.data.id;

    const ivUpdate = await request(app)
      .patch(`/api/placements/interviews/${ivId}`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ result: 'passed', score: 92, feedback: 'Great architecture clarity' });
    expect(ivUpdate.status).toBe(200);
    expect(ivUpdate.body.data.result).toBe('passed');

    // 7. Officer issues offer, Student 1 accepts offer
    const offerRes = await request(app)
      .post(`/api/placements/applications/${appId}/offer`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        offeredRole: 'SDE I',
        packageCtcLpa: 12.5,
        offerReference: 'ACME-2027-01',
      });
    expect(offerRes.status).toBe(201);
    const offerId = offerRes.body.data.id;

    // Student 2 cannot respond to Student 1's offer
    const stu2Accept = await request(app)
      .patch(`/api/placements/offers/${offerId}/status`)
      .set('Authorization', `Bearer ${stu2Token}`)
      .send({ status: 'accepted' });
    expect(stu2Accept.status).toBe(404);

    // Student 1 accepts own offer
    const stu1Accept = await request(app)
      .patch(`/api/placements/offers/${offerId}/status`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({ status: 'accepted' });
    expect(stu1Accept.status).toBe(200);
    expect(stu1Accept.body.data.status).toBe('accepted');

    // 8. Verify HOD can read analytics and metrics match DB state
    const reportRes = await request(app)
      .get('/api/placements/reports')
      .set('Authorization', `Bearer ${hodToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.metrics.totalStudents).toBe(2);
    expect(reportRes.body.data.metrics.placedStudents).toBe(1);
    expect(reportRes.body.data.metrics.acceptedOffersCount).toBe(1);
    expect(reportRes.body.data.metrics.placementPercentage).toBe(50);
    expect(reportRes.body.data.metrics.averagePackageLpa).toBe(12.5);
    expect(reportRes.body.data.metrics.interviewRatePct).toBe(100);
    expect(reportRes.body.data.recentActivities.length).toBeGreaterThanOrEqual(3);
    expect(reportRes.body.data.batchReports.length).toBeGreaterThanOrEqual(1);
    expect(reportRes.body.data.upcomingDeadlines.length).toBe(1);
    const band10to15 = reportRes.body.data.packageDistribution.find(
      (b: { label: string; count: number }) => b.label === '10 - 15 LPA'
    );
    expect(band10to15?.count).toBe(1);

    // 9. Query filters, pagination, and UUID validation
    const filteredApps = await request(app)
      .get(`/api/placements/applications?companyId=${companyId}&batch=2027&page=1&pageSize=1`)
      .set('Authorization', `Bearer ${officerToken}`);
    expect(filteredApps.status).toBe(200);
    expect(filteredApps.body.data).toHaveLength(1);
    expect(filteredApps.body.data[0].batch).toBe('2027');
    expect(filteredApps.body.meta).toEqual({ page: 1, pageSize: 1, total: 1 });

    const invalidParam = await request(app)
      .get('/api/placements/companies/not-a-uuid')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(invalidParam.status).toBe(400);
    expect(invalidParam.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('blocks accepting an offer after its deadline or when already placed under single-offer policy', async () => {
    const app = createApp(testEnv);
    const officerToken = makeToken('officer-1', 'tenant-1', 'placement_officer');
    const stu1Token = makeToken('stu-1', 'tenant-1', 'student');

    const compRes = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        name: 'Beta Cloud',
        industry: 'Cloud',
        location: 'Bengaluru',
        contactName: 'Lead',
        contactEmail: 'lead@betacloud.test',
      });
    const companyId = compRes.body.data.id;

    const drRes = await request(app)
      .post('/api/placements/drives')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        companyId,
        title: 'Beta Cloud Drive',
        roleTitle: 'Cloud Engineer',
        jobDescription: 'Infrastructure automation',
        workLocation: 'Bengaluru',
        ctcLpa: 9.0,
        openingsCount: 2,
        applicationOpenAt: new Date(Date.now() - 86400000).toISOString(),
        applicationDeadline: new Date(Date.now() + 7 * 86400000).toISOString(),
        status: 'open',
        eligibility: { minCgpa: 7.0, maxActiveBacklogs: 0, allowAlreadyPlaced: false },
      });
    const driveId = drRes.body.data.id;

    const appRes = await request(app)
      .post(`/api/placements/drives/${driveId}/apply`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({});
    expect(appRes.status).toBe(201);

    const expiredOffer = await request(app)
      .post(`/api/placements/applications/${appRes.body.data.id}/offer`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        offeredRole: 'Cloud Engineer',
        packageCtcLpa: 9.0,
        offerDeadline: '2020-01-01',
      });
    expect(expiredOffer.status).toBe(201);

    const acceptExpired = await request(app)
      .patch(`/api/placements/offers/${expiredOffer.body.data.id}/status`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({ status: 'accepted' });
    expect(acceptExpired.status).toBe(422);
    expect(acceptExpired.body.error.code).toBe('OFFER_EXPIRED');

    // Extend deadline but add a second accepted offer -> single-offer policy blocks
    dbState.current!.placement_offers.push({
      id: crypto.randomUUID(),
      tenant_id: 'tenant-1',
      application_id: crypto.randomUUID(),
      drive_id: crypto.randomUUID(),
      company_id: companyId,
      student_user_id: 'stu-1',
      offered_role: 'Prior Offer',
      package_ctc_lpa: 11.0,
      status: 'accepted',
    });

    const patchDeadline = await request(app)
      .patch(`/api/placements/offers/${expiredOffer.body.data.id}`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ offerDeadline: '2099-12-31' });
    expect(patchDeadline.status).toBe(200);

    const acceptSecond = await request(app)
      .patch(`/api/placements/offers/${expiredOffer.body.data.id}/status`)
      .set('Authorization', `Bearer ${stu1Token}`)
      .send({ status: 'accepted' });
    expect(acceptSecond.status).toBe(422);
    expect(acceptSecond.body.error.code).toBe('ALREADY_PLACED');
  });
});
