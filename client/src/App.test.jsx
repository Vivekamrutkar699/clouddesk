import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api/client.js';
import App from './App.jsx';

afterEach(() => vi.restoreAllMocks());

describe('startup page', () => {
  it('shows that the API is connected', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: {} });
    render(<App />);

    expect(await screen.findByText('API connected')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/health');
  });

  it('reports a database outage separately', async () => {
    vi.spyOn(api, 'get').mockRejectedValue({ response: { status: 503 } });
    render(<App />);

    expect(await screen.findByText(/database is unavailable/)).toBeInTheDocument();
  });

  it('shows an error when the API is unreachable', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('Network Error'));
    render(<App />);

    expect(await screen.findByText('Cannot reach the API')).toBeInTheDocument();
  });
});
