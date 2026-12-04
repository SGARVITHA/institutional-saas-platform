import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { Modal } from '../../shared/components/Modal';
import { Select } from '../../shared/components/Select';
import { Toast } from '../../shared/components/Toast';
import {
  listAccessRequests,
  updateAccessRequestStatus,
  type AccessRequestRecord,
  type AccessRequestStatus,
} from './adminApi';

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'new', label: 'New' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

export function AccessRequestsTab() {
  const [items, setItems] = useState<AccessRequestRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<AccessRequestStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<AccessRequestRecord | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const pageSize = 20;

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAccessRequests({
        page,
        pageSize,
        status: statusFilter || undefined,
      });
      setItems(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load access requests.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  async function handleStatusUpdate(item: AccessRequestRecord, nextStatus: 'approved' | 'rejected') {
    const confirmed = window.confirm(
      `Mark "${item.institutionName}" access request as ${nextStatus}?`
    );
    if (!confirmed) return;

    setUpdatingId(item.id);
    setError(null);
    setSuccessMsg(null);
    try {
      await updateAccessRequestStatus(item.id, nextStatus);
      setSuccessMsg(`Request from ${item.institutionName} marked as ${nextStatus}.`);
      await fetchRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update request status.');
    } finally {
      setUpdatingId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-4">
      {error && <Toast tone="danger" title="Error" description={error} />}
      {successMsg && <Toast tone="success" title="Updated" description={successMsg} />}

      <Card>
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-text">Incoming Access Requests</h2>
          <div className="w-48">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as AccessRequestStatus | '');
                setPage(1);
              }}
              options={STATUS_FILTER_OPTIONS}
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[14px] text-text-2">Loading access requests...</div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No access requests"
            description="No institutional access requests match the current filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Institution</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Role / Size</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="bg-surface">
                    <td className="px-4 py-3 font-medium text-text">{item.institutionName}</td>
                    <td className="px-4 py-3">
                      <div className="text-text">{item.contactName}</div>
                      <div className="text-[12px] text-text-2">{item.workEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-text capitalize">{item.role}</div>
                      <div className="text-[12px] text-text-2">{item.studentCountRange}</div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-text-2 num">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          item.status === 'approved'
                            ? 'success'
                            : item.status === 'rejected'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {item.message && (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setSelectedMessage(item)}
                          >
                            Message
                          </Button>
                        )}
                        {item.status !== 'approved' && (
                          <Button
                            type="button"
                            variant="primary"
                            disabled={updatingId === item.id}
                            onClick={() => void handleStatusUpdate(item, 'approved')}
                          >
                            Approve
                          </Button>
                        )}
                        {item.status !== 'rejected' && (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={updatingId === item.id}
                            onClick={() => void handleStatusUpdate(item, 'rejected')}
                          >
                            Reject
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="p-4 border-t border-border flex items-center justify-between text-[13px] text-text-2">
          <span className="num">
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={Boolean(selectedMessage)}
        onClose={() => setSelectedMessage(null)}
        title={selectedMessage ? `Message from ${selectedMessage.institutionName}` : 'Message'}
      >
        <p className="text-[14px] leading-[22px] text-text whitespace-pre-wrap">
          {selectedMessage?.message}
        </p>
      </Modal>
    </div>
  );
}
