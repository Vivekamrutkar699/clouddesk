import mongoose from 'mongoose';
import { LIMITS, Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const PERSON = 'name email role';

const DETAIL_PEOPLE = [
  { path: 'createdBy', select: PERSON },
  { path: 'assignedTo', select: PERSON },
  { path: 'comments.author', select: 'name role' },
  { path: 'activity.actor', select: 'name role' },
];

const notFound = () => new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');

// The single definition of "which tickets may this user touch". Every read and write uses it.
export function visibleTo(user) {
  const filter = { deletedAt: null };
  if (user.role !== 'agent') filter.createdBy = user._id;
  return filter;
}

// Another person's ticket looks exactly like a missing one, so ids reveal nothing.
async function findVisible(user, id) {
  const ticket = await Ticket.findOne({ ...visibleTo(user), _id: id });
  if (!ticket) throw notFound();
  return ticket;
}

async function saveOrConflict(ticket) {
  try {
    await ticket.save();
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) {
      throw new AppError(
        409,
        'TICKET_CONFLICT',
        'Someone else changed this ticket. Reload it and try again.',
      );
    }
    throw error;
  }
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function listTickets(user, { page, limit, search, sort, ...filters }) {
  // `filters` holds only the validated status, priority, category and type.
  const query = { ...filters, ...visibleTo(user) };

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ title: pattern }, { description: pattern }];
  }

  const direction = sort.startsWith('-') ? -1 : 1;
  const name = sort.replace('-', '');
  const field = name === 'priority' ? 'priorityRank' : name;

  const [tickets, total] = await Promise.all([
    Ticket.find(query)
      .select('-comments -activity')
      // _id breaks ties, so a ticket cannot appear on two pages.
      .sort({ [field]: direction, _id: direction })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('createdBy', PERSON)
      .populate('assignedTo', PERSON),
    Ticket.countDocuments(query),
  ]);

  return { tickets, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getTicket(user, id) {
  const ticket = await findVisible(user, id);
  return ticket.populate(DETAIL_PEOPLE);
}

export async function createTicket(user, { title, description, type, category, priority }) {
  const ticket = await Ticket.create({
    title,
    description,
    type,
    category,
    priority,
    status: 'open',
    createdBy: user._id,
    activity: [{ actor: user._id, action: 'created', newValue: 'open' }],
  });
  return ticket.populate(DETAIL_PEOPLE);
}

async function findAgent(id) {
  const agent = await User.findOne({ _id: id, role: 'agent' });
  if (!agent) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted fields', [
      { field: 'assignedTo', message: 'Tickets can only be assigned to a support agent' },
    ]);
  }
  return agent;
}

// Only agents reach this: the route checks the role first.
export async function updateTicket(user, id, changes) {
  const ticket = await findVisible(user, id);
  const nextStatus = changes.status ?? ticket.status;
  const resolving = nextStatus === 'resolved' && ticket.status !== 'resolved';
  const reopening = ticket.status === 'resolved' && nextStatus !== 'resolved';

  if (resolving && !changes.resolution) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted fields', [
      { field: 'resolution', message: 'A resolution is required to resolve a ticket' },
    ]);
  }
  if (changes.resolution && nextStatus !== 'resolved') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted fields', [
      { field: 'resolution', message: 'A resolution can only be set on a resolved ticket' },
    ]);
  }

  // Each helper only records a history entry when the value really changes.
  const record = (action, previousValue, newValue) => {
    ticket.activity.push({ actor: user._id, action, previousValue, newValue });
  };
  const change = (field, value, action) => {
    if (value === undefined || value === ticket[field]) return;
    record(action, ticket[field], value);
    ticket[field] = value;
  };

  if (changes.assignedTo !== undefined) {
    const currentId = ticket.assignedTo?.toString() ?? null;
    if (changes.assignedTo?.toLowerCase() !== currentId?.toLowerCase()) {
      const agent = changes.assignedTo ? await findAgent(changes.assignedTo) : null;
      const previous = currentId ? await User.findById(currentId) : null;
      // Names are stored as they were at the time, so the history stays readable.
      record('assignment_changed', previous?.name ?? null, agent?.name ?? null);
      ticket.assignedTo = agent?._id ?? null;
    }
  }

  change('priority', changes.priority, 'priority_changed');
  change('status', changes.status, 'status_changed');

  if (reopening) {
    // The old text stays in the history; the open ticket no longer claims to be resolved.
    change('resolution', null, 'resolution_changed');
    ticket.resolvedAt = null;
  } else {
    change('resolution', changes.resolution, 'resolution_changed');
    if (resolving) ticket.resolvedAt = new Date();
  }

  if (ticket.isModified()) await saveOrConflict(ticket);
  return ticket.populate(DETAIL_PEOPLE);
}

export async function softDeleteTicket(user, id) {
  const ticket = await findVisible(user, id);
  ticket.deletedAt = new Date();
  ticket.activity.push({ actor: user._id, action: 'deleted' });
  await saveOrConflict(ticket);
}

export async function addComment(user, id, { message }) {
  // One atomic update: access, the comment limit and the insert cannot drift apart.
  const lastSlot = `comments.${LIMITS.commentsPerTicket - 1}`;
  const result = await Ticket.updateOne(
    { ...visibleTo(user), _id: id, [lastSlot]: { $exists: false } },
    { $push: { comments: { author: user._id, message } } },
    { runValidators: true },
  );

  if (result.matchedCount === 0) {
    await findVisible(user, id); // throws 404 unless the limit was the reason
    throw new AppError(409, 'COMMENT_LIMIT', 'This ticket cannot take any more comments');
  }
  return getTicket(user, id);
}
