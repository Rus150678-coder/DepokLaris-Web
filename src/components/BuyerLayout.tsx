import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  LogIn,
  Menu,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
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
      isActive
        ? 'text-[#0B8A4B]'
        : 'text-[#5B6B62] hover:text-[#17231C]'
    }`;

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors duration-150 ${
      isActive ? 'text-[#0B8A4B]' : 'text-[#5B6B62]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7F5] text-[#17231C] pb-14 md:pb-0">
      {/* Crisp Sticky Grocery Header */}
      <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6 lg:gap-8 lg:px-8">
          {/* Zone 1: Brand */}
          <Link to="/" className="flex shrink-0 items-center" aria-label="DepokLaris">
            <img
              src="/assets/aistudio/image_5b34c883.png"
              alt="DepokLaris"
              className="h-9 w-auto object-contain mix-blend-multiply sm:h-11"
            />
          </Link>

          {/* Zone 2: Search (shop) OR clean nav links */}
          {typeof onSearchChange === 'function' ? (
            <div className="relative hidden max-w-lg flex-1 md:block">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B8A4B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari sayur, lauk, jajanan, atau toko UMKM Depok..."
                aria-label="Cari produk di DepokLaris"
                className="h-11 w-full rounded-full border border-[#DDE6E0] bg-[#F4F7F5] pl-11 pr-4 text-sm text-[#17231C] placeholder:text-[#5B6B62] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#5B6B62] hover:bg-slate-200/70 hover:text-[#17231C]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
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
                  Penjual
                </NavLink>
              )}
              {showAdminConsole && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </nav>
          )}

          {/* Zone 3: Quick Nav + Primary Cart CTA + Auth */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {typeof onSearchChange === 'function' && (
              <nav className="mr-1 hidden items-center gap-5 xl:flex" aria-label="Navigasi utama">
                {user && (
                  <NavLink to="/pesanan" className={navLinkClass}>
                    Pesanan
                  </NavLink>
                )}
                {showSellerConsole && (
                  <NavLink to="/seller" className={navLinkClass}>
                    Penjual
                  </NavLink>
                )}
                {showAdminConsole && (
                  <NavLink to="/admin" className={navLinkClass}>
                    Admin
                  </NavLink>
                )}
              </nav>
            )}

            <Link
              to="/keranjang"
              className="hidden h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#0B8A4B] px-4 text-sm font-bold text-white shadow-[0_4px_14px_rgba(11,138,75,0.24)] transition-all duration-200 hover:bg-[#065F46] md:inline-flex"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Keranjang</span>
              <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#F59E0B] px-1.5 text-[11px] font-extrabold text-[#17231C] tabular-nums">
                {totalItems}
              </span>
            </Link>

            {user ? (
              <div className="hidden items-center gap-2 md:flex">
                <span className="max-w-[120px] truncate text-sm font-semibold text-[#065F46]">
                  {displayName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-[#DDE6E0] bg-white px-3.5 text-xs font-bold text-[#5B6B62] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#065F46]"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 md:flex">
                <Link
                  to="/daftar-seller"
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap px-2.5 text-sm font-bold text-[#065F46] transition-colors duration-200 hover:text-[#0B8A4B]"
                >
                  Buka Toko
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap px-2.5 text-sm font-semibold text-[#17231C] transition-colors duration-200 hover:text-[#0B8A4B]"
                >
                  Masuk
                </Link>
                <Link
                  to="/daftar"
                  className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-[#0B8A4B] bg-white px-4 text-sm font-semibold text-[#0B8A4B] transition-colors duration-200 hover:bg-[#ECFDF5]"
                >
                  Daftar
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DDE6E0] bg-[#F4F7F5] text-[#17231C] transition-colors duration-200 hover:bg-[#ECFDF5] md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Navigasi seluler">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#17231C] hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
              >
                Belanja
              </Link>
              {user && (
                <Link
                  to="/pesanan"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#17231C] hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                >
                  Pesanan Saya
                </Link>
              )}
              {showSellerConsole ? (
                <Link
                  to="/seller"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#17231C] hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                >
                  Console Penjual
                </Link>
              ) : (
                <Link
                  to="/daftar-seller"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0B8A4B] hover:bg-[#ECFDF5]"
                >
                  Buka Toko Seller
                </Link>
              )}
              {showAdminConsole && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#17231C] hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                >
                  Console Admin
                </Link>
              )}
              <div className="my-2 border-t border-slate-100" />
              {user ? (
                <div className="flex items-center justify-between px-3 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#17231C]">{displayName}</p>
                    <p className="truncate text-xs text-[#5B6B62]">
                      {user.email || profile?.nomor_wa || '-'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="ml-3 rounded-xl border border-[#DDE6E0] px-3.5 py-1.5 text-xs font-semibold text-[#5B6B62] hover:bg-slate-50"
                  >
                    Keluar
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl border border-[#DDE6E0] text-sm font-semibold text-[#17231C]"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/daftar"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center rounded-xl bg-[#0B8A4B] text-sm font-semibold text-white"
                  >
                    Daftar
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {children}
      </main>

      {/* Dark Forest Footer */}
      <footer className="mt-10 bg-[#065F46] text-white">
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
                  className="h-9 w-auto object-contain"
                />
              </Link>
              <p className="text-sm leading-relaxed text-emerald-100/90">
                Aplikasi belanja kebutuhan harian dan produk UMKM Kota Depok dengan pengantaran
                cepat lokal serta pilihan bayar di tempat (COD) dari 11 kecamatan.
              </p>
            </div>

            <nav
              className="flex flex-wrap items-center gap-6 text-sm font-semibold"
              aria-label="Footer"
            >
              <Link to="/" className="text-emerald-100 transition-colors hover:text-white">
                Belanja
              </Link>
              <Link to="/keranjang" className="text-emerald-100 transition-colors hover:text-white">
                Keranjang
              </Link>
              <Link
                to="/daftar-seller"
                className="text-[#FDE68A] transition-colors hover:text-white"
              >
                Buka Toko
              </Link>
              <Link to="/seller" className="text-emerald-100 transition-colors hover:text-white">
                Masuk Penjual
              </Link>
              <Link
                to="/lupa-password"
                className="text-emerald-100 transition-colors hover:text-white"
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

      {/* Grocery App Style Mobile Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Navigasi bawah seluler"
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-stretch border-t border-black/[0.06] bg-white/95 backdrop-blur md:hidden"
      >
        <NavLink to="/" end className={mobileTabClass}>
          <Home className="h-5 w-5" aria-hidden="true" />
          <span>Beranda</span>
        </NavLink>

        <NavLink to="/keranjang" className={mobileTabClass}>
          <span className="relative">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {totalItems > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-extrabold text-[#17231C] tabular-nums">
                {totalItems}
              </span>
            )}
          </span>
          <span>Keranjang</span>
        </NavLink>

        <NavLink to="/pesanan" className={mobileTabClass}>
          <Package className="h-5 w-5" aria-hidden="true" />
          <span>Pesanan</span>
        </NavLink>

        <NavLink
          to={user ? (showAdminConsole ? '/admin' : showSellerConsole ? '/seller' : '/pesanan') : '/login'}
          className={mobileTabClass}
        >
          {user ? (
            <User className="h-5 w-5" aria-hidden="true" />
          ) : (
            <LogIn className="h-5 w-5" aria-hidden="true" />
          )}
          <span>{user ? (showAdminConsole ? 'Admin' : showSellerConsole ? 'Toko' : 'Akun') : 'Masuk'}</span>
        </NavLink>
      </nav>
    </div>
  );
}
