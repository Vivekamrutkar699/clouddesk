import { useId } from 'react';

// The drawing is hidden from screen readers; they get the same numbers as a table.
export function ChartCard({ title, description, rows, emptyMessage, className = '', children }) {
  const headingId = useId();
  const empty = rows.every((row) => row.count === 0);

  return (
    <section aria-labelledby={headingId} className={`card min-w-0 p-5 ${className}`}>
      <h2 id={headingId} className="font-semibold">
        {title}
      </h2>
      {description && <p className="text-xs text-muted">{description}</p>}
      {empty ? (
        <p className="flex h-56 items-center justify-center text-center text-sm text-muted">
          {emptyMessage}
        </p>
      ) : (
        <>
          <div aria-hidden="true" className="mt-3">
            {children}
          </div>
          <table className="sr-only">
            <caption>{title}</caption>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
