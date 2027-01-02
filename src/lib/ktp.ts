import { supabase } from './supabase';

export const KTP_BUCKET = 'seller-ktp';
export const MAX_KTP_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_KTP_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const NIK_REGEX = /^\d{16}$/;

/**
 * Strips non-digit characters and limits length to 16 digits.
 */
export function sanitizeNik(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 16);
}

/**
 * Validates that NIK is exactly 16 numeric digits.
 */
export function isValidNik(raw: string): boolean {
  return NIK_REGEX.test(sanitizeNik(raw));
}

/**
 * Masks NIK for safe summary display (never exposes full NIK in UI lists/storage).
 */
export function maskNik(raw: string): string {
  const digits = sanitizeNik(raw);
  if (digits.length < 8) return '••••••••••••••••';
  return `${digits.slice(0, 4)}••••••••${digits.slice(-4)}`;
}

/**
 * Validates KTP image file type and size before preview or upload.
 */
export function validateKtpFile(file: File): string | null {
  if (!ALLOWED_KTP_TYPES.includes(file.type)) {
    return 'Format foto KTP harus JPG, PNG, atau WebP.';
  }
  if (file.size <= 0) {
    return 'File foto KTP kosong atau rusak.';
  }
  if (file.size > MAX_KTP_SIZE_BYTES) {
    return 'Ukuran foto KTP maksimal 5 MB.';
  }
  return null;
}

/**
 * Produces a resized JPEG copy with a subtle diagonal protective watermark
 * ("VERIFIKASI DEPOKLARIS • <tanggal>") to help prevent KTP misuse.
 */
export async function applyKtpWatermark(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxWidth = 1400;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Gagal memproses gambar KTP.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        const dateLabel = new Date().toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        const text = `VERIFIKASI DEPOKLARIS • ${dateLabel.toUpperCase()}`;

        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.rotate(-0.32);
        const fontSize = Math.max(18, Math.round(width / 28));
        ctx.font = `700 ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const stepY = fontSize * 3.6;
        const stepX = fontSize * 14;
        for (let y = -height; y <= height; y += stepY) {
          for (let x = -width; x <= width; x += stepX) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.strokeStyle = 'rgba(6, 95, 70, 0.22)';
            ctx.lineWidth = Math.max(1, fontSize / 16);
            ctx.strokeText(text, x, y);
            ctx.fillText(text, x, y);
          }
        }
        ctx.restore();

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Gagal membuat salinan watermark KTP.'));
              return;
            }
            const watermarked = new File([blob], `ktp-verified-${Date.now()}.jpg`, {
              type: 'image/jpeg',
            });
            resolve(watermarked);
          },
          'image/jpeg',
          0.86
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca file gambar KTP.'));
    };

    img.src = objectUrl;
  });
}

export interface KtpUploadResult {
  path: string | null;
  bucketMissing: boolean;
  errorMessage: string | null;
}

/**
 * Uploads KTP strictly to the private `seller-ktp` bucket scoped to `auth.uid()`.
 * Never uploads sensitive KTP images into the public `product-images` bucket.
 */
export async function uploadKtpToPrivateBucket(
  file: File,
  userId: string
): Promise<KtpUploadResult> {
  const validationError = validateKtpFile(file);
  if (validationError) {
    return { path: null, bucketMissing: false, errorMessage: validationError };
  }

  const ext =
    file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${userId}/ktp-${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from(KTP_BUCKET).upload(filePath, file, {
    cacheControl: '0',
    upsert: false,
    contentType: file.type,
  });

  if (error) {
    const msg = (error.message || '').toLowerCase();
    const isBucketMissing =
      msg.includes('bucket not found') ||
      msg.includes('not found') ||
      msg.includes('does not exist');
    if (isBucketMissing) {
      return {
        path: null,
        bucketMissing: true,
        errorMessage:
          'Bucket privat "seller-ktp" belum dibuat di Supabase Storage. Buat bucket privat tersebut agar foto KTP dapat tersimpan aman.',
      };
    }
    return {
      path: null,
      bucketMissing: false,
      errorMessage: error.message || 'Gagal mengunggah foto KTP.',
    };
  }

  return { path: filePath, bucketMissing: false, errorMessage: null };
}
