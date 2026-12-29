import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Package, ShoppingBag, Store as StoreIcon, Users, Wallet } from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { StatCardsSkeleton, TableSkeleton } from '../../components/LoadingSkeleton';
import { OrderStatusText } from '../../components/StatusText';
import { useToast } from '../../contexts/ToastContext';
import {
  formatDateTime,
  formatRupiah,
  getErrorMessage,
  isStoreActiveStatus,
  shortOrderId,
} from '../../lib/format';
import { listAllOrders } from '../../services/orders';
import { listAllProductsWithStores } from '../../services/products';
import { listProfiles } from '../../services/profiles';
import { listStores } from '../../services/stores';
import type { Order, Product, Profile, Store } from '../../types/database';
import { ADMIN_NAV_ITEMS } from './adminNav';

export function AdminDashboard() {
  const { error: toastError } = useToast();

  const [users, setUsers] = useState<Profile[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [u, s, p, o] = await Promise.all([
        listProfiles(),
        listStores(),
        listAllProductsWithStores(),
        listAllOrders(),
      ]);
      setUsers(u);
      setStores(s);
      setProducts(p);
      setOrders(o);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat ringkasan admin', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'batal')
        .reduce((sum, o) => sum + Number(o.total ?? 0), 0),
    [orders]
  );

  return (
    <ConsoleLayout
      consoleTitle="Konsol Admin"
      pageTitle="Ringkasan Platform"
      pageSubtitle="Pantau statistik pengguna, toko UMKM, produk, dan transaksi DepokLaris"
      navItems={ADMIN_NAV_ITEMS}
      headerActions={
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#1E293B] transition-all duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B] disabled:opacity-50"
        >
          Muat Ulang
        </button>
      }
    >
      {loading ? (
        <div className="space-y-6">
          <StatCardsSkeleton count={5} />
          <TableSkeleton rows={6} cols={6} />
        </div>
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat data platform"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={loadAll}
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
            >
              Coba Lagi
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Link
              to="/admin/pengguna"
              className="flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-[0_2px_16px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(15,23,42,0.09)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">Total Pengguna</p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {users.length}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {users.filter((u) => u.role === 'penjual').length} penjual
                </p>
              </div>
            </Link>

            <Link
              to="/admin/toko"
              className="flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-[0_2px_16px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(15,23,42,0.09)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
                <StoreIcon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">Total Toko</p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {stores.length}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {stores.filter((s) => s.verification_status === 'approved' && isStoreActiveStatus(s.status)).length}{' '}
                  disetujui
                </p>
              </div>
            </Link>

            <Link
              to="/admin/produk"
              className="flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-[0_2px_16px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(15,23,42,0.09)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-600">
                <Package className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">Total Produk</p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {products.length}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {products.filter((p) => p.aktif).length} aktif
                </p>
              </div>
            </Link>

            <Link
              to="/admin/pesanan"
              className="flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-[0_2px_16px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(15,23,42,0.09)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-50 text-[#F59E0B]">
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">Total Pesanan</p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {orders.length}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {orders.filter((o) => o.status === 'menunggu' || o.status === 'pending').length}{' '}
                  menunggu
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-[0_2px_16px_rgba(15,23,42,0.05)] sm:col-span-2 lg:col-span-1">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#065F46]">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">Pendapatan</p>
                <p className="mt-0.5 truncate text-lg font-extrabold text-[#0B8A4B] tabular-nums">
                  {formatRupiah(totalRevenue)}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">Kecuali batal</p>
              </div>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-base font-bold text-[#1E293B]">Pesanan Terbaru</h2>
              <Link
                to="/admin/pesanan"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#0B8A4B] transition-colors hover:text-[#065F46]"
              >
                <span>Lihat semua</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {orders.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#64748B]">
                Belum ada pesanan tercatat di platform.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Kode Pesanan</th>
                      <th className="px-5 py-3">Pembeli</th>
                      <th className="px-5 py-3">Toko</th>
                      <th className="px-5 py-3">Waktu</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.slice(0, 8).map((order) => (
                      <tr key={order.id} className="transition-colors duration-150 hover:bg-[#F8FAFC]">
                        <td className="whitespace-nowrap px-5 py-3 text-xs font-bold text-[#1E293B] tabular-nums">
                          {shortOrderId(order.id)}
                        </td>
                        <td className="px-5 py-3 text-[#1E293B]">
                          {order.nama_penerima || order.profiles?.nama || order.profiles?.nomor_wa || '-'}
                        </td>
                        <td className="px-5 py-3 text-[#64748B]">
                          {order.stores?.nama_toko || '-'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-xs text-[#64748B] tabular-nums">
                          {formatDateTime(order.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-bold text-[#0B8A4B] tabular-nums">
                          {formatRupiah(order.total)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3">
                          <OrderStatusText status={order.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </ConsoleLayout>
  );
}
