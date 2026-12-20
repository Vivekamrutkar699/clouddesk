import { api } from './client.js';

export const getDashboardStats = () => api.get('/dashboard/stats').then((r) => r.data.data);
