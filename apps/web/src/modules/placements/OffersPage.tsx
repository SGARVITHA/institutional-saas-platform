import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Pencil, Plus } from 'lucide-react';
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
  type ApplicationRecord,
  type OfferRecord,
  type OfferStatus,
} from './placementsApi';

const PAGE_SIZE = 10;

export function OffersPage() {
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'issued' | 'ctc' | 'deadline'>('issued');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<OfferRecord | null>(null);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [offeredRole, setOfferedRole] = useState('');
  const [packageCtcLpa, setPackageCtcLpa] = useState(8);
  const [joiningDate, setJoiningDate] = useState('');
  const [offerDeadline, setOfferDeadline] = useState('');
  const [offerReference, setOfferReference] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<OfferStatus>('pending');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [offersData, appsData] = await Promise.all([
        placementsApi.listOffers(),
        placementsApi.listApplications(),
      ]);
      setOffers(offersData);
      setApplications(appsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement offers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const eligibleAppsForOffer = useMemo(
    () =>
      applications.filter(
        (a) => !a.offer && a.stage !== 'withdrawn' && a.stage !== 'rejected'
      ),
    [applications]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = offers.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (o.studentName ?? '').toLowerCase().includes(q) ||
        (o.rollNumber ?? '').toLowerCase().includes(q) ||
        (o.companyName ?? '').toLowerCase().includes(q) ||
        o.offeredRole.toLowerCase().includes(q) ||
        (o.offerReference ?? '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'ctc') return b.packageCtcLpa - a.packageCtcLpa;
      if (sortBy === 'deadline') {
        return (a.offerDeadline ?? '9999-12-31').localeCompare(b.offerDeadline ?? '9999-12-31');
      }
      return b.issuedAt.localeCompare(a.issuedAt);
    });
  }, [offers, search, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page, totalPages]);

  const openIssueModal = () => {
    const first = eligibleAppsForOffer[0];
    setEditingOffer(null);
    setSelectedAppId(first?.id ?? '');
    setOfferedRole(first?.roleTitle ?? '');
    setPackageCtcLpa(first?.ctcLpa ?? 8);
    setJoiningDate('');
    setOfferDeadline('');
    setOfferReference('');
    setNotes('');
    setStatus('pending');
    setModalOpen(true);
  };

  const openEditModal = (offer: OfferRecord) => {
    setEditingOffer(offer);
    setSelectedAppId(offer.applicationId);
    setOfferedRole(offer.offeredRole);
    setPackageCtcLpa(offer.packageCtcLpa);
    setJoiningDate(offer.joiningDate ?? '');
    setOfferDeadline(offer.offerDeadline ?? '');
    setOfferReference(offer.offerReference ?? '');
    setNotes(offer.notes ?? '');
    setStatus(offer.status);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingOffer) {
        await placementsApi.updateOfferDetails(editingOffer.id, {
          offeredRole: offeredRole.trim(),
          packageCtcLpa: Number(packageCtcLpa),
          joiningDate: joiningDate || undefined,
          offerDeadline: offerDeadline || undefined,
          offerReference: offerReference.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        if (status !== editingOffer.status) {
          await placementsApi.updateOfferStatus(editingOffer.id, status);
        }
        setNotice('Offer updated.');
      } else {
        await placementsApi.issueOffer(selectedAppId, {
          offeredRole: offeredRole.trim(),
          packageCtcLpa: Number(packageCtcLpa),
          joiningDate: joiningDate || undefined,
          offerDeadline: offerDeadline || undefined,
          offerReference: offerReference.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        setNotice('Offer issued to candidate.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save offer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Offers' }]} />

      <PageHeader
        title="Placement Offers"
        subtitle="Issue job offers, manage compensation details, and track student acceptance."
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openIssueModal}
            disabled={eligibleAppsForOffer.length === 0}
          >
            Issue Offer
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card padding="md">
          <p className="text-[12px] text-text-2">Total Offers</p>
          <p className="text-[24px] font-semibold text-text num mt-1">{offers.length}</p>
        </Card>
        <Card variant="tinted" padding="md">
          <p className="text-[12px] text-text-2">Accepted</p>
          <p className="text-[24px] font-semibold text-success num mt-1">
            {offers.filter((o) => o.status === 'accepted').length}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-[12px] text-text-2">Pending Response</p>
          <p className="text-[24px] font-semibold text-warning num mt-1">
            {offers.filter((o) => o.status === 'pending').length}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-[12px] text-text-2">Declined / Revoked</p>
          <p className="text-[24px] font-semibold text-danger num mt-1">
            {offers.filter((o) => o.status === 'declined' || o.status === 'revoked').length}
          </p>
        </Card>
      </div>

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
            placeholder="Search by student, roll no, company, role, or reference..."
            className="flex-1"
          />
          <Select
            aria-label="Filter by offer status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'accepted', label: 'Accepted' },
              { value: 'declined', label: 'Declined' },
              { value: 'expired', label: 'Expired' },
              { value: 'revoked', label: 'Revoked' },
            ]}
            className="w-full md:w-44"
          />
          <Select
            aria-label="Sort offers"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'issued' | 'ctc' | 'deadline');
              setPage(1);
            }}
            options={[
              { value: 'issued', label: 'Newest Issued' },
              { value: 'ctc', label: 'Highest CTC' },
              { value: 'deadline', label: 'Response Deadline' },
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
          title="No offers issued yet"
          description="Issue an offer from Applications or use the button above for selected candidates."
          icon={<Award className="h-5 w-5" />}
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Student</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Company & Role</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Package CTC</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Dates</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Status</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {paged.map((offer) => (
                  <tr key={offer.id} className="hover:bg-ivory transition-colors">
                    <td className="py-3 px-4">
                      <p className="text-[13px] font-semibold text-text">
                        {offer.studentName ?? 'Student'}
                      </p>
                      <p className="text-[12px] text-text-2 num">
                        {offer.rollNumber ?? '—'} · {offer.department ?? '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[13px] font-medium text-text">
                        {offer.companyName ?? 'Company'}
                      </p>
                      <p className="text-[12px] text-text-2">{offer.offeredRole}</p>
                    </td>
                    <td className="py-3 px-4 text-[13px] font-semibold text-text num">
                      {formatLpa(offer.packageCtcLpa)}
                    </td>
                    <td className="py-3 px-4 text-[12px] text-text-2 num">
                      Issued {formatDate(offer.issuedAt)}
                      {offer.offerDeadline ? ` · Due ${formatDate(offer.offerDeadline)}` : ''}
                      {offer.joiningDate ? ` · Joining ${formatDate(offer.joiningDate)}` : ''}
                      {offer.respondedAt ? ` · Responded ${formatDate(offer.respondedAt)}` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={statusBadgeVariant(offer.status)}>
                        {labelize(offer.status)}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<Pencil className="h-3.5 w-3.5" />}
                        onClick={() => openEditModal(offer)}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-[13px] text-text-2">
              <span className="num">
                Page {Math.min(page, totalPages)} of {totalPages} ({filtered.length} offers)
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOffer ? `Edit Offer — ${editingOffer.studentName ?? ''}` : 'Issue Offer'}
        className="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingOffer && (
            <FormField id="ofm-app" label="Candidate Application" required>
              <Select
                id="ofm-app"
                value={selectedAppId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedAppId(nextId);
                  const found = eligibleAppsForOffer.find((a) => a.id === nextId);
                  if (found) {
                    setOfferedRole(found.roleTitle ?? '');
                    setPackageCtcLpa(found.ctcLpa ?? 8);
                  }
                }}
                options={eligibleAppsForOffer.map((a) => ({
                  value: a.id,
                  label: `${a.studentName} (${a.companyName ?? 'Co'} — ${a.driveTitle ?? 'Drive'})`,
                }))}
              />
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="ofm-role" label="Offered Role" required>
              <TextInput
                id="ofm-role"
                value={offeredRole}
                onChange={(e) => setOfferedRole(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ofm-ctc" label="Package CTC (LPA)" required>
              <TextInput
                id="ofm-ctc"
                type="number"
                step="0.1"
                min={0}
                value={packageCtcLpa}
                onChange={(e) => setPackageCtcLpa(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="ofm-join" label="Joining Date">
              <TextInput
                id="ofm-join"
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
              />
            </FormField>
            <FormField id="ofm-dead" label="Response Deadline">
              <TextInput
                id="ofm-dead"
                type="date"
                value={offerDeadline}
                onChange={(e) => setOfferDeadline(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="ofm-ref" label="Offer Reference">
              <TextInput
                id="ofm-ref"
                value={offerReference}
                onChange={(e) => setOfferReference(e.target.value)}
              />
            </FormField>
            {editingOffer && (
              <FormField id="ofm-status" label="Offer Status">
                <Select
                  id="ofm-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OfferStatus)}
                  options={[
                    { value: 'pending', label: 'Pending' },
                    { value: 'accepted', label: 'Accepted' },
                    { value: 'declined', label: 'Declined' },
                    { value: 'expired', label: 'Expired' },
                    { value: 'revoked', label: 'Revoked' },
                  ]}
                />
              </FormField>
            )}
          </div>

          <FormField id="ofm-notes" label="Notes">
            <textarea
              id="ofm-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface p-3 text-[14px] text-text"
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editingOffer ? 'Update Offer' : 'Issue Offer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
