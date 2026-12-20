import { CircleCheck, CircleDot, LoaderCircle, Ticket } from 'lucide-react';

const CARDS = [
  { key: 'total', label: 'Total tickets', Icon: Ticket, style: 'bg-slate-100 text-slate-700' },
  { key: 'open', label: 'Open', Icon: CircleDot, style: 'bg-blue-100 text-blue-800' },
  { key: 'inProgress', label: 'In progress', Icon: LoaderCircle, style: 'bg-amber-100 text-amber-900' },
  { key: 'resolved', label: 'Resolved', Icon: CircleCheck, style: 'bg-green-100 text-green-800' },
];

export function StatCards({ totals }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map(({ key, label, Icon, style }) => (
        <div key={key} className="card flex items-start justify-between gap-2 p-4">
          <div>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{totals[key]}</dd>
          </div>
          <span className={`rounded-lg p-2 ${style}`}>
            <Icon aria-hidden="true" className="size-5" />
          </span>
        </div>
      ))}
    </dl>
  );
}
