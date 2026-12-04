import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Upload } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { AddPersonModal } from './AddPersonModal';
import {
  deactivateMembership,
  listMembers,
  reactivateMembership,
  updateMembership,
  type InstitutionRole,
  type MemberRecord,
} from './peopleApi';

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'All roles' },
  { value: 'institution_admin', label: 'Institution Admin' },
  { value: 'hod', label: 'HOD' },
  { value: 'faculty', label: 'Faculty' },
  { value: 'student', label: 'Student' },
  { value: 'placement_officer', label: 'Placement Officer' },
];

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

export function PeoplePage() {
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const pageSize = 20;

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listMembers({
        page,
        pageSize,
        search: search || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      });
      setMembers(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load members.');
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  async function handleRoleChange(memberId: string, newRole: InstitutionRole) {
    try {
      await updateMembership(memberId, { role: newRole });
      await fetchMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  }

  async function handleToggleStatus(member: MemberRecord) {
    try {
      if (member.status === 'active') {
        await deactivateMembership(member.id);
      } else {
        await reactivateMembership(member.id);
      }
      await fetchMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update membership status.');
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="People & Memberships"
        subtitle="Manage authorized institution members, roles, and access status."
        actions={
          <div className="flex items-center gap-3">
            <Link
              to="/admin/people/import"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[8px] border border-input-border bg-surface text-text hover:bg-surface-2 text-[14px] font-medium"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              Import CSV
            </Link>
            <Button type="button" onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
              Add person
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-[12px] bg-[#FFEDEA] border border-[#93000A]/30 p-4 text-[14px] text-[#410002]"
        >
          {error}
        </div>
      )}

      <Card>
        <div className="p-4 border-b border-border flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="w-full sm:max-w-xs">
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email..."
              aria-label="Search members"
            />
          </div>
          <div className="flex items-center gap-3">
            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              options={ROLE_FILTER_OPTIONS}
              aria-label="Filter by role"
            />
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={STATUS_FILTER_OPTIONS}
              aria-label="Filter by status"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[14px] text-text-2">Loading members...</div>
        ) : members.length === 0 ? (
          <EmptyState
            title="No members found"
            description="Add a person or import a CSV to create institution memberships."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {members.map((member) => (
                  <tr key={member.id} className="bg-surface">
                    <td className="px-4 py-3 font-medium text-text">{member.fullName}</td>
                    <td className="px-4 py-3 text-text-2">{member.email}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${member.fullName}`}
                        value={member.role}
                        onChange={(e) =>
                          void handleRoleChange(member.id, e.target.value as InstitutionRole)
                        }
                        className="rounded-[6px] border border-input-border bg-surface px-2 py-1 text-[13px] text-text"
                      >
                        {ROLE_FILTER_OPTIONS.filter((o) => o.value !== '').map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={member.status === 'active' ? 'success' : 'danger'}>
                        {member.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => void handleToggleStatus(member)}
                      >
                        {member.status === 'active' ? 'Deactivate' : 'Reactivate'}
                      </Button>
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

      <AddPersonModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={() => void fetchMembers()}
      />
    </div>
  );
}
