import { buildGoogleMapsUrl } from './geo';

export const INDONESIAN_WA_REGEX = /^(\+62|62|0)8[1-9][0-9]{7,11}$/;

/**
 * Validates an Indonesian mobile WhatsApp number after stripping spaces and dashes.
 */
export function isValidIndonesianMobile(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const cleaned = raw.replace(/[\s-]/g, '');
  return INDONESIAN_WA_REGEX.test(cleaned);
}

/**
 * Validates and normalizes an Indonesian mobile number to start with "62"
 * (e.g. "0812-3456-7890" -> "6281234567890", "+62 812 3456 7890" -> "6281234567890").
 * Returns null when empty or invalid.
 */
export function normalizeIndonesianMobileTo62(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s-]/g, '');
  if (!INDONESIAN_WA_REGEX.test(cleaned)) return null;
  if (cleaned.startsWith('+62')) return cleaned.slice(1);
  if (cleaned.startsWith('0')) return '62' + cleaned.slice(1);
  return cleaned;
}

/**
 * Normalizes an Indonesian WhatsApp phone number:
 * - Strips all non-digit characters
 * - Replaces a leading "0" with "62"
 */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  }
  if (digits.length < 8) return null;
  return digits;
}

export interface CompletedOrderSummaryItem {
  nama_produk: string;
  jumlah: number;
  harga: number;
  varian?: string | null;
}

export interface CompletedOrderSummary {
  orderId: string;
  shortId: string;
  storeId: string;
  storeName: string;
  sellerWa: string | null;
  buyerName: string;
  alamat: string;
  patokan?: string | null;
  kecamatan: string;
  latitude?: number | null;
  longitude?: number | null;
  ongkir: number;
  subtotal: number;
  total: number;
  metodeBayar: string;
  metodeKirim: string;
  items: CompletedOrderSummaryItem[];
}

function formatPlainRupiah(amount: number): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '0';
  return Math.round(num).toLocaleString('id-ID');
}

export function buildOrderWhatsAppMessage(order: CompletedOrderSummary): string {
  const itemLines = order.items.map((it) => {
    const lineSubtotal = Math.round(Number(it.harga)) * Math.round(Number(it.jumlah));
    return `- ${it.nama_produk} x${it.jumlah} = Rp${formatPlainRupiah(lineSubtotal)}`;
  });

  const displayShortId = order.shortId.startsWith('#') ? order.shortId : `#${order.shortId}`;
  const mapsUrl = buildGoogleMapsUrl(order.latitude, order.longitude);
  const fullAlamat = order.patokan?.trim()
    ? `${order.alamat} (${order.patokan.trim()}), ${order.kecamatan}`
    : `${order.alamat}, ${order.kecamatan}`;

  const lines = [
    `Halo ${order.storeName}, saya ${order.buyerName} baru order di DepokLaris:`,
    ...itemLines,
    `Ongkir: Rp${formatPlainRupiah(order.ongkir)}`,
    `Total: Rp${formatPlainRupiah(order.total)}`,
    `Pembayaran: ${order.metodeBayar}`,
    `Alamat: ${fullAlamat}`,
    `No. Order: ${displayShortId}`,
  ];

  if (mapsUrl) {
    lines.push(`Lokasi: ${mapsUrl}`);
  }

  lines.push('Mohon segera diproses ya.');
  return lines.join('\n');
}

export function buildOrderWhatsAppUrl(order: CompletedOrderSummary): string | null {
  const normalizedPhone = normalizeWhatsAppNumber(order.sellerWa);
  if (!normalizedPhone) return null;
  const message = buildOrderWhatsAppMessage(order);
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
