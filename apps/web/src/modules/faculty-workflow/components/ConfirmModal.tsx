import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button, type ButtonVariant } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { FormError, TextArea } from './ui';

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  /** Show a note box. "required" demands at least 3 characters. */
  note?: 'optional' | 'required';
  noteLabel?: string;
  onClose: () => void;
  onConfirm: (note: string) => Promise<void>;
}

export function ConfirmModal({
  open,
  title,
  description,
  children,
  confirmLabel,
  confirmVariant = 'primary',
  note,
  noteLabel = 'Note',
  onClose,
  onConfirm,
}: ConfirmModalProps) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | undefined>();

  useEffect(() => {
    if (open) {
      setText('');
      setError(null);
      setNoteError(undefined);
    }
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (note === 'required' && text.trim().length < 3) {
      setNoteError('Please add a short note (at least 3 characters).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(text.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={title}
      description={description}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && <FormError message={error} />}
        {children}
        {note && (
          <FormField
            id="confirm-note"
            label={noteLabel}
            required={note === 'required'}
            error={noteError}
          >
            <TextArea
              id="confirm-note"
              value={text}
              maxLength={500}
              hasError={Boolean(noteError)}
              onChange={(e) => setText(e.target.value)}
            />
          </FormField>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Back
          </Button>
          <Button type="submit" variant={confirmVariant} loading={busy}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
