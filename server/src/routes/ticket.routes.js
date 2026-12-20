import { Router } from 'express';
import { comment, create, list, remove, show, update } from '../controllers/ticket.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateId, validateQuery } from '../middleware/validate.js';
import {
  commentSchema,
  createTicketSchema,
  listTicketsSchema,
  updateTicketSchema,
} from '../validators/ticket.validators.js';

export const ticketRouter = Router();
const agentOnly = requireRole('agent');

ticketRouter.use(requireAuth);
ticketRouter.param('id', validateId);

ticketRouter.get('/', validateQuery(listTicketsSchema), list);
ticketRouter.post('/', validateBody(createTicketSchema), create);
ticketRouter.get('/:id', show);
// The role check comes before validation, so employees always get 403 here.
ticketRouter.patch('/:id', agentOnly, validateBody(updateTicketSchema), update);
ticketRouter.delete('/:id', agentOnly, remove);
ticketRouter.post('/:id/comments', validateBody(commentSchema), comment);
