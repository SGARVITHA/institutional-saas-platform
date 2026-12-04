import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { Toast } from '../../shared/components/Toast';
import { listTenants, updateTenantStatus, type TenantRecord } from './adminApi';

export function InstitutionsTab() {
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchTenants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listTenants();
      setTenants(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load institutions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTenants();
  }, [fetchTenants]);

  async function handleToggleStatus(tenant: TenantRecord) {
    const nextStatus = tenant.status === 'active' ? 'suspended' : 'active';
    const actionLabel = nextStatus === 'suspended' ? 'Suspend' : 'Reactivate';
    const confirmed = window.confirm(
      `${actionLabel} "${tenant.name}" (${tenant.slug})?`
    );
    if (!confirmed) return;

    setUpdatingId(tenant.id);
    setError(null);
    setSuccessMsg(null);
    try {
      await updateTenantStatus(tenant.id, nextStatus);
      setSuccessMsg(`${tenant.name} is now ${nextStatus}.`);
      await fetchTenants();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update institution status.');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Toast tone="danger" title="Error" description={error} />}
      {successMsg && <Toast tone="success" title="Updated" description={successMsg} />}

      <Card>
        <div className="p-4 border-b border-border">
          <h2 className="text-[16px] font-semibold text-text">Registered Institutions</h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[14px] text-text-2">Loading institutions...</div>
        ) : tenants.length === 0 ? (
          <EmptyState
            title="No institutions yet"
            description="Create an institution from the Create Institution tab."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Institution</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Allowed Domains</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tenants.map((tenant) => (
                  <tr key={tenant.id} className="bg-surface">
                    <td className="px-4 py-3 font-medium text-text">{tenant.name}</td>
                    <td className="px-4 py-3 text-text-2">{tenant.slug}</td>
                    <td className="px-4 py-3 text-text-2">
                      {tenant.allowedEmailDomains.join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-text-2 num">
                      {new Date(tenant.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={tenant.status === 'active' ? 'success' : 'danger'}>
                        {tenant.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={updatingId === tenant.id}
                        onClick={() => void handleToggleStatus(tenant)}
                      >
                        {tenant.status === 'active' ? 'Suspend' : 'Reactivate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
