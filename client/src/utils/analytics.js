import { CATEGORIES } from './constants.js';

const countOf = (entries, ...keys) =>
  entries.filter((e) => keys.includes(e.key)).reduce((sum, e) => sum + e.count, 0);

// Every figure here is derived from the statistics the API returned.
export function summarize({ totals, byPriority, byCategory, daily }) {
  const recent = daily.days.reduce((sum, day) => sum + day.count, 0);
  const highest = Math.max(...byCategory.map((e) => e.count));
  const top = byCategory.filter((e) => highest > 0 && e.count === highest);

  return [
    {
      label: 'Resolution rate',
      value: totals.total ? `${Math.round((totals.resolved / totals.total) * 100)}%` : '—',
      detail: `${totals.resolved} of ${totals.total} tickets resolved`,
    },
    {
      label: 'Unresolved',
      value: totals.open + totals.inProgress,
      detail: 'Open or in progress',
    },
    {
      label: 'High or critical',
      value: countOf(byPriority, 'high', 'critical'),
      detail: 'Across all statuses',
    },
    {
      label: 'Created in 7 days',
      value: recent,
      detail: `${(recent / daily.days.length).toFixed(1)} per day on average`,
    },
    {
      label: 'Most common category',
      value: top.map((e) => CATEGORIES[e.key]).join(', ') || '—',
      detail: highest ? `${highest} ${highest === 1 ? 'ticket' : 'tickets'}${top.length > 1 ? ' each' : ''}` : 'No tickets',
    },
  ];
}
