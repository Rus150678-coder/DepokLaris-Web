import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, MapPin, ShoppingBag, Store } from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { Modal } from '../../components/Modal';
import { OrderStatusText } from '../../components/StatusText';
import { useAuth } from '../../contexts/AuthContext';
import { useSellerAlerts } from '../../contexts/SellerAlertsContext';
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
import { listOrdersByStore, updateOrderStatus } from '../../services/orders';
import { getStoreByOwner } from '../../services/stores';
import type { Order, OrderStatus, Store as StoreRecord } from '../../types/database';
import { SELLER_NAV_ITEMS } from './sellerNav';

export function SellerOrdersPage() {
  const { user } = useAuth();
  const { clearUnreadOrders, lastIncomingOrderId } = useSellerAlerts();
  const { success, error: toastError } = useToast();

  const [store, setStore] = useState<StoreRecord | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadData = async (ownerId: string) => {
    setLoading(true);
    setFetchError(null);
    try {
      const ownStore = await getStoreByOwner(ownerId);
      setStore(ownStore);
      if (ownStore) {
        const list = await listOrdersByStore(ownStore.id);
        setOrders(list);
      } else {
        setOrders([]);
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat pesanan masuk', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    clearUnreadOrders();
  }, [clearUnreadOrders, lastIncomingOrderId]);

  useEffect(() => {
    if (user) loadData(user.id);
  }, [user]);

  // Silently refresh orders list when a new realtime order arrives while viewing this page
  useEffect(() => {
    if (!lastIncomingOrderId || !store?.id) return;
    listOrdersByStore(store.id)
      .then((list) => setOrders(list))
      .catch(() => {});
  }, [lastIncomingOrderId, store?.id]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    if (statusFilter === 'menunggu') {
      return orders.filter((o) => o.status === 'menunggu' || o.status === 'pending');
    }
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      const updated = await updateOrderStatus(orderId, nextStatus);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: updated.status } : o))
      );
      success(
        'Status pesanan diperbarui',
        `Pesanan ${shortOrderId(orderId)} kini berstatus ${ORDER_STATUS_LABEL[nextStatus]}.`
      );
    } catch (err) {
      toastError('Gagal memperbarui status', getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <ConsoleLayout
      consoleTitle="Konsol Penjual"
      pageTitle="Pesanan Masuk"
      pageSubtitle={
        store
          ? `Kelola pesanan pelanggan untuk ${store.nama_toko}`
          : 'Pantau dan perbarui status pesanan'
      }
      navItems={SELLER_NAV_ITEMS}
    >
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat pesanan"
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
          title="Belum ada toko terdaftar"
          description="Buat profil toko Anda terlebih dahulu untuk menerima pesanan."
          action={
            <Link
              to="/seller/toko"
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
            >
              Buat Toko
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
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
            {ORDER_STATUS_OPTIONS.map((status) => {
              const count =
                status === 'menunggu'
                  ? orders.filter((o) => o.status === 'menunggu' || o.status === 'pending').length
                  : orders.filter((o) => o.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ORDER_STATUS_LABEL[status]} ({count})
                </button>
              );
            })}
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="h-6 w-6 stroke-[1.5]" />}
              title="Tidak ada pesanan"
              description={
                statusFilter === 'all'
                  ? 'Belum ada pesanan masuk untuk toko Anda.'
                  : `Tidak ada pesanan dengan status ${ORDER_STATUS_LABEL[statusFilter]}.`
              }
            />
          ) : (
            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Pesanan</th>
                      <th className="px-5 py-3">Pembeli</th>
                      <th className="px-5 py-3">Rincian Item</th>
                      <th className="px-5 py-3">Bayar / Kirim</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Ubah Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((order) => {
                      const mapsUrl = buildGoogleMapsUrl(order.latitude, order.longitude);
                      return (
                        <tr key={order.id} className="align-top transition-colors duration-150 hover:bg-[#F8FAFC]">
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
                              {order.nama_penerima || order.profiles?.nama || 'Pembeli'}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                              {order.nomor_wa || order.profiles?.nomor_wa || '-'}
                            </p>
                            {order.kecamatan && (
                              <p className="text-xs text-slate-500">{order.kecamatan}</p>
                            )}
                            {mapsUrl && (
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] px-2 py-1 text-[11px] font-bold text-[#065F46] transition-colors hover:bg-[#0B8A4B] hover:text-white"
                              >
                                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>Buka di Google Maps</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            {order.order_items && order.order_items.length > 0 ? (
                              <ul className="space-y-0.5 text-xs text-slate-700">
                                {order.order_items.map((item) => (
                                  <li key={item.id} className="whitespace-nowrap">
                                    {item.jumlah}× {item.nama_produk || item.products?.nama || 'Produk'}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-xs text-slate-400">-</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-700">
                            <p>{order.metode_bayar || '-'}</p>
                            {order.metode_kirim && (
                              <p className="mt-0.5 text-slate-500">{order.metode_kirim}</p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(order.total)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5">
                            <OrderStatusText status={order.status} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <select
                                aria-label={`Ubah status pesanan ${shortOrderId(order.id)}`}
                                value={order.status === 'pending' ? 'menunggu' : order.status}
                                disabled={updatingId === order.id}
                                onChange={(e) =>
                                  handleStatusChange(order.id, e.target.value as OrderStatus)
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20 disabled:opacity-50"
                              >
                                {ORDER_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {ORDER_STATUS_LABEL[st]}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setSelectedOrder(order)}
                                className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                              >
                                Detail
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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
        title={`Detail Pesanan ${selectedOrder ? shortOrderId(selectedOrder.id) : ''}`}
        subtitle={selectedOrder ? formatDateTime(selectedOrder.created_at) : undefined}
      >
        {selectedOrder && (() => {
          const mapsUrl = buildGoogleMapsUrl(selectedOrder.latitude, selectedOrder.longitude);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4 text-sm">
                <div>
                  <p className="text-xs text-[#64748B]">Pembeli</p>
                  <p className="mt-0.5 font-semibold text-[#1E293B]">
                    {selectedOrder.nama_penerima || selectedOrder.profiles?.nama || 'Pembeli'}
                  </p>
                  <p className="font-mono text-xs text-[#64748B] tabular-nums">
                    {selectedOrder.nomor_wa || selectedOrder.profiles?.nomor_wa || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Bayar / Kirim</p>
                  <p className="mt-0.5 font-semibold text-[#1E293B]">
                    {[selectedOrder.metode_bayar, selectedOrder.metode_kirim]
                      .filter(Boolean)
                      .join(' · ') || '-'}
                  </p>
                  <div className="mt-1">
                    <OrderStatusText status={selectedOrder.status} />
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <p className="text-xs text-[#64748B]">Alamat Pengiriman</p>
                <p className="text-[#1E293B]">
                  {selectedOrder.alamat || '-'}
                  {selectedOrder.kecamatan ? `, ${selectedOrder.kecamatan}` : ''}
                </p>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B8A4B] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#065F46]"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka di Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              {selectedOrder.catatan && (
                <div className="text-sm">
                  <p className="text-xs text-[#64748B]">Catatan</p>
                  <p className="mt-0.5 text-[#1E293B]">{selectedOrder.catatan}</p>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-medium text-[#64748B]">Item Pesanan</p>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {(selectedOrder.order_items ?? []).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                      <span className="text-[#1E293B]">
                        {item.jumlah}× {item.nama_produk || item.products?.nama || 'Produk'}
                      </span>
                      <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                        {formatRupiah(item.jumlah * item.harga)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1 border-t border-slate-100 pt-3 text-sm">
                {selectedOrder.ongkir !== null && (
                  <div className="flex justify-between text-[#64748B]">
                    <span>Ongkir</span>
                    <span className="font-mono tabular-nums">{formatRupiah(selectedOrder.ongkir)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="font-semibold text-[#1E293B]">Total</span>
                  <span className="font-mono text-lg font-bold text-[#0B8A4B] tabular-nums">
                    {formatRupiah(selectedOrder.total)}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </ConsoleLayout>
  );
}
