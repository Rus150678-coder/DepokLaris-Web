import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Package, ShoppingBag, Store, Wallet } from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { StatCardsSkeleton, TableSkeleton } from '../../components/LoadingSkeleton';
import { OrderStatusText } from '../../components/StatusText';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  formatDateTime,
  formatRupiah,
  getErrorMessage,
  isSameLocalDay,
  shortOrderId,
} from '../../lib/format';
import { listOrdersByStore } from '../../services/orders';
import { listProductsByStore } from '../../services/products';
import { getStoreByOwner } from '../../services/stores';
import type { Order, Product, Store as StoreRecord } from '../../types/database';
import { SELLER_NAV_ITEMS } from './sellerNav';

export function SellerDashboard() {
  const { user } = useAuth();
  const { error: toastError } = useToast();

  const [store, setStore] = useState<StoreRecord | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadData = async (ownerId: string) => {
    setLoading(true);
    setFetchError(null);
    try {
      const ownStore = await getStoreByOwner(ownerId);
      setStore(ownStore);
      if (ownStore) {
        const [prodList, orderList] = await Promise.all([
          listProductsByStore(ownStore.id),
          listOrdersByStore(ownStore.id),
        ]);
        setProducts(prodList);
        setOrders(orderList);
      } else {
        setProducts([]);
        setOrders([]);
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat ringkasan penjual', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData(user.id);
  }, [user]);

  const stats = useMemo(() => {
    const ordersToday = orders.filter(
      (o) => isSameLocalDay(o.created_at) && o.status !== 'batal'
    ).length;
    const revenue = orders
      .filter((o) => o.status !== 'batal')
      .reduce((sum, o) => sum + Number(o.total ?? 0), 0);
    return {
      totalProducts: products.length,
      ordersToday,
      revenue,
    };
  }, [products, orders]);

  return (
    <ConsoleLayout
      consoleTitle="Konsol Penjual"
      pageTitle="Ringkasan Toko"
      pageSubtitle={
        store
          ? `${store.nama_toko}${store.kecamatan ? ` · ${store.kecamatan}` : ''}`
          : 'Kelola toko, produk, dan pesanan UMKM Anda'
      }
      navItems={SELLER_NAV_ITEMS}
      headerActions={
        store && (
          <Link
            to="/seller/produk"
            className="whitespace-nowrap rounded-xl bg-[#0B8A4B] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46]"
          >
            Kelola Produk
          </Link>
        )
      }
    >
      {loading ? (
        <div className="space-y-6">
          <StatCardsSkeleton count={3} />
          <TableSkeleton rows={5} cols={5} />
        </div>
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat dashboard"
          description={fetchError}
          action={
            user ? (
              <button
                type="button"
                onClick={() => loadData(user.id)}
                className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
              >
                Coba Lagi
              </button>
            ) : undefined
          }
        />
      ) : !store ? (
        <EmptyState
          icon={<Store className="h-6 w-6 stroke-[1.5]" />}
          title="Anda belum memiliki toko"
          description="Buat profil toko UMKM Anda terlebih dahulu untuk mulai menambahkan produk dan menerima pesanan dari pembeli."
          action={
            <Link
              to="/seller/toko"
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
            >
              Buat Toko Sekarang
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)] transition-shadow duration-200 hover:shadow-[0_6px_24px_rgba(15,23,42,0.08)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
                <Package className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B]">Total Produk</p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {stats.totalProducts}
                </p>
                <p className="text-xs text-[#64748B]">
                  {products.filter((p) => p.aktif).length} aktif dijual
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)] transition-shadow duration-200 hover:shadow-[0_6px_24px_rgba(15,23,42,0.08)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-[#F59E0B]">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B]">Pesanan Hari Ini</p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {stats.ordersToday}
                </p>
                <p className="text-xs text-[#64748B]">
                  {orders.filter((o) => o.status === 'menunggu' || o.status === 'pending').length}{' '}
                  menunggu diproses
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)] transition-shadow duration-200 hover:shadow-[0_6px_24px_rgba(15,23,42,0.08)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-600">
                <Wallet className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#64748B]">Total Pendapatan</p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#0B8A4B] tabular-nums">
                  {formatRupiah(stats.revenue)}
                </p>
                <p className="text-xs text-[#64748B]">Pesanan tidak dibatalkan</p>
              </div>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-base font-bold text-[#1E293B]">Pesanan Terbaru</h2>
              <Link
                to="/seller/pesanan"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#0B8A4B] transition-colors hover:text-[#065F46]"
              >
                <span>Lihat semua</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {orders.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#64748B]">
                Belum ada pesanan masuk untuk toko Anda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Kode Pesanan</th>
                      <th className="px-5 py-3">Pembeli</th>
                      <th className="px-5 py-3">Waktu</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.slice(0, 6).map((order) => (
                      <tr key={order.id} className="transition-colors duration-150 hover:bg-[#F8FAFC]">
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs font-bold text-[#1E293B] tabular-nums">
                          {shortOrderId(order.id)}
                        </td>
                        <td className="px-5 py-3.5 text-[#1E293B]">
                          {order.nama_penerima || order.profiles?.nama || order.profiles?.nomor_wa || 'Pembeli'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#64748B] tabular-nums">
                          {formatDateTime(order.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-bold text-[#0B8A4B] tabular-nums">
                          {formatRupiah(order.total)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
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
