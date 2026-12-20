import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

// Fictional records. `by` is who reported it; `assigned` means the seed agent owns it.
export const DEMO_TICKETS = [
  { daysAgo: 6, by: 'employee', type: 'incident', category: 'hardware', priority: 'high', status: 'resolved', assigned: true, title: 'Laptop battery drains within an hour', description: 'The battery falls from full to empty in about an hour, even with only email open.', comment: 'It also gets very warm near the hinge.', resolution: 'Replaced the battery under warranty and updated the power management driver.' },
  { daysAgo: 6, by: 'employee', type: 'service_request', category: 'software', priority: 'low', status: 'resolved', assigned: true, title: 'Install diagramming software', description: 'I need a diagramming tool for the process maps due next month.', resolution: 'Installed the approved diagramming tool and assigned a licence.' },
  { daysAgo: 5, by: 'agent', type: 'incident', category: 'network', priority: 'critical', status: 'resolved', assigned: true, title: 'Meeting room Wi-Fi unavailable', description: 'No devices could join the wireless network in the second floor meeting rooms.', resolution: 'Restarted the failed access point and replaced its network cable.' },
  { daysAgo: 5, by: 'employee', type: 'incident', category: 'access', priority: 'high', status: 'in_progress', assigned: true, title: 'Locked out of the payroll portal', description: 'The portal says my account is locked after the password change.', comment: 'I need it before the end of the week.' },
  { daysAgo: 4, by: 'employee', type: 'service_request', category: 'hardware', priority: 'medium', status: 'open', assigned: false, title: 'Request a second monitor', description: 'A second screen would help with reconciling spreadsheets.' },
  { daysAgo: 3, by: 'employee', type: 'incident', category: 'software', priority: 'medium', status: 'open', assigned: true, reopened: true, title: 'Email client crashes when attaching files', description: 'The application closes as soon as I choose a file to attach.', comment: 'It started crashing again after yesterday.', resolution: 'Repaired the email client installation.' },
  { daysAgo: 3, by: 'agent', type: 'service_request', category: 'access', priority: 'medium', status: 'resolved', assigned: true, title: 'Create accounts for a new starter', description: 'Email, file share and chat accounts are needed for a new team member.', resolution: 'Created the accounts and sent the sign-in instructions to the manager.' },
  { daysAgo: 2, by: 'employee', type: 'incident', category: 'network', priority: 'high', status: 'in_progress', assigned: true, title: 'VPN disconnects every few minutes', description: 'Working from home, the VPN drops roughly every ten minutes.', comment: 'Restarting the router did not help.' },
  { daysAgo: 2, by: 'employee', type: 'service_request', category: 'other', priority: 'low', status: 'open', assigned: false, title: 'Move desk phone to new seat', description: 'I have moved desks and my extension should follow me.' },
  { daysAgo: 1, by: 'agent', type: 'incident', category: 'hardware', priority: 'critical', status: 'in_progress', assigned: true, title: 'File server disk health warning', description: 'Monitoring reports a failing disk in the shared file server.', comment: 'Replacement disk has been ordered.' },
  { daysAgo: 1, by: 'employee', type: 'incident', category: 'software', priority: 'medium', status: 'open', assigned: false, title: 'Spreadsheet macros are disabled', description: 'The monthly report macros no longer run after the latest update.' },
  { daysAgo: 0, by: 'employee', type: 'incident', category: 'hardware', priority: 'medium', status: 'open', assigned: false, title: 'Third floor printer keeps jamming', description: 'Paper jams on almost every double sided job.' },
  { daysAgo: 0, by: 'employee', type: 'service_request', category: 'access', priority: 'high', status: 'open', assigned: false, title: 'Access to the finance shared folder', description: 'I joined the finance project and need read access to its folder.' },
  { daysAgo: 0, by: 'agent', type: 'service_request', category: 'software', priority: 'low', status: 'open', assigned: true, title: 'Renew design software licences', description: 'Three licences expire at the end of the month.' },
];

// A fixed id per record is what makes seeding repeatable: CD-5EED01, CD-5EED02, …
export const demoTicketId = (index) =>
  `${'0'.repeat(18)}5eed${(index + 1).toString(16).padStart(2, '0')}`;

function createdTime(now, daysAgo, index) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  // Today's records sit shortly before now without slipping into yesterday.
  if (daysAgo === 0) return new Date(Math.max(today, now.getTime() - (index + 1) * 60 * 1000));
  return new Date(today - daysAgo * DAY_MS + (8 + (index % 9)) * HOUR_MS);
}

// Builds a ticket with the history the API would have recorded.
function buildTicket(demo, index, people, now) {
  const { agent } = people;
  const author = people[demo.by];
  const createdAt = createdTime(now, demo.daysAgo, index);
  // Later events follow the creation time and never pass "now".
  const gap = Math.min(HOUR_MS, (now - createdAt) / 8);
  let step = 0;
  let last = createdAt;
  const next = () => {
    step += 1;
    last = new Date(createdAt.getTime() + step * gap);
    return last;
  };

  const activity = [{ actor: author._id, action: 'created', newValue: 'open', timestamp: createdAt }];
  const comments = [];
  const record = (action, previousValue, newValue) =>
    activity.push({ actor: agent._id, action, previousValue, newValue, timestamp: next() });
  let resolvedAt = null;

  if (demo.assigned) record('assignment_changed', null, agent.name);
  if (demo.comment) comments.push({ author: author._id, message: demo.comment, createdAt: next() });
  if (demo.status === 'in_progress') record('status_changed', 'open', 'in_progress');
  if (demo.status === 'resolved' || demo.reopened) {
    record('status_changed', 'open', 'resolved');
    resolvedAt = last;
    record('resolution_changed', null, demo.resolution);
  }
  if (demo.reopened) {
    record('status_changed', 'resolved', 'open');
    record('resolution_changed', demo.resolution, null);
    resolvedAt = null;
  }

  return new Ticket({
    _id: demoTicketId(index),
    title: demo.title,
    description: demo.description,
    type: demo.type,
    category: demo.category,
    priority: demo.priority,
    status: demo.status,
    createdBy: author._id,
    assignedTo: demo.assigned ? agent._id : null,
    resolution: demo.status === 'resolved' ? demo.resolution : null,
    resolvedAt,
    comments,
    activity,
    createdAt,
    updatedAt: last,
  });
}

// Only adds the demo records that are missing. Existing ones, even if edited or
// soft-deleted, and every other ticket are left exactly as they are.
export async function seedDemoTickets({ nodeEnv, agentEmail, employeeEmail, now = new Date() }) {
  if (nodeEnv !== 'development') {
    throw new Error('Demo tickets are only created when NODE_ENV=development');
  }
  const agent = await User.findOne({ email: agentEmail, role: 'agent' });
  const employee = await User.findOne({ email: employeeEmail, role: 'employee' });
  if (!agent || !employee) throw new Error('Seed the demo accounts before the demo tickets');

  let created = 0;
  for (const [index, demo] of DEMO_TICKETS.entries()) {
    if (await Ticket.exists({ _id: demoTicketId(index) })) continue;
    // timestamps: false keeps the backdated createdAt and updatedAt.
    await buildTicket(demo, index, { agent, employee }, now).save({ timestamps: false });
    created += 1;
  }
  return { created, existing: DEMO_TICKETS.length - created };
}
