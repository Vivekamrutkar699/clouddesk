import { ChartColumn, CirclePlus, LayoutDashboard, LifeBuoy, Ticket, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';

const linksFor = (role) => [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/tickets', label: role === 'agent' ? 'All Tickets' : 'My Tickets', Icon: Ticket },
  { to: '/tickets/new', label: 'Create Ticket', Icon: CirclePlus },
  ...(role === 'agent' ? [{ to: '/analytics', label: 'Analytics', Icon: ChartColumn }] : []),
  { to: '/profile', label: 'Profile', Icon: UserRound },
];

// "All Tickets" stays highlighted on a ticket's page, but not on "Create Ticket".
const isActive = (to, pathname) =>
  to === '/tickets'
    ? pathname.startsWith('/tickets') && pathname !== '/tickets/new'
    : pathname === to;

export function Sidebar({ role, pathname, collapsed, onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-slate-300">
      <div className="flex h-14 items-center gap-2 px-4 font-semibold text-white">
        <LifeBuoy aria-hidden="true" className="size-6 shrink-0 text-blue-400" />
        <span className={collapsed ? 'sr-only' : ''}>CloudDesk</span>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-1 p-2">
        {linksFor(role).map(({ to, label, Icon }) => {
          const active = isActive(to, pathname);
          return (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              title={collapsed ? label : undefined}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                active ? 'bg-primary text-white' : 'hover:bg-slate-800 hover:text-white'
              } ${collapsed ? 'justify-center' : ''}`}
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <span className={collapsed ? 'sr-only' : ''}>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
