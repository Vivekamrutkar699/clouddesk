import { CATEGORIES, PRIORITIES, STATUSES, Ticket } from '../models/Ticket.js';
import { visibleTo } from './ticket.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_LIMIT = 5;

const countBy = (expression) => [{ $group: { _id: expression, count: { $sum: 1 } } }];

// Every allowed value is listed, in order, including those with no tickets.
function fill(keys, groups) {
  const counts = new Map(groups.map((group) => [group._id, group.count]));
  return keys.map((key) => ({ key, count: counts.get(key) ?? 0 }));
}

// Days are calendar days in UTC: today and the six before it.
export async function getStats(user, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const from = new Date(today - 6 * DAY_MS);
  const to = new Date(today + DAY_MS);
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(from.getTime() + i * DAY_MS).toISOString().slice(0, 10),
  );
  // The same rule as the ticket list: not deleted, and employees only see their own.
  const visible = visibleTo(user);

  const [[groups], recentTickets] = await Promise.all([
    Ticket.aggregate([
      { $match: visible },
      {
        $facet: {
          status: countBy('$status'),
          priority: countBy('$priority'),
          category: countBy('$category'),
          daily: [
            { $match: { createdAt: { $gte: from, $lt: to } } },
            ...countBy({ $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } }),
          ],
        },
      },
    ]),
    Ticket.find(visible)
      .select('-comments -activity')
      .sort({ createdAt: -1, _id: -1 })
      .limit(RECENT_LIMIT)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role'),
  ]);

  const byStatus = fill(STATUSES, groups.status);
  const [open, inProgress, resolved] = byStatus.map((entry) => entry.count);

  return {
    // The total is the sum of the statuses, so the two can never disagree.
    totals: { total: open + inProgress + resolved, open, inProgress, resolved },
    byStatus,
    byPriority: fill(PRIORITIES, groups.priority),
    byCategory: fill(CATEGORIES, groups.category),
    daily: {
      timezone: 'UTC',
      days: fill(days, groups.daily).map(({ key, count }) => ({ date: key, count })),
    },
    recentTickets,
  };
}
