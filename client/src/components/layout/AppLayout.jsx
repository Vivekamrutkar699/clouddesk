import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { Header } from './Header.jsx';
import { Sidebar } from './Sidebar.jsx';

function MobileMenu({ role, pathname, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
      className="m-0 h-dvh max-h-none w-64 p-0"
    >
      <button type="button" onClick={onClose} aria-label="Close menu" className="absolute top-4 right-3 text-white">
        <X aria-hidden="true" className="size-5" />
      </button>
      <Sidebar role={role} pathname={pathname} onNavigate={onClose} />
    </dialog>
  );
}

export function AppLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen lg:flex">
      <a href="#content" className="sr-only z-50 rounded bg-white px-3 py-2 text-sm focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to content
      </a>
      <aside className={`sticky top-0 hidden h-screen shrink-0 lg:block ${collapsed ? 'w-16' : 'w-60'}`}>
        <Sidebar role={user.role} pathname={pathname} collapsed={collapsed} />
      </aside>
      {menuOpen && (
        <MobileMenu role={user.role} pathname={pathname} onClose={() => setMenuOpen(false)} />
      )}
      <div className="min-w-0 flex-1">
        <Header
          collapsed={collapsed}
          onToggleSidebar={() => setCollapsed((value) => !value)}
          onOpenMenu={() => setMenuOpen(true)}
        />
        <main id="content" tabIndex={-1} className="mx-auto max-w-6xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
