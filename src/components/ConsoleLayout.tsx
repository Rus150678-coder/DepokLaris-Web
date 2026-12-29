import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ROLE_LABEL } from '../lib/format';

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

interface ConsoleLayoutProps {
  consoleTitle: string;
  pageTitle: string;
  pageSubtitle?: string;
  navItems: SidebarNavItem[];
  headerActions?: ReactNode;
  children: ReactNode;
}

export function ConsoleLayout({
  consoleTitle,
  pageTitle,
  pageSubtitle,
  navItems,
  headerActions,
  children,
}: ConsoleLayoutProps) {
  const { user, profile, signOut } = useAuth();
  const { success } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    success('Berhasil keluar', 'Anda telah keluar dari DepokLaris Console.');
    navigate('/login');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
      isActive
        ? 'bg-[#0B8A4B] text-white shadow-sm'
        : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
    }`;

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#065F46] text-white">
      <div className="flex h-20 items-center justify-between border-b border-emerald-700/60 px-5">
        <Link
          to={navItems[0]?.to || '/'}
          className="inline-flex min-w-0 shrink-0 items-center rounded-xl bg-white px-3 py-1.5 shadow-sm"
          aria-label="DepokLaris Console"
        >
          <img
            src="/assets/aistudio/image_5b34c883.png"
            alt="DepokLaris"
            className="h-10 w-auto max-w-[165px] object-contain"
          />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup menu samping"
          className="rounded-xl p-1.5 text-emerald-100 transition-colors hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-5 pb-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/80">
          {consoleTitle}
        </p>
      </div>

      <nav className="flex-1 space-y-1.5 px-4" aria-label="Menu konsol">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={navClass}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-emerald-700/60 p-4">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-emerald-100/90 transition-colors duration-200 hover:bg-white/10 hover:text-white"
        >
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Lihat Toko Pembeli</span>
        </Link>

        <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
          <p className="truncate text-sm font-bold text-white">
            {profile?.nama || user?.email || 'Pengguna'}
          </p>
          <p className="mt-0.5 truncate text-xs text-emerald-100/80">
            {profile?.role ? ROLE_LABEL[profile.role] : '-'}
            {profile?.kecamatan ? ` · ${profile.kecamatan}` : ''}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#065F46] transition-all duration-200 hover:bg-[#ECFDF5]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 shadow-[4px_0_24px_rgba(6,95,70,0.08)] lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between gap-4 bg-white/95 px-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu samping"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#1E293B] hover:bg-[#ECFDF5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold tracking-tight text-[#1E293B]">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="hidden truncate text-xs font-medium text-[#64748B] sm:block">
                  {pageSubtitle}
                </p>
              )}
            </div>
          </div>

          {headerActions && <div className="flex shrink-0 items-center gap-2">{headerActions}</div>}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
