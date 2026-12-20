import { api } from './client.js';

const data = (response) => response.data.data;
const ticket = (response) => response.data.data.ticket;

export const listTickets = (params) => api.get('/tickets', { params }).then(data);
export const getTicket = (id) => api.get(`/tickets/${encodeURIComponent(id)}`).then(ticket);
export const createTicket = (body) => api.post('/tickets', body).then(ticket);
export const updateTicket = (id, changes) => api.patch(`/tickets/${id}`, changes).then(ticket);
export const deleteTicket = (id) => api.delete(`/tickets/${id}`);
export const addComment = (id, message) =>
  api.post(`/tickets/${id}/comments`, { message }).then(ticket);
export const listAgents = () => api.get('/users/agents').then((r) => data(r).agents);
