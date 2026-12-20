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

  it('shows an error when the API is unreachable', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('Network Error'));
    render(<App />);

    expect(await screen.findByText('Cannot reach the API')).toBeInTheDocument();
  });
});
