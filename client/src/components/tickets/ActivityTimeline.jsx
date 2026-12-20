import { PRIORITIES, STATUSES } from '../../utils/constants.js';
import { formatDate } from '../../utils/format.js';

function describe({ action, previousValue, newValue }) {
  const change = (what, labels = {}) =>
    `changed ${what} from ${labels[previousValue] ?? previousValue} to ${labels[newValue] ?? newValue}`;

  switch (action) {
    case 'created':
      return 'created the ticket';
    case 'status_changed':
      return change('status', STATUSES);
    case 'priority_changed':
      return change('priority', PRIORITIES);
    case 'assignment_changed':
      return newValue ? `assigned the ticket to ${newValue}` : `unassigned ${previousValue}`;
    case 'resolution_changed':
      if (!newValue) return `removed the resolution: “${previousValue}”`;
      return previousValue ? 'updated the resolution' : 'added a resolution';
    case 'deleted':
      return 'deleted the ticket';
    default:
      return 'updated the ticket';
  }
}

export function ActivityTimeline({ activity }) {
  return (
    <section aria-labelledby="activity-heading" className="card p-5">
      <h2 id="activity-heading" className="font-semibold">
        Activity
      </h2>
      <ol className="mt-4 space-y-4 border-l border-slate-200 pl-4">
        {activity.map((entry) => (
          <li key={entry.id} className="relative text-sm">
            <span aria-hidden="true" className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-primary" />
            <p className="break-words">
              <span className="font-medium">{entry.actor?.name ?? 'Unknown user'}</span>{' '}
              {describe(entry)}
            </p>
            <time dateTime={entry.timestamp} className="text-xs text-muted">
              {formatDate(entry.timestamp)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}
