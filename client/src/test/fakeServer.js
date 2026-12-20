import { AxiosError } from 'axios';
import { api } from '../api/client.js';

export const reply = (data, status = 200) => ({ status, body: { success: true, data } });
export const failure = (status, code, message, details) => ({
  status,
  body: { success: false, error: { code, message, details } },
});

// Replaces only the network layer, so the real Axios client and interceptors run.
// `routes` maps "GET /tickets" to a response or to a function returning one.
export function fakeServer(routes) {
  const calls = [];
  api.defaults.adapter = async (config) => {
    const key = `${config.method.toUpperCase()} ${config.url}`;
    const call = {
      key,
      params: config.params,
      body: config.data ? JSON.parse(config.data) : undefined,
      headers: config.headers,
    };
    calls.push(call);

    const route = routes[key];
    if (!route) throw new Error(`No fake route for ${key}`);
    const { status, body } = await (typeof route === 'function' ? route(call) : route);
    const response = { status, data: body, headers: {}, config };
    if (status < 400) return response;
    throw new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, response);
  };

  return {
    calls,
    sent: (key) => calls.filter((call) => call.key === key),
  };
}
