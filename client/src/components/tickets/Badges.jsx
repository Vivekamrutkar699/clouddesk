import { PRIORITIES, STATUSES } from '../../utils/constants.js';

const STATUS_STYLES = {
  open: 'bg-blue-100 text-blue-800',
  in_progress: 'bg-amber-100 text-amber-900',
  resolved: 'bg-green-100 text-green-800',
};
const PRIORITY_STYLES = {
  low: 'bg-slate-100 text-slate-700',
  medium: 'bg-blue-100 text-blue-800',
  high: 'bg-orange-100 text-orange-900',
  critical: 'bg-red-100 text-red-800',
};

const Badge = ({ style, children }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}>
    {children}
  </span>
);

export const StatusBadge = ({ status }) => (
  <Badge style={STATUS_STYLES[status]}>{STATUSES[status]}</Badge>
);
export const PriorityBadge = ({ priority }) => (
  <Badge style={PRIORITY_STYLES[priority]}>{PRIORITIES[priority]}</Badge>
);
