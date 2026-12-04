import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { Select } from '../../../shared/components/Select';
import { TextInput } from '../../../shared/components/TextInput';
import {
  ApiRequestError,
  applyForLeave,
  type LeaveRequest,
  type LeaveType,
} from '../facultyWorkflowApi';
import { LEAVE_TYPE_OPTIONS, inclusiveDays, localTodayIso, pluralDays } from '../format';
import { FormError, TextArea } from './ui';

export interface ApplyLeaveModalProps {
  open: boolean;
  onClose: () => void;
  onApplied: (request: LeaveRequest) => void;
}

export function ApplyLeaveModal({ open, onClose, onApplied }: ApplyLeaveModalProps) {
  const today = localTodayIso();
  const [leaveType, setLeaveType] = useState<LeaveType>('casual');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      const t = localTodayIso();
      setLeaveType('casual');
      setStartDate(t);
      setEndDate(t);
      setReason('');
      setError(null);
      setFieldErrors({});
    }
  }, [open]);

  const days = inclusiveDays(startDate, endDate);
  const endBeforeStart = startDate && endDate && endDate < startDate;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setFieldErrors({});

    if (endBeforeStart) {
      setFieldErrors({ endDate: 'End date cannot be before the start date.' });
      return;
    }
    if (reason.trim().length < 3) {
      setFieldErrors({ reason: 'Give a short reason (at least 3 characters).' });
      return;
    }

    setSubmitting(true);
    try {
      const created = await applyForLeave({ leaveType, startDate, endDate, reason: reason.trim() });
      onApplied(created);
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      } else {
        setError(err instanceof Error ? err.message : 'Could not submit your leave request.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Apply for leave"
      description="Your HOD reviews the request. You can cancel it while it is pending."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && <FormError message={error} />}

        <FormField id="leave-type" label="Leave type" required error={fieldErrors.leaveType}>
          <Select
            id="leave-type"
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value as LeaveType)}
            options={LEAVE_TYPE_OPTIONS}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="leave-start" label="From" required error={fieldErrors.startDate}>
            <TextInput
              id="leave-start"
              type="date"
              value={startDate}
              hasError={Boolean(fieldErrors.startDate)}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (endDate < e.target.value) setEndDate(e.target.value);
              }}
              required
            />
          </FormField>
          <FormField id="leave-end" label="To" required error={fieldErrors.endDate}>
            <TextInput
              id="leave-end"
              type="date"
              value={endDate}
              min={startDate}
              hasError={Boolean(fieldErrors.endDate)}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
          </FormField>
        </div>

        <p className="text-[13px] text-text-2 -mt-2 num" aria-live="polite">
          {days ? `${pluralDays(days)}, counted inclusive of both dates.` : 'Choose valid dates.'}
        </p>

        <FormField
          id="leave-reason"
          label="Reason"
          required
          error={fieldErrors.reason}
          helperText="Visible to your HOD and institution admin."
        >
          <TextArea
            id="leave-reason"
            value={reason}
            maxLength={500}
            hasError={Boolean(fieldErrors.reason)}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: presenting a paper at a conference"
            required
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Submit request
          </Button>
        </div>
      </form>
    </Modal>
  );
}
