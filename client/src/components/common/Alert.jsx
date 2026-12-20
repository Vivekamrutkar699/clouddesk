export function Alert({ children, tone = 'error' }) {
  const tones = {
    error: 'border-red-200 bg-red-50 text-red-800',
    warning: 'border-amber-300 bg-amber-50 text-amber-900',
  };
  return (
    <div role="alert" className={`rounded-lg border p-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}
