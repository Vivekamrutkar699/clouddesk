import { z } from 'zod';
import { CATEGORIES, LIMITS, PRIORITIES, STATUSES, TICKET_TYPES } from '../models/Ticket.js';

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Not a valid id');

const text = (label, max, min = 1) =>
  z
    .string()
    .trim()
    .min(min, min > 1 ? `${label} must be at least ${min} characters` : `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

// strictObject everywhere: fields such as status or createdBy are rejected, not ignored.
export const createTicketSchema = z.strictObject({
  title: text('Title', LIMITS.title, 3),
  description: text('Description', LIMITS.description),
  type: z.enum(TICKET_TYPES),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES).default('medium'),
});

export const updateTicketSchema = z
  .strictObject({
    status: z.enum(STATUSES),
    priority: z.enum(PRIORITIES),
    assignedTo: objectId.nullable(), // null removes the assignment
    resolution: text('Resolution', LIMITS.resolution),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to change');

export const commentSchema = z.strictObject({
  message: text('Comment', LIMITS.comment),
});

const wholeNumber = z.string().regex(/^\d+$/, 'Must be a whole number').transform(Number);

export const listTicketsSchema = z.strictObject({
  page: wholeNumber.pipe(z.number().min(1).max(100000)).default(1),
  limit: wholeNumber.pipe(z.number().min(1).max(100)).default(10),
  search: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  category: z.enum(CATEGORIES).optional(),
  type: z.enum(TICKET_TYPES).optional(),
  // A leading "-" means newest or most urgent first.
  sort: z
    .enum(['createdAt', '-createdAt', 'updatedAt', '-updatedAt', 'priority', '-priority'])
    .default('-createdAt'),
});
