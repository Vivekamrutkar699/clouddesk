import axios from 'axios';

// A relative base URL keeps requests same-origin in development and production.
export const api = axios.create({ baseURL: '/api', timeout: 10000 });
