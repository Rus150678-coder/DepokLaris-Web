import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, MapPin, Search, ShoppingBag } from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { Modal } from '../../components/Modal';
import { ProductImage } from '../../components/ProductImage';
import { OrderStatusText } from '../../components/StatusText';
import { useToast } from '../../contexts/ToastContext';
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_OPTIONS,
  formatDateTime,
  formatRupiah,
  getErrorMessage,
  shortOrderId,
} from '../../lib/format';
import { buildGoogleMapsUrl } from '../../lib/geo';
import { listAllOrders } from '../../services/orders';
import type { Order, OrderStatus } from '../../types/database';
import { ADMIN_NAV_ITEMS } from './adminNav';

export function AdminOrdersPage() {
  const { error: toastError } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await listAllOrders();
      setOrders(data);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat data pesanan', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === 'menunggu') {
        if (o.status !== 'menunggu' && o.status !== 'pending') return false;
      } else if (statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return `${o.id} ${o.nama_penerima ?? ''} ${o.nomor_wa ?? ''} ${o.kecamatan ?? ''} ${o.profiles?.nama ?? ''} ${o.profiles?.nomor_wa ?? ''} ${o.stores?.nama_toko ?? ''} ${o.metode_bayar ?? ''} ${o.metode_kirim ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, search, statusFilter]);

  return (
    <ConsoleLayout
      consoleTitle="Konsol Admin"
      pageTitle="Manajemen Pesanan"
      pageSubtitle="Pantau seluruh transaksi pembeli dan penjual di DepokLaris"
      navItems={ADMIN_NAV_ITEMS}
    >
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat daftar pesanan"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={loadOrders}
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
            >
              Coba Lagi
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID, pembeli, toko, pembayaran..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>

            <div className="flex w-fit max-w-full flex-wrap items-center gap-1 overflow-x-auto rounded-lg bg-[#EEF2EF] p-1">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({orders.length})
              </button>
              {ORDER_STATUS_OPTIONS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ORDER_STATUS_LABEL[st]}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="h-6 w-6 stroke-[1.5]" />}
              title="Pesanan tidak ditemukan"
              description="Coba ubah kata kunci pencarian atau filter status pesanan."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">ID Pesanan</th>
                      <th className="px-5 py-3">Pembeli</th>
                      <th className="px-5 py-3">Toko</th>
                      <th className="px-5 py-3">Bayar / Kirim</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((order) => (
                      <tr key={order.id} className="transition-colors duration-150 hover:bg-[#F8FAFC]">
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <p className="font-mono text-xs font-semibold text-slate-900">
                            {shortOrderId(order.id)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                            {formatDateTime(order.created_at)}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-900">
                            {order.nama_penerima || order.profiles?.nama || '-'}
                          </p>
                          <p className="font-mono text-xs text-slate-500 tabular-nums">
                            {order.nomor_wa || order.profiles?.nomor_wa || '-'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">
                          {order.stores?.nama_toko || '-'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-700">
                          <p>{order.metode_bayar || '-'}</p>
                          {order.metode_kirim && (
                            <p className="text-slate-500">{order.metode_kirim}</p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatRupiah(order.total)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <OrderStatusText status={order.status} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="h-8 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                          >
                            Rincian
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Rincian Pesanan ${selectedOrder ? shortOrderId(selectedOrder.id) : ''}`}
        subtitle={selectedOrder ? formatDateTime(selectedOrder.created_at) : undefined}
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Penerima</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedOrder.nama_penerima || selectedOrder.profiles?.nama || '-'}
                </p>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {selectedOrder.nomor_wa || selectedOrder.profiles?.nomor_wa || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Toko</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedOrder.stores?.nama_toko || '-'}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedOrder.stores?.kecamatan || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Bayar / Kirim</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {[selectedOrder.metode_bayar, selectedOrder.metode_kirim]
                    .filter(Boolean)
                    .join(' · ') || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-1">
                  <OrderStatusText status={selectedOrder.status} />
                </div>
              </div>
            </div>

            {(selectedOrder.alamat || buildGoogleMapsUrl(selectedOrder.latitude, selectedOrder.longitude)) && (
              <div className="space-y-2 text-sm">
                <p className="text-xs text-slate-500">Alamat Pengiriman</p>
                {selectedOrder.alamat && (
                  <p className="text-slate-800">
                    {selectedOrder.alamat}
                    {selectedOrder.kecamatan ? `, ${selectedOrder.kecamatan}` : ''}
                  </p>
                )}
                {(() => {
                  const mapsUrl = buildGoogleMapsUrl(
                    selectedOrder.latitude,
                    selectedOrder.longitude
                  );
                  if (!mapsUrl) return null;
                  return (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#ECFDF5] px-3 py-1.5 text-xs font-bold text-[#065F46] transition-colors hover:bg-[#0B8A4B] hover:text-white"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Buka di Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  );
                })()}
              </div>
            )}

            {selectedOrder.catatan && (
              <div className="text-sm">
                <p className="text-xs text-slate-500">Catatan</p>
                <p className="mt-0.5 text-slate-800">{selectedOrder.catatan}</p>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-medium text-slate-500">Daftar Item</p>
              {selectedOrder.order_items && selectedOrder.order_items.length > 0 ? (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {selectedOrder.order_items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 p-3">
                      <div className="h-10 w-12 shrink-0 overflow-hidden rounded bg-[#F1F5F2]">
                        <ProductImage
                          src={item.products?.foto_url}
                          fallbackSrc={item.products?.image_url}
                          emoji={item.products?.emoji}
                          alt={item.nama_produk || item.products?.nama || 'Produk'}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {item.nama_produk || item.products?.nama || 'Produk'}
                        </p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {item.jumlah} × {formatRupiah(item.harga)}
                        </p>
                      </div>
                      <p className="font-mono text-sm font-medium text-slate-900 tabular-nums">
                        {formatRupiah(item.jumlah * item.harga)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Tidak ada rincian item.</p>
              )}
            </div>

            <div className="space-y-1 border-t border-slate-100 pt-4 text-sm">
              {selectedOrder.subtotal !== null && (
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(selectedOrder.subtotal)}
                  </span>
                </div>
              )}
              {selectedOrder.ongkir !== null && (
                <div className="flex justify-between text-slate-600">
                  <span>Ongkir</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(selectedOrder.ongkir)}
                  </span>
                </div>
              )}
              {selectedOrder.diskon ? (
                <div className="flex justify-between text-slate-600">
                  <span>Diskon</span>
                  <span className="font-mono tabular-nums">
                    -{formatRupiah(selectedOrder.diskon)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between pt-2">
                <span className="font-medium text-slate-900">Total Pesanan</span>
                <span className="font-mono text-lg font-semibold text-green-800 tabular-nums">
                  {formatRupiah(selectedOrder.total)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </ConsoleLayout>
  );
}
