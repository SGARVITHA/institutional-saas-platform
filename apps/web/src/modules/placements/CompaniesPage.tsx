import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Building2, ExternalLink, Eye, Pencil, Plus } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { ConfirmDialog } from './ConfirmDialog';
import { formatDate, formatLpa, labelize, statusBadgeVariant } from './placementHelpers';
import {
  placementsApi,
  type CompanyDetailRecord,
  type CompanyRecord,
  type CompanyStatus,
  type CompanyTier,
} from './placementsApi';

interface CompanyFormState {
  name: string;
  industry: string;
  description: string;
  location: string;
  website: string;
  tier: CompanyTier;
  packageRangeLpa: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: CompanyStatus;
  notes: string;
}

const EMPTY_FORM: CompanyFormState = {
  name: '',
  industry: '',
  description: '',
  location: '',
  website: '',
  tier: 'standard',
  packageRangeLpa: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  status: 'active',
  notes: '',
};

const PAGE_SIZE = 10;

export function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'drives'>('newest');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyRecord | null>(null);
  const [form, setForm] = useState<CompanyFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCompany, setDetailCompany] = useState<CompanyDetailRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<CompanyRecord | null>(null);
  const [archiving, setArchiving] = useState(false);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await placementsApi.listCompanies();
      setCompanies(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load companies.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = companies.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'drives') return b.driveCount - a.driveCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [companies, search, statusFilter, tierFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page, totalPages]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (company: CompanyRecord) => {
    setEditing(company);
    setForm({
      name: company.name,
      industry: company.industry,
      description: company.description ?? '',
      location: company.location,
      website: company.website ?? '',
      tier: company.tier,
      packageRangeLpa: company.packageRangeLpa ?? '',
      contactName: company.contactName,
      contactEmail: company.contactEmail,
      contactPhone: company.contactPhone ?? '',
      status: company.status,
      notes: company.notes ?? '',
    });
    setFormOpen(true);
  };

  const openDetail = async (companyId: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailCompany(null);
    try {
      const detail = await placementsApi.getCompanyDetail(companyId);
      setDetailCompany(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load company details.');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        industry: form.industry.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        website: form.website.trim(),
        tier: form.tier,
        packageRangeLpa: form.packageRangeLpa.trim(),
        contactName: form.contactName.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        status: form.status,
        notes: form.notes.trim(),
      };
      if (editing) {
        await placementsApi.updateCompany(editing.id, payload);
        setNotice(`${form.name} updated.`);
      } else {
        await placementsApi.createCompany(payload);
        setNotice(`${form.name} registered.`);
      }
      setFormOpen(false);
      await loadCompanies();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save company.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    setError(null);
    try {
      await placementsApi.updateCompany(archiveTarget.id, { status: 'archived' });
      setNotice(`${archiveTarget.name} archived.`);
      setArchiveTarget(null);
      await loadCompanies();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive company.');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Companies' }]} />

      <PageHeader
        title="Partner Companies"
        subtitle="Manage visiting recruiters, company contacts, tiers, and associated drives."
        actions={
          <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Add Company
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="md">
        <div className="flex flex-col md:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearch('');
              setPage(1);
            }}
            placeholder="Search by company, industry, location, or contact..."
            className="flex-1"
          />
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'archived', label: 'Archived' },
              { value: 'blacklisted', label: 'Blacklisted' },
            ]}
            className="w-full md:w-44"
          />
          <Select
            aria-label="Filter by tier"
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Tiers' },
              { value: 'super_dream', label: 'Super Dream' },
              { value: 'dream', label: 'Dream' },
              { value: 'core', label: 'Core' },
              { value: 'standard', label: 'Standard' },
            ]}
            className="w-full md:w-44"
          />
          <Select
            aria-label="Sort companies"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'newest' | 'name' | 'drives');
              setPage(1);
            }}
            options={[
              { value: 'newest', label: 'Newest First' },
              { value: 'name', label: 'Name (A-Z)' },
              { value: 'drives', label: 'Most Drives' },
            ]}
            className="w-full md:w-44"
          />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : paged.length === 0 ? (
        <EmptyState
          title="No companies match your filters"
          description="Register a partner organization to begin scheduling placement drives."
          icon={<Building2 className="h-5 w-5" />}
          action={
            <Button variant="primary" onClick={openCreate}>
              Add First Company
            </Button>
          }
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Company</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Tier & Package</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">HR Contact</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Drives</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Status</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {paged.map((c) => (
                  <tr key={c.id} className="hover:bg-ivory transition-colors">
                    <td className="py-3 px-4">
                      <p className="text-[14px] font-semibold text-text">{c.name}</p>
                      <p className="text-[12px] text-text-2">
                        {c.industry} · {c.location}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={statusBadgeVariant(c.tier)}>{labelize(c.tier)}</Badge>
                      {c.packageRangeLpa && (
                        <p className="text-[12px] text-text-2 num mt-1">{c.packageRangeLpa}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[13px] text-text">{c.contactName}</p>
                      <p className="text-[12px] text-text-2">{c.contactEmail}</p>
                    </td>
                    <td className="py-3 px-4 text-[13px] text-text-2 num">
                      {c.driveCount} total ({c.openDriveCount} open)
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={statusBadgeVariant(c.status)}>{labelize(c.status)}</Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={() => void openDetail(c.id)}
                        >
                          Details
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => openEdit(c)}
                        >
                          Edit
                        </Button>
                        {c.status !== 'archived' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<Archive className="h-3.5 w-3.5" />}
                            onClick={() => setArchiveTarget(c)}
                          >
                            Archive
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-[13px] text-text-2">
              <span className="num">
                Page {Math.min(page, totalPages)} of {totalPages} ({filtered.length} companies)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Add / Edit Company Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Partner Company'}
        className="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="co-name" label="Company Name" required>
              <TextInput
                id="co-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="co-industry" label="Industry" required>
              <TextInput
                id="co-industry"
                value={form.industry}
                onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="co-location" label="Headquarters / Location" required>
              <TextInput
                id="co-location"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="co-website" label="Website">
              <TextInput
                id="co-website"
                type="url"
                placeholder="https://"
                value={form.website}
                onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
              />
            </FormField>
            <FormField id="co-tier" label="Tier" required>
              <Select
                id="co-tier"
                value={form.tier}
                onChange={(e) => setForm((f) => ({ ...f, tier: e.target.value as CompanyTier }))}
                options={[
                  { value: 'super_dream', label: 'Super Dream' },
                  { value: 'dream', label: 'Dream' },
                  { value: 'core', label: 'Core' },
                  { value: 'standard', label: 'Standard' },
                ]}
              />
            </FormField>
            <FormField id="co-pkg" label="Package Range (LPA)">
              <TextInput
                id="co-pkg"
                placeholder="e.g., 10 - 14 LPA"
                value={form.packageRangeLpa}
                onChange={(e) => setForm((f) => ({ ...f, packageRangeLpa: e.target.value }))}
              />
            </FormField>
            <FormField id="co-cname" label="Contact Person" required>
              <TextInput
                id="co-cname"
                value={form.contactName}
                onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="co-cemail" label="Contact Email" required>
              <TextInput
                id="co-cemail"
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="co-cphone" label="Contact Phone">
              <TextInput
                id="co-cphone"
                value={form.contactPhone}
                onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
              />
            </FormField>
            <FormField id="co-status" label="Status" required>
              <Select
                id="co-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as CompanyStatus }))}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                  { value: 'archived', label: 'Archived' },
                  { value: 'blacklisted', label: 'Blacklisted' },
                ]}
              />
            </FormField>
          </div>

          <FormField id="co-desc" label="Company Description">
            <textarea
              id="co-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface p-3 text-[14px] text-text"
              placeholder="Overview of company domain and hiring focus..."
            />
          </FormField>

          <FormField id="co-notes" label="Internal Notes">
            <textarea
              id="co-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface p-3 text-[14px] text-text"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editing ? 'Update Company' : 'Save Company'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Company Detail Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailCompany?.name ?? 'Company Details'}
        description={detailCompany ? `${detailCompany.industry} · ${detailCompany.location}` : undefined}
        className="max-w-2xl"
      >
        {detailLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : detailCompany ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusBadgeVariant(detailCompany.tier)}>
                {labelize(detailCompany.tier)}
              </Badge>
              <Badge variant={statusBadgeVariant(detailCompany.status)}>
                {labelize(detailCompany.status)}
              </Badge>
              {detailCompany.website && (
                <a
                  href={detailCompany.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[13px] text-terracotta-600 hover:underline"
                >
                  Visit website <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {detailCompany.description && (
              <p className="text-[14px] text-text-2">{detailCompany.description}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-(--radius-control) bg-surface-2 border border-border text-[13px]">
              <div>
                <p className="text-text-2 text-[12px]">Primary HR Contact</p>
                <p className="font-medium text-text">{detailCompany.contactName}</p>
                <p className="text-text-2">{detailCompany.contactEmail}</p>
                {detailCompany.contactPhone && (
                  <p className="text-text-2 num">{detailCompany.contactPhone}</p>
                )}
              </div>
              <div>
                <p className="text-text-2 text-[12px]">Recruitment Summary</p>
                <p className="font-medium text-text num">
                  {detailCompany.drives.length} Placement Drives
                </p>
                {detailCompany.packageRangeLpa && (
                  <p className="text-text-2 num">Range: {detailCompany.packageRangeLpa}</p>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-text mb-2">Associated Drives</h3>
              {detailCompany.drives.length === 0 ? (
                <p className="text-[13px] text-text-2">No drives created for this company yet.</p>
              ) : (
                <div className="divide-y divide-divider border border-border rounded-(--radius-control) px-3">
                  {detailCompany.drives.map((d) => (
                    <div key={d.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-medium text-text">{d.title}</p>
                        <p className="text-[12px] text-text-2 num">
                          {d.roleTitle} · {formatLpa(d.ctcLpa)} · Deadline {formatDate(d.applicationDeadline)}
                        </p>
                      </div>
                      <Badge variant={statusBadgeVariant(d.status)}>{labelize(d.status)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={`Archive ${archiveTarget?.name ?? 'company'}?`}
        description="Archived companies remain in historical reports but are marked inactive for new drives."
        confirmLabel="Archive Company"
        confirmVariant="danger"
        loading={archiving}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => void handleArchive()}
      />
    </div>
  );
}
