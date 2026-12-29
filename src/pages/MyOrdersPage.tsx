import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BuyerLayout } from '../components/BuyerLayout';
import { EmptyState } from '../components/EmptyState';
import { ProductImage } from '../components/ProductImage';
import { OrderStatusText } from '../components/StatusText';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  formatDateTime,
  formatRupiah,
  getErrorMessage,
  shortOrderId,
} from '../lib/format';
import { listOrdersByBuyer } from '../services/orders';
import type { Order } from '../types/database';

export function MyOrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const { error: toastError } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadOrders = async (buyerId: string) => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await listOrdersByBuyer(buyerId);
      setOrders(data);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat pesanan', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    loadOrders(user.id);
  }, [authLoading, user]);

  return (
    <BuyerLayout>
      <div className="mb-6 flex flex-col justify-between gap-2 pb-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
            Pesanan Saya
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Pantau status pemrosesan dan riwayat transaksi Anda di DepokLaris.
          </p>
        </div>
        {orders.length > 0 && (
          <p className="text-sm text-[#64748B] tabular-nums">
            Total <span className="font-bold text-[#1E293B]">{orders.length}</span> pesanan
          </p>
        )}
      </div>

      {authLoading || loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-36 animate-pulse rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]" />
          ))}
        </div>
      ) : !user ? (
        <EmptyState
          emoji="🔐"
          title="Masuk untuk melihat pesanan"
          description="Riwayat pesanan tersimpan di akun DepokLaris Anda."
          action={
            <Link
              to="/login"
              className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46]"
            >
              Masuk ke Akun
            </Link>
          }
        />
      ) : fetchError ? (
        <EmptyState
          emoji="⚠️"
          title="Gagal memuat riwayat pesanan"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={() => loadOrders(user.id)}
              className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46]"
            >
              Coba Lagi
            </button>
          }
        />
      ) : orders.length === 0 ? (
        <EmptyState
          emoji="📦"
          title="Belum ada pesanan"
          description="Anda belum pernah membuat pesanan. Jelajahi produk UMKM Depok dan mulai berbelanja."
          action={
            <Link
              to="/"
              className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46]"
            >
              Mulai Belanja
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article
              key={order.id}
              className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0B8A4B]/10 bg-[#ECFDF5] px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                  <span className="font-mono font-bold text-[#065F46]">
                    {shortOrderId(order.id)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTime(order.created_at)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#1E293B]">
                    {order.stores?.nama_toko || 'Toko UMKM Depok'}
                  </span>
                </div>
                <OrderStatusText status={order.status} />
              </div>

              {order.order_items && order.order_items.length > 0 && (
                <ul className="divide-y divide-slate-100 px-5">
                  {order.order_items.map((item) => (
                    <li key={item.id} className="flex items-center gap-4 py-3.5">
                      <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-[#ECFDF5]">
                        <ProductImage
                          src={item.products?.foto_url}
                          fallbackSrc={item.products?.image_url}
                          emoji={item.products?.emoji}
                          alt={item.nama_produk || item.products?.nama || 'Produk'}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#1E293B]">
                          {item.nama_produk || item.products?.nama || 'Produk'}
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                          {item.jumlah} × {formatRupiah(item.harga)}
                          {item.varian ? ` · ${item.varian}` : ''}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold text-[#1E293B] tabular-nums">
                        {formatRupiah(item.jumlah * item.harga)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-5 py-3.5 text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                  <span>
                    Penerima:{' '}
                    <strong className="font-semibold text-[#1E293B]">
                      {order.nama_penerima || '-'}
                    </strong>
                    {order.kecamatan ? ` (${order.kecamatan})` : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Bayar:{' '}
                    <strong className="font-semibold text-[#1E293B]">
                      {order.metode_bayar || '-'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Kirim:{' '}
                    <strong className="font-semibold text-[#1E293B]">
                      {order.metode_kirim || '-'}
                    </strong>
                    {typeof order.ongkir === 'number'
                      ? ` (${formatRupiah(order.ongkir)})`
                      : ''}
                  </span>
                </div>
                <span className="text-[#64748B]">
                  Total:{' '}
                  <strong className="text-base font-bold text-[#0B8A4B] tabular-nums">
                    {formatRupiah(order.total)}
                  </strong>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </BuyerLayout>
  );
}
