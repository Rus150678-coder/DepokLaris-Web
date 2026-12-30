import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Percent,
  Printer,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { StatCardsSkeleton, TableSkeleton } from '../../components/LoadingSkeleton';
import { OrderStatusText } from '../../components/StatusText';
import { useToast } from '../../contexts/ToastContext';
import {
  ORDER_STATUS_LABEL,
  formatDateTime,
  formatRupiah,
  getErrorMessage,
  shortOrderId,
} from '../../lib/format';
import { downloadCommissionPdf } from '../../lib/commissionPdf';
import { listCompletedOrdersWithCommission } from '../../services/orders';
import type { Order } from '../../types/database';
import { ADMIN_NAV_ITEMS } from './adminNav';

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function toYearMonth(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const monthIdx = Number(m) - 1;
  if (!y || Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return ym;
  return `${BULAN_ID[monthIdx]} ${y}`;
}

function isCommissionSettled(status: string | null | undefined): boolean {
  if (!status) return false;
  const norm = status.trim().toLowerCase();
  return norm === 'lunas' || norm === 'paid' || norm === 'ditagih' || norm === 'billed';
}

function formatCommissionRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return '0%';
  return `${Number.isInteger(rate) ? rate : rate.toFixed(2).replace(/\.?0+$/, '')}%`;
}

function getEffectiveCommissionRate(order: Order): number {
  const raw = order.commission_rate;
  if (raw !== null && raw !== undefined && Number.isFinite(Number(raw)) && Number(raw) > 0) {
    return Number(raw);
  }
  return 0;
}

function getEffectiveCommissionAmount(order: Order): number {
  const stored = Number(order.commission_amount ?? 0);
  if (Number.isFinite(stored) && stored > 0) return Math.round(stored);
  const subtotal = Number(order.subtotal ?? 0);
  const rate = getEffectiveCommissionRate(order);
  if (subtotal > 0 && rate > 0) {
    return Math.round((subtotal * rate) / 100);
  }
  return 0;
}

