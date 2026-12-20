import { PageHeader } from '../components/common/PageHeader.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { ROLES } from '../utils/constants.js';
import { formatDate } from '../utils/format.js';

export function ProfilePage() {
  const { user } = useAuth();
  const facts = [
    ['Name', user.name],
    ['Email', user.email],
    ['Role', ROLES[user.role]],
    ['Member since', formatDate(user.createdAt)],
  ];

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Profile" description="Your account details." />
      <dl className="card divide-y divide-slate-200">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-2 px-5 py-4 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium break-all">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
