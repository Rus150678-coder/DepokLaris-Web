import type { OrderStatus, Product, StoreVerificationStatus, UserRole } from '../types/database';

export const STORE_VERIFICATION_LABEL: Record<StoreVerificationStatus, string> = {
  pending: 'Menunggu Verifikasi',
  approved: 'Disetujui',
};

export const DEPOK_KECAMATAN = [
  'Beji',
  'Bojongsari',
  'Cilodong',
  'Cimanggis',
  'Cinere',
  'Cipayung',
  'Limo',
  'Pancoran Mas',
  'Sawangan',
  'Sukmajaya',
  'Tapos',
] as const;

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'menunggu',
  'diproses',
  'dikirim',
  'selesai',
  'batal',
];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  menunggu: 'Menunggu',
  pending: 'Menunggu',
  diproses: 'Diproses',
  dikirim: 'Dikirim',
  selesai: 'Selesai',
  batal: 'Dibatalkan',
};

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin',
  penjual: 'Penjual',
  pembeli: 'Pembeli',
};

export function formatRupiah(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'Rp0';
  return 'Rp' + Math.round(num).toLocaleString('id-ID');
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function isSameLocalDay(iso: string | null | undefined, ref = new Date()): boolean {
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return (
    date.getFullYear() === ref.getFullYear() &&
    date.getMonth() === ref.getMonth() &&
    date.getDate() === ref.getDate()
  );
}

/**
 * Validates image/link URLs to prevent unsafe schemes such as javascript: or data:.
 */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Validates internal returnTo paths to prevent open redirects.
 * Only permits same-origin relative paths starting with a single '/'.
 */
export function safeReturnTo(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  if (trimmed === '/login' || trimmed.startsWith('/login?') || trimmed === '/daftar' || trimmed.startsWith('/daftar?')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

/**
 * Returns the primary product image URL: foto_url first, fallback image_url.
 */
export function getProductImageUrl(
  product: Pick<Product, 'foto_url' | 'image_url'> | null | undefined
): string | null {
  if (!product) return null;
  return safeUrl(product.foto_url) || safeUrl(product.image_url) || null;
}

export function generateKodeOrder(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `DPL-${y}${m}${d}-${rand}`;
}

export function isStoreActiveStatus(status: string | null | undefined): boolean {
  if (status === null || status === undefined || status.trim() === '') return true;
  const normalized = status.trim().toLowerCase();
  return !['nonaktif', 'inactive', 'tutup', 'closed', 'suspended', 'banned'].includes(normalized);
}

export function getErrorMessage(error: unknown): string {
  if (!error) return 'Terjadi kesalahan yang tidak diketahui.';
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && 'message' in error) {
    const msg = String((error as { message: unknown }).message);
    const lower = msg.toLowerCase();
    if (
      lower.includes('user already registered') ||
      lower.includes('already been registered') ||
      lower.includes('already registered')
    ) {
      return 'Email sudah terdaftar, silakan masuk';
    }
    if (lower.includes('invalid login credentials')) {
      return 'Email atau kata sandi tidak sesuai.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Email belum dikonfirmasi. Silakan cek kotak masuk Anda.';
    }
    if (lower.includes('password should be at least')) {
      return 'Kata sandi minimal 6 karakter.';
    }
    if (lower.includes('row-level security')) {
      return 'Akses ditolak oleh kebijakan keamanan database (RLS).';
    }
    return msg;
  }
  return 'Gagal memproses permintaan ke server.';
}

export function shortOrderId(id: string, kodeOrder?: string | null): string {
  if (kodeOrder && kodeOrder.trim()) return kodeOrder.trim();
  if (!id) return '-';
  return '#' + id.slice(0, 8).toUpperCase();
}
