import { useEffect, useId, useRef } from 'react';
import { Button } from './Button.jsx';

// The native <dialog> traps focus, closes on Escape and returns focus afterwards.
export function ConfirmationDialog({ title, message, confirmLabel, busy, onConfirm, onCancel }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="card m-auto w-[min(26rem,calc(100%-2rem))] p-6 text-ink"
    >
      <h2 id={titleId} className="font-semibold">
        {title}
      </h2>
      <p className="mt-2 text-sm text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={busy} autoFocus>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={busy}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
