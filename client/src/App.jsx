import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from './api/client.js';

const STATES = {
  checking: { Icon: LoaderCircle, text: 'Checking API connection…', style: 'text-muted' },
  online: { Icon: CircleCheck, text: 'API connected', style: 'text-green-700' },
  databaseDown: {
    Icon: CircleAlert,
    text: 'API is running, but the database is unavailable',
    style: 'text-red-700',
  },
  offline: { Icon: CircleAlert, text: 'Cannot reach the API', style: 'text-red-700' },
};

export default function App() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    api
      .get('/health')
      .then(() => setStatus('online'))
      .catch((error) => setStatus(error.response?.status === 503 ? 'databaseDown' : 'offline'));
  }, []);

  const { Icon, text, style } = STATES[status];

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-2xl font-semibold">CloudDesk</h1>
        <p className="mt-1 text-muted">IT Incident &amp; Service Request Management</p>
        <p role="status" className={`mt-6 flex items-center gap-2 text-sm font-medium ${style}`}>
          <Icon aria-hidden="true" className="size-5" />
          {text}
        </p>
      </div>
    </main>
  );
}
