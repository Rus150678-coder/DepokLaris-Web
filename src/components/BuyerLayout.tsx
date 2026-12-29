import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingCart, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';

interface BuyerLayoutProps {
  children: ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
}

export function BuyerLayout({ children, searchValue, onSearchChange }: BuyerLayoutProps) {
  const { user, profile, role, hasStore, signOut } = useAuth();
  const { totalItems } = useCart();
  const { success } = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const showSellerConsole = Boolean(user) && (role === 'penjual' || hasStore);
  const showAdminConsole = Boolean(user) && role === 'admin';
  const displayName = profile?.nama || user?.email?.split('@')[0] || 'Pengguna';

  const handleLogout = async () => {
    await signOut();
    success('Berhasil keluar', 'Anda telah keluar dari akun DepokLaris.');
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 text-sm font-semibold transition-colors duration-200 ${
      isActive ? 'text-[#0B8A4B]' : 'text-[#64748B] hover:text-[#1E293B]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#1E293B]">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 shadow-[0_2px_16px_rgba(15,23,42,0.06)] backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:gap-6 lg:px-8">
          {/* Left: Logo */}
          <Link to="/" className="flex shrink-0 items-center" aria-label="DepokLaris">
            <img
              src="/assets/aistudio/image_5b34c883.png"
              alt="DepokLaris"
              className="h-11 w-auto object-contain mix-blend-multiply sm:h-12 lg:h-14"
            />
          </Link>

          {/* Center: Desktop Search Bar */}
          {typeof onSearchChange === 'function' ? (
            <div className="relative hidden max-w-md flex-1 lg:block">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari produk UMKM, kategori, atau toko..."
                aria-label="Cari produk di DepokLaris"
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 text-sm text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>
          ) : (
            <nav className="hidden items-center gap-6 md:flex" aria-label="Navigasi utama">
              <NavLink to="/" end className={navLinkClass}>
                Belanja
              </NavLink>
              {user && (
                <NavLink to="/pesanan" className={navLinkClass}>
                  Pesanan Saya
                </NavLink>
              )}
              {showSellerConsole && (
                <NavLink to="/seller" className={navLinkClass}>
                  Console Penjual
                </NavLink>
              )}
              {showAdminConsole && (
                <NavLink to="/admin" className={navLinkClass}>
                  Console Admin
                </NavLink>
              )}
            </nav>
          )}

          {/* Right: Nav links (when search active) + Cart + Auth */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {typeof onSearchChange === 'function' && (
              <nav className="mr-1 hidden items-center gap-5 xl:flex" aria-label="Navigasi utama">
                {user && (
                  <NavLink to="/pesanan" className={navLinkClass}>
                    Pesanan Saya
                  </NavLink>
                )}
                {showSellerConsole && (
                  <NavLink to="/seller" className={navLinkClass}>
                    Console Penjual
                  </NavLink>
                )}
                {showAdminConsole && (
                  <NavLink to="/admin" className={navLinkClass}>
                    Console Admin
                  </NavLink>
                )}
              </nav>
            )}

            <Link
              to="/keranjang"
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#0B8A4B] px-3.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] hover:shadow-md"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Keranjang</span>
              <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-bold tabular-nums">
                {totalItems}
              </span>
            </Link>

            {user ? (
              <div className="hidden items-center gap-2 md:flex">
                <span className="max-w-[130px] truncate rounded-xl bg-[#ECFDF5] px-3 py-2 text-sm font-semibold text-[#065F46]">
                  {displayName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-[#64748B] transition-all duration-200 hover:bg-slate-50 hover:text-[#1E293B]"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 md:flex">
                <Link
                  to="/login"
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                >
                  Masuk
                </Link>
                <Link
                  to="/daftar"
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-xl border-2 border-[#0B8A4B] bg-white px-3.5 text-sm font-semibold text-[#0B8A4B] transition-all duration-200 hover:bg-[#ECFDF5]"
                >
                  Daftar
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Navigasi seluler">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E293B] transition-colors hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
              >
                Belanja
              </Link>
              {user && (
                <Link
                  to="/pesanan"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E293B] transition-colors hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                >
                  Pesanan Saya
                </Link>
              )}
              {showSellerConsole && (
                <Link
                  to="/seller"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E293B] transition-colors hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                >
                  Console Penjual
                </Link>
              )}
              {showAdminConsole && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E293B] transition-colors hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                >
                  Console Admin
                </Link>
              )}
              <div className="my-2 border-t border-slate-100" />
              {user ? (
                <div className="flex items-center justify-between px-3 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#1E293B]">{displayName}</p>
                    <p className="truncate text-xs text-[#64748B]">
                      {user.email || profile?.nomor_wa || '-'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="ml-3 rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
                  >
                    Keluar
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-[#1E293B] hover:bg-slate-50"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/daftar"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl border-2 border-[#0B8A4B] text-sm font-semibold text-[#0B8A4B] hover:bg-[#ECFDF5]"
                  >
                    Daftar
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>

      {/* Dark Green Footer */}
      <footer className="mt-8 bg-[#065F46] text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-md space-y-3">
              <Link
                to="/"
                className="inline-flex items-center rounded-xl bg-white px-4 py-2 shadow-sm"
                aria-label="DepokLaris"
              >
                <img
                  src="/assets/aistudio/image_5b34c883.png"
                  alt="DepokLaris"
                  className="h-10 w-auto object-contain"
                />
              </Link>
              <p className="text-sm leading-relaxed text-emerald-100/90">
                Marketplace lokal Kota Depok untuk mendukung produk UMKM pilihan dengan kemudahan
                COD dan antar lokal dari 11 kecamatan.
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-6 text-sm font-semibold" aria-label="Footer">
              <Link to="/" className="text-emerald-100 transition-colors duration-200 hover:text-white">
                Belanja
              </Link>
              <Link
                to="/seller"
                className="text-emerald-100 transition-colors duration-200 hover:text-white"
              >
                Masuk Penjual
              </Link>
              <Link
                to="/lupa-password"
                className="text-emerald-100 transition-colors duration-200 hover:text-white"
              >
                Bantuan
              </Link>
            </nav>
          </div>

          <div className="mt-8 flex flex-col gap-1 border-t border-emerald-700/60 pt-5 text-xs text-emerald-200 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} DepokLaris. Hak cipta dilindungi.</span>
            <span>Developer By Gustav Rustammunaf</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
