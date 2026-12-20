import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ToastContext } from './contexts.js';

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (type, message) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((list) => [...list, { id, type, message }]);
      setTimeout(() => dismiss(id), 5000);
    },
    [dismiss],
  );
  const value = useMemo(
    () => ({
      success: (message) => show('success', message),
      error: (message) => show('error', message),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="fixed right-4 bottom-4 z-50 w-[min(22rem,calc(100%-2rem))] space-y-2">
        {toasts.map(({ id, type, message }) => (
          <div key={id} className="card flex items-start gap-3 p-3 text-sm shadow-lg">
            {type === 'success' ? (
              <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-green-700" />
            ) : (
              <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-red-700" />
            )}
            <p className="flex-1">{message}</p>
            <button type="button" onClick={() => dismiss(id)} aria-label="Dismiss notification">
              <X aria-hidden="true" className="size-4 text-muted" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
