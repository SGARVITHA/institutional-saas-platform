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

export function OffersPage() {
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<OfferRecord | null>(null);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [offeredRole, setOfferedRole] = useState('');
  const [packageCtcLpa, setPackageCtcLpa] = useState(8);
  const [joiningDate, setJoiningDate] = useState('');
  const [offerDeadline, setOfferDeadline] = useState('');
  const [offerReference, setOfferReference] = useState('');
  const [notes, setNotes] = useState('');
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
      setError(err instanceof Error ? err.message : 'Unable to load offers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const offerableApps = useMemo(
    () =>
      applications.filter(
        (a) => !a.offer && a.stage !== 'withdrawn' && a.stage !== 'rejected'
      ),
    [applications]
  );

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return offers.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (o.studentName?.toLowerCase().includes(q) ?? false) ||
        (o.rollNumber?.toLowerCase().includes(q) ?? false) ||
        (o.companyName?.toLowerCase().includes(q) ?? false) ||
        o.offeredRole.toLowerCase().includes(q) ||
        (o.offerReference?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [offers, search, statusFilter]);

  const openIssueModal = () => {
    const first = offerableApps[0];
    setEditingOffer(null);
    setSelectedAppId(first?.id ?? '');
    setOfferedRole(first?.roleTitle ?? '');
    setPackageCtcLpa(first?.ctcLpa ?? 8);
    setJoiningDate('');
    setOfferDeadline('');
    setOfferReference('');
    setNotes('');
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
    setModalOpen(true);
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingOffer) {
        await placementsApi.updateOfferDetails(editingOffer.id, {
          offeredRole,
          packageCtcLpa,
          joiningDate: joiningDate || undefined,
          offerDeadline: offerDeadline || undefined,
          offerReference: offerReference.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        setNotice('Offer details updated.');
      } else {
        if (!selectedAppId) return;
        await placementsApi.issueOffer(selectedAppId, {
          offeredRole,
          packageCtcLpa,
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

  const handleStatusChange = async (offerId: string, status: OfferStatus) => {
    try {
      await placementsApi.updateOfferStatus(offerId, status);
      setNotice(`Offer marked as ${labelize(status)}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update offer status.');
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Offers' }]} />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Offers & Final Placements"
        subtitle="Issue placement offers, edit compensation or dates, and track final acceptance status."
        actions={
          <Button onClick={openIssueModal} disabled={offerableApps.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Issue Offer
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="sm" className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student, roll no, company, role, or reference..."
            aria-label="Search offers"
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            aria-label="Filter by offer status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'accepted', label: 'Accepted' },
              { value: 'declined', label: 'Declined' },
              { value: 'expired', label: 'Expired' },
              { value: 'revoked', label: 'Revoked' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredOffers.length === 0 ? (
        <EmptyState
          icon={<Award className="h-5 w-5" aria-hidden="true" />}
          title="No placement offers found"
          description="Issue an offer to a shortlisted or interviewed candidate."
          action={
            offerableApps.length > 0 ? (
              <Button onClick={openIssueModal}>Issue Offer</Button>
            ) : undefined
          }
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Company & Drive</th>
                  <th className="px-4 py-3">Role & Package</th>
                  <th className="px-4 py-3">Dates & Ref</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredOffers.map((o) => (
                  <tr key={o.id} className="bg-surface">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-text">{o.studentName}</p>
                      <p className="text-[12px] text-text-2 num">
                        {o.rollNumber || '—'} · {o.department || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-text">{o.companyName}</p>
                      <p className="text-[12px] text-text-2">{o.driveTitle}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-text">{o.offeredRole}</p>
                      <p className="text-[12px] text-terracotta-600 font-semibold num">
                        {formatLpa(o.packageCtcLpa)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-text-2 num">
                      <p>Join: {formatDate(o.joiningDate)}</p>
                      <p>Due: {formatDate(o.offerDeadline)}</p>
                      {o.offerReference && <p>Ref: {o.offerReference}</p>}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadgeVariant(o.status)}>{labelize(o.status)}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => openEditModal(o)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        <div className="w-32">
                          <Select
                            aria-label={`Offer status for ${o.studentName}`}
                            value={o.status}
                            onChange={(e) =>
                              void handleStatusChange(o.id, e.target.value as OfferStatus)
                            }
                            options={[
                              { value: 'pending', label: 'Pending' },
                              { value: 'accepted', label: 'Accepted' },
                              { value: 'declined', label: 'Declined' },
                              { value: 'expired', label: 'Expired' },
                              { value: 'revoked', label: 'Revoked' },
                            ]}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOffer ? `Edit Offer — ${editingOffer.studentName}` : 'Issue Placement Offer'}
        className="max-w-lg"
      >
        <form onSubmit={(e) => void handleSaveOffer(e)} className="space-y-3">
          {!editingOffer && (
            <FormField id="ofp-app" label="Candidate Application" required>
              <Select
                id="ofp-app"
                value={selectedAppId}
                onChange={(e) => {
                  const app = offerableApps.find((a) => a.id === e.target.value);
                  setSelectedAppId(e.target.value);
                  if (app) {
                    setOfferedRole(app.roleTitle ?? '');
                    setPackageCtcLpa(app.ctcLpa ?? 8);
                  }
                }}
                options={offerableApps.map((a) => ({
                  value: a.id,
                  label: `${a.studentName} — ${a.companyName ?? ''} (${a.roleTitle ?? ''})`,
                }))}
              />
            </FormField>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="ofp-role" label="Offered Role" required>
              <TextInput
                id="ofp-role"
                required
                value={offeredRole}
                onChange={(e) => setOfferedRole(e.target.value)}
              />
            </FormField>
            <FormField id="ofp-ctc" label="Package CTC (LPA)" required>
              <TextInput
                id="ofp-ctc"
                type="number"
                step="0.25"
                min="0"
                required
                value={packageCtcLpa}
                onChange={(e) => setPackageCtcLpa(Number(e.target.value) || 0)}
              />
            </FormField>
            <FormField id="ofp-join" label="Joining Date">
              <TextInput
                id="ofp-join"
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
              />
            </FormField>
            <FormField id="ofp-due" label="Offer Deadline">
              <TextInput
                id="ofp-due"
                type="date"
                value={offerDeadline}
                onChange={(e) => setOfferDeadline(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="ofp-ref" label="Offer Reference">
            <TextInput
              id="ofp-ref"
              value={offerReference}
              onChange={(e) => setOfferReference(e.target.value)}
            />
          </FormField>
          <FormField id="ofp-notes" label="Notes">
            <textarea
              id="ofp-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingOffer ? 'Save Offer' : 'Issue Offer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
