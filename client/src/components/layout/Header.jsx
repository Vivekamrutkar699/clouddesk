import { LogOut, Menu, PanelLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/errors.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { ROLES } from '../../utils/constants.js';
import { Button } from '../common/Button.jsx';

export function Header({ collapsed, onToggleSidebar, onOpenMenu }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    try {
      await logout();
    } catch (error) {
      setBusy(false);
      toast.error(`Could not log out. ${getErrorMessage(error)}`);
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4">
      <button type="button" onClick={onOpenMenu} aria-label="Open menu" className="rounded p-1 lg:hidden">
        <Menu aria-hidden="true" className="size-5" />
      </button>
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="hidden rounded p-1 lg:block"
      >
        <PanelLeft aria-hidden="true" className="size-5 text-muted" />
      </button>
      <Link to="/profile" className="ml-auto min-w-0 rounded text-right leading-tight">
        <span className="block truncate text-sm font-medium">{user.name}</span>
        <span className="block text-xs text-muted">{ROLES[user.role]}</span>
      </Link>
      <Button variant="secondary" onClick={handleLogout} loading={busy} aria-label="Log out">
        {!busy && <LogOut aria-hidden="true" className="size-4" />}
        <span className="hidden sm:inline">Log out</span>
      </Button>
    </header>
  );
}
