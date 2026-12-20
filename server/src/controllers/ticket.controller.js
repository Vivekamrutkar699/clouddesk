import * as tickets from '../services/ticket.service.js';

const sendTicket = (res, ticket, status = 200) =>
  res.status(status).json({ success: true, data: { ticket } });

export async function list(req, res) {
  const data = await tickets.listTickets(req.user, req.validatedQuery);
  res.json({ success: true, data });
}

export async function create(req, res) {
  sendTicket(res, await tickets.createTicket(req.user, req.body), 201);
}

export async function show(req, res) {
  sendTicket(res, await tickets.getTicket(req.user, req.params.id));
}

export async function update(req, res) {
  sendTicket(res, await tickets.updateTicket(req.user, req.params.id, req.body));
}

export async function remove(req, res) {
  await tickets.softDeleteTicket(req.user, req.params.id);
  res.json({ success: true, data: null });
}

export async function comment(req, res) {
  sendTicket(res, await tickets.addComment(req.user, req.params.id, req.body), 201);
}
