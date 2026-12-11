import { describe, expect, it } from 'vitest';
import { devPlacementsMock } from '../devPlacementsMock';

describe('devPlacementsMock workflows', () => {
  it('supports company creation, drive creation, eligibility pool, interview scheduling, offer issue & edit', async () => {
    const company = await devPlacementsMock.createCompany({
      name: 'Preview Tech',
      industry: 'SaaS',
      location: 'Chennai',
      tier: 'dream',
      contactName: 'HR Lead',
      contactEmail: 'hr@preview.test',
    });
    expect(company.name).toBe('Preview Tech');

    const drive = await devPlacementsMock.createDrive({
      companyId: company.id,
      title: 'Preview Campus Drive',
      roleTitle: 'SDE I',
      employmentType: 'full_time',
      jobDescription: 'Build APIs.',
      workLocation: 'Chennai',
      ctcLpa: 15,
      openingsCount: 3,
      applicationDeadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      status: 'open',
      eligibility: {
        minCgpa: 7.5,
        maxActiveBacklogs: 0,
        allowedDepartments: ['CSE', 'IT'],
        allowedPrograms: ['B.Tech'],
        allowedBatches: ['2027'],
        allowedGraduationYears: [2027],
        allowAlreadyPlaced: false,
        additionalRequirements: null,
      },
    });
    expect(drive.companyName).toBe('Preview Tech');

    const pool = await devPlacementsMock.getEligibilityPool(drive.id);
    expect(pool.some((p) => p.evaluation.eligible)).toBe(true);
    expect(pool.some((p) => !p.evaluation.eligible)).toBe(true);

    const applied = await devPlacementsMock.applyToDrive(drive.id, {
      coverNote: 'Preview apply',
    });
    expect(applied.stage).toBe('applied');

    const withdrawn = await devPlacementsMock.withdrawApplication(applied.id);
    expect(withdrawn.stage).toBe('withdrawn');

    const reapplied = await devPlacementsMock.applyToDrive(drive.id, {
      coverNote: 'Preview re-apply',
    });
    expect(reapplied.stage).toBe('applied');

    const iv = await devPlacementsMock.scheduleInterview(reapplied.id, {
      roundNumber: 1,
      roundName: 'Tech Round',
      mode: 'online',
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      durationMinutes: 45,
    });
    expect(iv.result).toBe('scheduled');

    const rescheduled = await devPlacementsMock.updateInterview(iv.id, {
      mode: 'in_person',
      locationOrLink: 'Seminar Hall B',
      result: 'passed',
      score: 90,
      feedback: 'Solid design',
    });
    expect(rescheduled.mode).toBe('in_person');
    expect(rescheduled.result).toBe('passed');

    const offer = await devPlacementsMock.issueOffer(reapplied.id, {
      offeredRole: 'SDE I',
      packageCtcLpa: 15,
    });
    expect(offer.status).toBe('pending');

    const edited = await devPlacementsMock.updateOfferDetails(offer.id, {
      packageCtcLpa: 16.5,
    });
    expect(edited.packageCtcLpa).toBe(16.5);

    const accepted = await devPlacementsMock.updateOfferStatus(offer.id, 'accepted');
    expect(accepted.status).toBe('accepted');

    const report = await devPlacementsMock.getReports();
    expect(report.metrics.placedStudents).toBeGreaterThanOrEqual(2);
    expect(report.metrics.medianPackageLpa).toBeGreaterThan(0);
  });
});
