import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, ClipboardList, ShoppingBag } from 'lucide-react';
import { BuyerLayout } from '../components/BuyerLayout';
import { EmptyState } from '../components/EmptyState';
import { formatRupiah } from '../lib/format';
import {
  buildOrderWhatsAppUrl,
  type CompletedOrderSummary,
} from '../lib/whatsapp';

const STORAGE_KEY = 'depoklaris_last_checkout_orders_v1';

interface CheckoutSuccessLocationState {
  orders?: CompletedOrderSummary[];
}

export function saveLastCheckoutOrders(orders: CompletedOrderSummary[]): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage errors
  }
}

function readStoredCheckoutOrders(): CompletedOrderSummary[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CompletedOrderSummary[]) : [];
  } catch {
    return [];
  }
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .09 5.37.09 11.97c0 2.11.55 4.17 1.6 5.99L0 24l6.21-1.63a11.94 11.94 0 0 0 5.85 1.5h.01c6.6 0 11.97-5.37 11.97-11.97 0-3.2-1.25-6.21-3.52-8.42zM12.07 21.84h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.69.97.98-3.6-.23-.37a9.84 9.84 0 0 1-1.51-5.28c0-5.44 4.43-9.87 9.87-9.87 2.64 0 5.12 1.03 6.98 2.89a9.81 9.81 0 0 1 2.89 6.98c0 5.44-4.43 9.87-9.89 9.87zm5.41-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51-.17-.01-.37-.01-.57-.01-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z" />
    </svg>
  );
}

export function CheckoutSuccessPage() {
  const location = useLocation();

  const orders = useMemo(() => {
    const fromState = (location.state as CheckoutSuccessLocationState | null)?.orders;
    if (Array.isArray(fromState) && fromState.length > 0) return fromState;
    return readStoredCheckoutOrders();
  }, [location.state]);

  return (
    <BuyerLayout>
      <div className="mx-auto max-w-2xl py-4">
        {orders.length === 0 ? (
          <EmptyState
            emoji="✅"
            title="Tidak ada ringkasan pesanan terbaru"
            description="Pesanan yang sudah Anda buat dapat dilihat kembali di halaman Pesanan Saya."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/pesanan"
                  className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#065F46]"
                >
                  Lihat Pesanan Saya
                </Link>
                <Link
                  to="/"
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#1E293B] transition-colors hover:bg-slate-50"
                >
                  Kembali Belanja
                </Link>
              </div>
            }
          />
        ) : (
          <div className="space-y-6">
            {/* Success Header */}
            <div className="rounded-2xl bg-white p-6 text-center shadow-[0_2px_16px_rgba(15,23,42,0.06)] sm:p-8">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
                <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#1E293B]">
                Pesanan Berhasil Dibuat!
              </h1>
              <p className="mt-2 text-sm text-[#64748B]">
                {orders.length > 1
                  ? `${orders.length} pesanan telah tersimpan. Kirim konfirmasi ke WhatsApp masing-masing penjual agar segera diproses.`
                  : 'Pesanan Anda telah tersimpan dengan status menunggu. Kirim konfirmasi ke WhatsApp penjual agar segera diproses.'}
              </p>
            </div>

            {/* Per-seller Cards */}
            <div className="space-y-4">
              {orders.map((order) => {
                const waUrl = buildOrderWhatsAppUrl(order);

                return (
                  <section
                    key={order.orderId}
                    className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B8A4B]/10 bg-[#ECFDF5] px-5 py-3.5">
                      <div>
                        <p className="text-sm font-bold text-[#1E293B]">{order.storeName}</p>
                        <p className="text-xs text-[#64748B]">
                          No. Order:{' '}
                          <span className="font-mono font-bold text-[#065F46]">
                            {order.shortId}
                          </span>
                        </p>
                      </div>
                      <span className="text-base font-extrabold text-[#0B8A4B] tabular-nums">
                        {formatRupiah(order.total)}
                      </span>
                    </div>

                    <div className="space-y-4 p-5">
                      <ul className="divide-y divide-slate-100 text-sm">
                        {order.items.map((item, idx) => (
                          <li
                            key={`${order.orderId}-${idx}`}
                            className="flex items-center justify-between gap-3 py-2"
                          >
                            <span className="min-w-0 flex-1 text-[#1E293B]">
                              <span className="font-medium">{item.nama_produk}</span>
                              <span className="ml-1.5 text-xs text-[#64748B]">
                                x{item.jumlah}
                              </span>
                            </span>
                            <span className="shrink-0 font-semibold text-[#1E293B] tabular-nums">
                              {formatRupiah(Math.round(item.harga) * Math.round(item.jumlah))}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="space-y-1 border-t border-slate-100 pt-3 text-xs text-[#64748B]">
                        <p>
                          <span className="font-semibold text-[#1E293B]">Alamat:</span>{' '}
                          {order.alamat}, {order.kecamatan}
                        </p>
                        <p>
                          <span className="font-semibold text-[#1E293B]">Bayar / Kirim:</span>{' '}
                          {order.metodeBayar} · {order.metodeKirim} (ongkir{' '}
                          {formatRupiah(order.ongkir)})
                        </p>
                      </div>

                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-[#25D366] px-5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#1EBE5D]"
                        >
                          <WhatsAppIcon className="h-5 w-5 shrink-0" />
                          <span>
                            {orders.length > 1
                              ? `Kirim Order ke WhatsApp ${order.storeName}`
                              : 'Kirim Order ke WhatsApp Penjual'}
                          </span>
                        </a>
                      ) : (
                        <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                          Nomor WhatsApp penjual belum tersedia untuk toko ini. Anda tetap dapat
                          memantau status pesanan melalui halaman Pesanan Saya.
                        </p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Secondary Actions */}
            <div className="flex flex-col items-center justify-center gap-3 pt-1 sm:flex-row">
              <Link
                to="/pesanan"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#0B8A4B]/30 bg-white px-5 text-sm font-semibold text-[#0B8A4B] transition-colors hover:bg-[#ECFDF5]"
              >
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                <span>Lihat Pesanan Saya</span>
              </Link>
              <Link
                to="/"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B]"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Lanjut Belanja</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </BuyerLayout>
  );
}
