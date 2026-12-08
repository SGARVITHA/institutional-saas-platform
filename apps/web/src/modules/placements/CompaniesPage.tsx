import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Building2,
  ExternalLink,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { usePlacementBasePath } from './PlacementPathContext';
import {
  archiveCompany,
  createCompany,
  getCompanyDetail,
  listCompanies,
  restoreCompany,
  updateCompany,
  type CompanyPayload,
  type CompanyRecord,
  type DriveRecord,
} from './placementsApi';
import { DRIVE_STATUS_META, formatShortDate } from './placementStatus';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
];

const EMPTY_FORM: CompanyPayload = {
  name: '',
  industry: '',
  website: '',
  location: '',
  description: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
};

export function CompaniesPage() {
  const basePath = usePlacementBasePath();
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; tone: 'success' | 'danger' } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyRecord | null>(null);
  const [formState, setFormState] = useState<CompanyPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<{
    company: CompanyRecord;
    drives: DriveRecord[];
    history: { totalDrives: number; totalApplications: number; totalSelected: number };
  } | null>(null);

  const pageSize = 20;

  const fetchCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCompanies({
        page,
        pageSize,
        search: search || undefined,
        status: statusFilter || undefined,
      });
      setCompanies(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load companies.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void fetchCompanies();
  }, [fetchCompanies]);

  function openCreateModal() {
    setEditingCompany(null);
    setFormState(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(company: CompanyRecord) {
    setEditingCompany(company);
    setFormState({
      name: company.name,
      industry: company.industry,
      website: company.website ?? '',
      location: company.location,
      description: company.description ?? '',
      contactName: company.contactName ?? '',
      contactEmail: company.contactEmail ?? '',
      contactPhone: company.contactPhone ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  }

  async function openDetail(company: CompanyRecord) {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const res = await getCompanyDetail(company.id);
      setDetailData(res);
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Unable to load company details.',
        tone: 'danger',
      });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editingCompany) {
        await updateCompany(editingCompany.id, formState);
        setToast({ title: `Updated ${formState.name}.`, tone: 'success' });
      } else {
        await createCompany(formState);
        setToast({ title: `Registered ${formState.name}.`, tone: 'success' });
      }
      setFormOpen(false);
      await fetchCompanies();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save company.');
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveToggle(company: CompanyRecord) {
    try {
      if (company.status === 'active') {
        await archiveCompany(company.id);
        setToast({ title: `${company.name} archived.`, tone: 'success' });
      } else {
        await restoreCompany(company.id);
        setToast({ title: `${company.name} restored to active.`, tone: 'success' });
      }
      await fetchCompanies();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Failed to update company status.',
        tone: 'danger',
      });
    }
  }

  const columns: DataTableColumn<CompanyRecord>[] = [
    {
      key: 'name',
      header: 'Organization',
      render: (c) => (
        <div>
          <button
            type="button"
            onClick={() => void openDetail(c)}
            className="font-semibold text-text hover:text-terracotta-600 text-left cursor-pointer"
          >
            {c.name}
          </button>
          <p className="text-[12px] text-text-2">{c.industry}</p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (c) => <span className="text-text-2">{c.location}</span>,
    },
    {
      key: 'contact',
      header: 'Recruiter Contact',
      render: (c) => (
        <div className="text-[12px]">
          <p className="text-text font-medium">{c.contactName || 'Not specified'}</p>
          {c.contactEmail && <p className="text-text-2">{c.contactEmail}</p>}
        </div>
      ),
    },
    {
      key: 'drives',
      header: 'Drives / Offers',
      align: 'right',
      render: (c) => (
        <span className="num text-text-2">
          {c.driveCount ?? 0} drives · {c.selectedCount ?? 0} offers
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <Badge variant={c.status === 'active' ? 'success' : 'neutral'} dot>
          {c.status === 'active' ? 'Active' : 'Archived'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openEditModal(c)}
            aria-label={`Edit ${c.name}`}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void handleArchiveToggle(c)}
            aria-label={c.status === 'active' ? `Archive ${c.name}` : `Restore ${c.name}`}
          >
            {c.status === 'active' ? (
              <Archive className="h-3.5 w-3.5 text-text-2" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
            )}
          </Button>
        </div>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="RECRUITER DIRECTORY"
        title="Partner Companies"
        subtitle="Register recruiting organizations, maintain contact profiles, and review drive history."
        actions={
          <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
            Add Company
          </Button>
        }
      />

      {toast && <Toast title={toast.title} tone={toast.tone} onDismiss={() => setToast(null)} />}
      {error && <Toast title="Error loading companies" description={error} tone="danger" />}

      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <SearchInput
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            onClear={() => {
              setPage(1);
              setSearch('');
            }}
            placeholder="Search by company, industry, or city..."
            aria-label="Search companies"
            className="sm:max-w-xs"
          />

          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              options={STATUS_OPTIONS}
              className="w-40"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title="No companies match your filter"
            description="Register a new recruiting partner or adjust your search criteria."
            action={
              <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                Add Company
              </Button>
            }
          />
        ) : (
          <>
            <DataTable columns={columns} rows={companies} getRowKey={(c) => c.id} />
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-border text-[13px] text-text-2">
                <span className="num">
                  Page {page} of {totalPages} ({total} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCompany ? `Edit ${editingCompany.name}` : 'Register Partner Company'}
        description="Maintain verified organization and campus recruiter contact details."
        className="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="company-form" loading={saving}>
              {editingCompany ? 'Save Changes' : 'Register Company'}
            </Button>
          </>
        }
      >
        <form id="company-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <Toast tone="danger" title={formError} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="co-name" label="Company Name" required>
              <TextInput
                id="co-name"
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="Meridian Systems"
                required
              />
            </FormField>
            <FormField id="co-industry" label="Industry" required>
              <TextInput
                id="co-industry"
                value={formState.industry}
                onChange={(e) => setFormState({ ...formState, industry: e.target.value })}
                placeholder="Enterprise Software"
                required
              />
            </FormField>
            <FormField id="co-location" label="Headquarters / Location" required>
              <TextInput
                id="co-location"
                value={formState.location}
                onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                placeholder="Chennai, TN"
                required
              />
            </FormField>
            <FormField id="co-website" label="Website">
              <TextInput
                id="co-website"
                type="url"
                value={formState.website ?? ''}
                onChange={(e) => setFormState({ ...formState, website: e.target.value })}
                placeholder="https://company.example.com"
              />
            </FormField>
            <FormField id="co-contact-name" label="Primary Contact Name">
              <TextInput
                id="co-contact-name"
                value={formState.contactName ?? ''}
                onChange={(e) => setFormState({ ...formState, contactName: e.target.value })}
                placeholder="Ananya Rao"
              />
            </FormField>
            <FormField id="co-contact-email" label="Contact Email">
              <TextInput
                id="co-contact-email"
                type="email"
                value={formState.contactEmail ?? ''}
                onChange={(e) => setFormState({ ...formState, contactEmail: e.target.value })}
                placeholder="campus@company.example.com"
              />
            </FormField>
            <FormField id="co-contact-phone" label="Contact Phone">
              <TextInput
                id="co-contact-phone"
                value={formState.contactPhone ?? ''}
                onChange={(e) => setFormState({ ...formState, contactPhone: e.target.value })}
                placeholder="+91-44-4000-1100"
              />
            </FormField>
          </div>
          <FormField id="co-desc" label="Company Profile / Description">
            <textarea
              id="co-desc"
              rows={3}
              value={formState.description ?? ''}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder="Brief overview of business domain, engineering teams, and campus relationship..."
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text placeholder:text-text-2 focus:border-terracotta-600"
            />
          </FormField>
        </form>
      </Modal>

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData?.company.name ?? 'Company Profile'}
        description={detailData ? `${detailData.company.industry} · ${detailData.company.location}` : undefined}
        className="max-w-2xl"
        footer={
          detailData ? (
            <>
              <Button variant="secondary" onClick={() => setDetailOpen(false)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  const co = detailData.company;
                  setDetailOpen(false);
                  openEditModal(co);
                }}
              >
                Edit Profile
              </Button>
            </>
          ) : undefined
        }
      >
        {detailLoading || !detailData ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : (
          <div className="space-y-5">
            {detailData.company.description && (
              <p className="text-[14px] text-text leading-relaxed">
                {detailData.company.description}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border">
                <p className="text-[12px] text-text-2">Total Drives</p>
                <p className="text-[20px] font-semibold text-text num">
                  {detailData.history.totalDrives}
                </p>
              </div>
              <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border">
                <p className="text-[12px] text-text-2">Applications</p>
                <p className="text-[20px] font-semibold text-text num">
                  {detailData.history.totalApplications}
                </p>
              </div>
              <div className="p-3 rounded-(--radius-control) bg-ivory border border-border">
                <p className="text-[12px] text-text-2">Selected Offers</p>
                <p className="text-[20px] font-semibold text-olive num">
                  {detailData.history.totalSelected}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] border-t border-border pt-4">
              <div className="flex items-center gap-2 text-text-2">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{detailData.company.location}</span>
              </div>
              {detailData.company.website && (
                <div className="flex items-center gap-2 text-terracotta-600">
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <a
                    href={detailData.company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline truncate"
                  >
                    {detailData.company.website}
                  </a>
                </div>
              )}
              {detailData.company.contactEmail && (
                <div className="flex items-center gap-2 text-text-2">
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{detailData.company.contactEmail}</span>
                </div>
              )}
              {detailData.company.contactPhone && (
                <div className="flex items-center gap-2 text-text-2">
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="num">{detailData.company.contactPhone}</span>
                </div>
              )}
            </div>

            <div className="border-t border-border pt-4 space-y-2">
              <h3 className="text-[14px] font-semibold text-text">Associated Placement Drives</h3>
              {detailData.drives.length === 0 ? (
                <p className="text-[13px] text-text-2">No drives created for this company yet.</p>
              ) : (
                <div className="divide-y divide-divider border border-border rounded-(--radius-control) px-3">
                  {detailData.drives.map((d) => (
                    <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <Link
                          to={`${basePath}/drives/${d.id}`}
                          className="text-[13px] font-medium text-text hover:text-terracotta-600"
                        >
                          {d.title}
                        </Link>
                        <p className="text-[12px] text-text-2 num">
                          {d.packageCtc} · Closes {formatShortDate(d.applicationCloseAt)}
                        </p>
                      </div>
                      <Badge variant={DRIVE_STATUS_META[d.status].badge}>
                        {DRIVE_STATUS_META[d.status].label}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
