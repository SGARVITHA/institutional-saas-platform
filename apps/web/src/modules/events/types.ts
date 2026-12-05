export interface CampusEvent {
  id: string;
  title: string;
  description: string;
  venue: string;
  startsAt: string;
  registrationClosesAt: string;
  capacity: number | null;
  status: 'draft' | 'published';
  canManage: boolean;
  registration: { code: string; checkedInAt: string | null } | null;
}

export const formatDate = (value: string) =>
  new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