function csvEscape(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

interface StoreRecapRow {
  storeId: string;
  storeName: string;
  completedCount: number;
  productSales: number;
  totalCommission: number;
  unbilledCommission: number;
}

export function AdminCommissionsPage() {
  const { success, error: toastError } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [columnsMissing, setColumnsMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('');

  const currentYearMonth = useMemo(() => getCurrentYearMonth(), []);

  const loadCommissions = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const result = await listCompletedOrdersWithCommission();
      setOrders(result.orders);
      setColumnsMissing(result.columnsMissing);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat data komisi', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommissions();
  }, []);

  const filteredOrders = useMemo(() => {
    if (!selectedMonth) return orders;
    return orders.filter((o) => toYearMonth(o.created_at) === selectedMonth);
  }, [orders, selectedMonth]);

  const summary = useMemo(() => {
    const totalAll = orders.reduce(
      (sum, o) => sum + getEffectiveCommissionAmount(o),
      0
    );
    const totalThisMonth = orders
      .filter((o) => toYearMonth(o.created_at) === currentYearMonth)
      .reduce((sum, o) => sum + getEffectiveCommissionAmount(o), 0);

    const commissionableFiltered = filteredOrders.filter(
      (o) => getEffectiveCommissionAmount(o) > 0
    );
    const filteredCommissionSum = commissionableFiltered.reduce(
      (sum, o) => sum + getEffectiveCommissionAmount(o),
      0
    );
    const txCount = commissionableFiltered.length;
    const avgCommission = txCount > 0 ? Math.round(filteredCommissionSum / txCount) : 0;

    return {
      totalAll,
      totalThisMonth,
      txCount,
      avgCommission,
    };
  }, [orders, filteredOrders, currentYearMonth]);

  const storeRecap = useMemo<StoreRecapRow[]>(() => {
    const map = new Map<string, StoreRecapRow>();
    for (const order of filteredOrders) {
      const storeId = order.store_id;
      const storeName = order.stores?.nama_toko || 'Toko Tidak Dikenal';
      const subtotal = Number(order.subtotal ?? 0);
      const commission = getEffectiveCommissionAmount(order);
      const unbilled = isCommissionSettled(order.commission_status) ? 0 : commission;

      const existing = map.get(storeId);
      if (existing) {
        existing.completedCount += 1;
        existing.productSales += subtotal;
        existing.totalCommission += commission;
        existing.unbilledCommission += unbilled;
      } else {
        map.set(storeId, {
          storeId,
          storeName,
          completedCount: 1,
          productSales: subtotal,
          totalCommission: commission,
          unbilledCommission: unbilled,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalCommission - a.totalCommission);
  }, [filteredOrders]);

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) {
      toastError('Tidak ada data', 'Tidak ada pesanan selesai untuk diekspor pada periode ini.');
      return;
    }

    const headers = [
      'Kode Pesanan',
      'Tanggal',
      'Toko',
      'Subtotal Produk',
      'Rate Komisi (%)',
      'Nominal Komisi',
      'Status',
    ];

    const rows = filteredOrders.map((o) => [
      shortOrderId(o.id),
      formatDateTime(o.created_at),
      o.stores?.nama_toko || '-',
      Math.round(Number(o.subtotal ?? 0)),
      getEffectiveCommissionRate(o),
      getEffectiveCommissionAmount(o),
      o.status,
    ]);

    const csvLines = [
      headers.map(csvEscape).join(','),
      ...rows.map((r) => r.map(csvEscape).join(',')),
    ];
    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const suffix = selectedMonth || 'semua-bulan';
    link.href = url;
    link.setAttribute('download', `rekap-komisi-depoklaris-${suffix}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    success('CSV berhasil diunduh', `${filteredOrders.length} baris detail komisi diekspor.`);
  };

  const handleExportPdf = (targetStore?: StoreRecapRow) => {
    const ordersForPdf = targetStore
      ? filteredOrders.filter((o) => o.store_id === targetStore.storeId)
      : filteredOrders;

    if (ordersForPdf.length === 0) {
      toastError('Tidak ada data', 'Tidak ada pesanan selesai untuk dicetak pada periode ini.');
      return;
    }

    const periodLabel = selectedMonth ? formatMonthLabel(selectedMonth) : 'Semua Bulan';
    const fileSlug = selectedMonth || 'semua-bulan';
    const recapForPdf = targetStore ? [targetStore] : storeRecap;

    const filename = downloadCommissionPdf({
      periodLabel,
      fileSlug,
      storeName: targetStore?.storeName ?? null,
      storeRecap: recapForPdf,
      orders: ordersForPdf.map((o) => ({
        id: o.id,
        createdAt: o.created_at,
        storeName: o.stores?.nama_toko || '-',
        subtotal: Math.round(Number(o.subtotal ?? 0)),
        rate: getEffectiveCommissionRate(o),
        commissionAmount: getEffectiveCommissionAmount(o),
        statusLabel: ORDER_STATUS_LABEL[o.status] || o.status,
      })),
    });

    success(
      'PDF siap dibagikan',
      targetStore
        ? `Laporan komisi untuk ${targetStore.storeName} diunduh (${filename}).`
        : `Laporan komisi platform diunduh (${filename}).`
    );
  };

  return (
    <ConsoleLayout
      consoleTitle="Konsol Admin"
      pageTitle="Komisi Platform"
      pageSubtitle="Pantau rekap komisi dari seluruh pesanan berstatus selesai"
      navItems={ADMIN_NAV_ITEMS}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Calendar
              className="pointer-events-none absolute left-3 h-4 w-4 text-[#0B8A4B]"
              aria-hidden="true"
            />
            <input
              type="month"
              aria-label="Filter bulan"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
            />
          </div>
          {selectedMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth('')}
              className="h-10 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#64748B] transition-colors hover:bg-slate-50 hover:text-[#1E293B]"
            >
              Semua Bulan
            </button>
          )}
          <button
            type="button"
            onClick={() => handleExportPdf()}
            disabled={loading || filteredOrders.length === 0}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#0B8A4B] bg-white px-4 text-sm font-semibold text-[#065F46] transition-colors duration-200 hover:bg-[#ECFDF5] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || filteredOrders.length === 0}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0B8A4B] px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-6">
          <StatCardsSkeleton count={4} />
          <TableSkeleton rows={4} cols={5} />
          <TableSkeleton rows={6} cols={7} />
        </div>
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat data komisi"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={loadCommissions}
              className="rounded-xl bg-[#0B8A4B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46]"
            >
              Coba Lagi
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {columnsMissing && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold">
                  Kolom komisi belum ditemukan di tabel <code className="font-mono">orders</code>
                </p>
                <p className="text-xs leading-relaxed text-amber-800">
                  Tambahkan kolom <code className="font-mono">commission_rate</code>,{' '}
                  <code className="font-mono">commission_amount</code>, dan{' '}
                  <code className="font-mono">commission_status</code> di Supabase SQL Editor agar
                  nominal komisi tampil otomatis.
                </p>
              </div>
            </div>
          )}

          {/* Summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-3.5 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
                <Wallet className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">
                  Total Komisi Terkumpul
                </p>
                <p className="mt-0.5 truncate text-xl font-extrabold text-[#0B8A4B] tabular-nums">
                  {formatRupiah(summary.totalAll)}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  Semua pesanan selesai
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-[#F59E0B]">
                <TrendingUp className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">
                  Komisi Bulan Ini
                </p>
                <p className="mt-0.5 truncate text-xl font-extrabold text-[#1E293B] tabular-nums">
                  {formatRupiah(summary.totalThisMonth)}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {formatMonthLabel(currentYearMonth)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <Receipt className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">
                  Jumlah Transaksi Kena Komisi
                </p>
                <p className="mt-0.5 text-2xl font-extrabold text-[#1E293B] tabular-nums">
                  {summary.txCount}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {selectedMonth ? formatMonthLabel(selectedMonth) : 'Seluruh periode'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-600">
                <Percent className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#64748B]">
                  Rata-rata Komisi per Transaksi
                </p>
                <p className="mt-0.5 truncate text-xl font-extrabold text-[#1E293B] tabular-nums">
                  {formatRupiah(summary.avgCommission)}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {selectedMonth ? formatMonthLabel(selectedMonth) : 'Seluruh periode'}
                </p>
              </div>
            </div>
          </div>

          {/* Store recap table */}
          <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-[#1E293B]">Rekap Komisi per Toko</h2>
                <p className="text-xs text-[#64748B]">
                  {selectedMonth
                    ? `Periode ${formatMonthLabel(selectedMonth)}`
                    : 'Menampilkan seluruh pesanan selesai'}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                {storeRecap.length} toko
              </span>
            </div>

            {storeRecap.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#64748B]">
                Belum ada pesanan selesai pada periode ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Nama Toko</th>
                      <th className="px-5 py-3 text-right">Jumlah Pesanan Selesai</th>
                      <th className="px-5 py-3 text-right">Total Penjualan Produk</th>
                      <th className="px-5 py-3 text-right">Total Komisi</th>
                      <th className="px-5 py-3 text-right">Komisi Belum Ditagih</th>
                      <th className="px-5 py-3 text-right">Bagikan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {storeRecap.map((row) => (
                      <tr
                        key={row.storeId}
                        className="transition-colors duration-150 hover:bg-[#F8FAFC]"
                      >
                        <td className="px-5 py-3.5 font-semibold text-[#1E293B]">
                          {row.storeName}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-[#1E293B] tabular-nums">
                          {row.completedCount}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-[#1E293B] tabular-nums">
                          {formatRupiah(row.productSales)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono font-bold text-[#0B8A4B] tabular-nums">
                          {formatRupiah(row.totalCommission)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono font-semibold text-[#F59E0B] tabular-nums">
                          {formatRupiah(row.unbilledCommission)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleExportPdf(row)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#0B8A4B]/30 bg-[#ECFDF5] px-3 text-xs font-bold text-[#065F46] transition-colors hover:bg-[#0B8A4B] hover:text-white"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>PDF Toko</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Order detail table */}
          <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-[#1E293B]">Detail Pesanan</h2>
                <p className="text-xs text-[#64748B]">
                  Hanya pesanan berstatus selesai yang dihitung komisinya
                </p>
              </div>
              <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                {filteredOrders.length} pesanan
              </span>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#64748B]">
                Tidak ada detail pesanan selesai pada periode yang dipilih.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Kode Pesanan</th>
                      <th className="px-5 py-3">Tanggal</th>
                      <th className="px-5 py-3">Toko</th>
                      <th className="px-5 py-3 text-right">Subtotal Produk</th>
                      <th className="px-5 py-3 text-right">Rate Komisi (%)</th>
                      <th className="px-5 py-3 text-right">Nominal Komisi</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((order) => (
                      <tr
                        key={order.id}
                        className="transition-colors duration-150 hover:bg-[#F8FAFC]"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-bold text-[#1E293B]">
                          {shortOrderId(order.id)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#64748B] tabular-nums">
                          {formatDateTime(order.created_at)}
                        </td>
                        <td className="px-5 py-3.5 text-[#1E293B]">
                          {order.stores?.nama_toko || '-'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-[#1E293B] tabular-nums">
                          {formatRupiah(order.subtotal)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-[#64748B] tabular-nums">
                          {formatCommissionRate(getEffectiveCommissionRate(order))}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono font-bold text-[#0B8A4B] tabular-nums">
                          {formatRupiah(getEffectiveCommissionAmount(order))}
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
