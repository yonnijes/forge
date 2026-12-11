import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Dumbbell, House, LineChart, Play, UserRound } from 'lucide-react';
import { cn } from '@/lib/cn';
import { UpdatePrompt } from '@/components/UpdatePrompt';

const tabs = [
  { to: '/', label: 'Inicio', icon: House, end: true },
  { to: '/routines', label: 'Rutinas', icon: Dumbbell, match: ['/routines', '/exercises'] },
  { to: '/workout', label: 'Entrenar', icon: Play, center: true },
  { to: '/progress', label: 'Progreso', icon: LineChart, match: ['/progress'] },
  { to: '/profile', label: 'Perfil', icon: UserRound, match: ['/profile'] },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function Layout() {
  const location = useLocation();

  return (
    <div className="min-h-dvh bg-bg">
      <ScrollToTop />
      <UpdatePrompt />
      <main className="mx-auto w-full max-w-md px-4 tabbar-pad">
        <Outlet />
      </main>
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md safe-bottom"
      >
        <div className="mx-auto grid w-full max-w-md grid-cols-5 items-end px-1 pt-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.end
                ? location.pathname === '/'
                : (tab.match ?? [tab.to]).some(
                    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
                  );
            if (tab.center) {
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  aria-current={active ? 'page' : undefined}
                  className="flex flex-col items-center gap-0.5 pb-1"
                >
                  <span
                    className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-fg shadow-lg transition-transform',
                      active && 'scale-105 ring-4 ring-accent/20',
                    )}
                  >
                    <Icon className="h-6 w-6" />
                  </span>
                  <span className={cn('text-[10px] font-semibold', active ? 'text-accent' : 'text-muted')}>
                    {tab.label}
                  </span>
                </NavLink>
              );
            }
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold transition-colors',
                  active ? 'text-accent' : 'text-muted',
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
                {tab.label}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function FullScreenLayout() {
  return (
    <div className="min-h-dvh bg-bg">
      <ScrollToTop />
      <Outlet />
    </div>
  );
}
