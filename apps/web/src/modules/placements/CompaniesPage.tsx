import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, ExternalLink, Eye, Pencil, Plus } from 'lucide-react';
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
import { formatDate, formatLpa, labelize, statusBadgeVariant } from './placementHelpers';
import {
  placementsApi,
  type CompanyRecord,
  type CompanyStatus,
  type CompanyTier,
  type DriveRecord,
} from './placementsApi';

interface CompanyFormState {
  name: string;
  industry: string;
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

const PAGE_SIZE = 8;

export function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'tier'>('newest');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyRecord | null>(null);
  const [form, setForm] = useState<CompanyFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState<CompanyRecord | null>(null);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [coData, drData] = await Promise.all([
        placementsApi.listCompanies(),
        placementsApi.listDrives(),
      ]);
      setCompanies(coData);
      setDrives(drData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load companies.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  const driveCountByCompany = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of drives) {
      map.set(d.companyId, (map.get(d.companyId) ?? 0) + 1);
    }
    return map;
  }, [drives]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = companies.filter((c) => {
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'name') {
      return [...rows].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'tier') {
      const rank: Record<CompanyTier, number> = { super_dream: 0, dream: 1, core: 2, standard: 3 };
      return [...rows].sort((a, b) => rank[a.tier] - rank[b.tier]);
    }
    return rows;
  }, [companies, search, sortBy, statusFilter, tierFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await placementsApi.updateCompany(editing.id, form);
        setNotice(`${form.name} updated.`);
      } else {
        await placementsApi.createCompany(form);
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

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Companies' }]} />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Companies"
        subtitle="Register recruiting partners, manage recruiter contacts, tiers, and package bands."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Register Company
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="sm" className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5">
          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by company, industry, location, or contact..."
            aria-label="Search companies"
          />
        </div>
        <div className="md:col-span-2">
          <Select
            aria-label="Filter by tier"
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All tiers' },
              { value: 'super_dream', label: 'Super Dream' },
              { value: 'dream', label: 'Dream' },
              { value: 'core', label: 'Core' },
              { value: 'standard', label: 'Standard' },
            ]}
          />
        </div>
        <div className="md:col-span-2">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'blacklisted', label: 'Blacklisted' },
            ]}
          />
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Sort companies"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'name' | 'tier')}
            options={[
              { value: 'newest', label: 'Sort: Recently added' },
              { value: 'name', label: 'Sort: Name (A–Z)' },
              { value: 'tier', label: 'Sort: Highest Tier' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
          title="No companies found"
          description="Register a recruiting organization or adjust your search filters."
          action={<Button onClick={openCreate}>Register Company</Button>}
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Tier & Package</th>
                  <th className="px-4 py-3">Recruiter Contact</th>
                  <th className="px-4 py-3">Drives</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paged.map((c) => (
                  <tr key={c.id} className="bg-surface">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-text">{c.name}</p>
                      <p className="text-[12px] text-text-2">
                        {c.industry} · {c.location}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadgeVariant(c.tier)}>{labelize(c.tier)}</Badge>
                      <p className="text-[12px] text-text-2 mt-1 num">
                        {c.packageRangeLpa || 'Package TBD'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-text">{c.contactName}</p>
                      <p className="text-[12px] text-text-2">{c.contactEmail}</p>
                    </td>
                    <td className="px-4 py-3.5 num font-medium text-text">
                      {driveCountByCompany.get(c.id) ?? 0}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadgeVariant(c.status)}>{labelize(c.status)}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setViewing(c)}
                          aria-label={`View ${c.name}`}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => openEdit(c)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-border flex items-center justify-between text-[13px] text-text-2">
            <span className="num">
              Page {page} of {totalPages} ({filtered.length} companies)
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Register Company'}
        className="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="co-name" label="Company Name" required>
              <TextInput
                id="co-name"
                required
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
              />
            </FormField>
            <FormField id="co-industry" label="Industry" required>
              <TextInput
                id="co-industry"
                required
                value={form.industry}
                onChange={(e) => setForm((s) => ({ ...s, industry: e.target.value }))}
              />
            </FormField>
            <FormField id="co-location" label="Location" required>
              <TextInput
                id="co-location"
                required
                value={form.location}
                onChange={(e) => setForm((s) => ({ ...s, location: e.target.value }))}
              />
            </FormField>
            <FormField id="co-website" label="Website">
              <TextInput
                id="co-website"
                type="url"
                placeholder="https://"
                value={form.website}
                onChange={(e) => setForm((s) => ({ ...s, website: e.target.value }))}
              />
            </FormField>
            <FormField id="co-tier" label="Tier">
              <Select
                id="co-tier"
                value={form.tier}
                onChange={(e) => setForm((s) => ({ ...s, tier: e.target.value as CompanyTier }))}
                options={[
                  { value: 'super_dream', label: 'Super Dream' },
                  { value: 'dream', label: 'Dream' },
                  { value: 'core', label: 'Core' },
                  { value: 'standard', label: 'Standard' },
                ]}
              />
            </FormField>
            <FormField id="co-package" label="Package Range (LPA)">
              <TextInput
                id="co-package"
                placeholder="e.g., 10 - 14 LPA"
                value={form.packageRangeLpa}
                onChange={(e) => setForm((s) => ({ ...s, packageRangeLpa: e.target.value }))}
              />
            </FormField>
            <FormField id="co-contact-name" label="Contact Name" required>
              <TextInput
                id="co-contact-name"
                required
                value={form.contactName}
                onChange={(e) => setForm((s) => ({ ...s, contactName: e.target.value }))}
              />
            </FormField>
            <FormField id="co-contact-email" label="Contact Email" required>
              <TextInput
                id="co-contact-email"
                type="email"
                required
                value={form.contactEmail}
                onChange={(e) => setForm((s) => ({ ...s, contactEmail: e.target.value }))}
              />
            </FormField>
            <FormField id="co-contact-phone" label="Contact Phone">
              <TextInput
                id="co-contact-phone"
                value={form.contactPhone}
                onChange={(e) => setForm((s) => ({ ...s, contactPhone: e.target.value }))}
              />
            </FormField>
            <FormField id="co-status" label="Status">
              <Select
                id="co-status"
                value={form.status}
                onChange={(e) => setForm((s) => ({ ...s, status: e.target.value as CompanyStatus }))}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                  { value: 'blacklisted', label: 'Blacklisted' },
                ]}
              />
            </FormField>
          </div>

          <FormField id="co-notes" label="Notes">
            <textarea
              id="co-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Register Company'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name ?? ''}
        description={viewing ? `${viewing.industry} · ${viewing.location}` : undefined}
        className="max-w-xl"
      >
        {viewing && (
          <div className="space-y-4 text-[14px]">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusBadgeVariant(viewing.tier)}>{labelize(viewing.tier)}</Badge>
              <Badge variant={statusBadgeVariant(viewing.status)}>{labelize(viewing.status)}</Badge>
            </div>
            <p className="text-text-2">
              <strong className="text-text">Contact:</strong> {viewing.contactName} (
              {viewing.contactEmail})
              {viewing.contactPhone ? ` · ${viewing.contactPhone}` : ''}
            </p>
            {viewing.packageRangeLpa && (
              <p className="text-text-2 num">
                <strong className="text-text">Package Range:</strong> {viewing.packageRangeLpa}
              </p>
            )}
            {viewing.website && (
              <a
                href={viewing.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-terracotta-600 hover:underline"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Visit Website
              </a>
            )}
            {viewing.notes && (
              <p className="text-text-2 bg-surface-2 p-3 rounded-(--radius-control) border border-border">
                {viewing.notes}
              </p>
            )}
            <div>
              <p className="text-[12px] font-semibold text-text-2 mb-2">
                Associated Drives ({driveCountByCompany.get(viewing.id) ?? 0})
              </p>
              <div className="space-y-2">
                {drives
                  .filter((d) => d.companyId === viewing.id)
                  .map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between p-2.5 rounded-(--radius-control) border border-border bg-surface-2 text-[13px]"
                    >
                      <div>
                        <p className="font-medium text-text">{d.title}</p>
                        <p className="text-[12px] text-text-2 num">
                          {formatLpa(d.ctcLpa)} · Deadline {formatDate(d.applicationDeadline)}
                        </p>
                      </div>
                      <Badge variant={statusBadgeVariant(d.status)}>{labelize(d.status)}</Badge>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
