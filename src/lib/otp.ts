export const OTP_LENGTH = 6;
export const OTP_EXPIRY_SECONDS = 300; // 5 minutes
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

const OTP_SEND_ENDPOINT =
  'https://qztkjgnrmouyamelowss.supabase.co/functions/v1/swift-processor';
const OTP_VERIFY_ENDPOINT =
  'https://qztkjgnrmouyamelowss.supabase.co/functions/v1/clever-handler';
const OTP_PURPOSE = 'seller_registration';

interface OtpApiResponse {
  ok?: boolean;
  error?: string;
  message?: string;
}

export interface SendOtpResult {
  ok: boolean;
  expiresAt?: number;
  error?: string;
}

export interface VerifyOtpResult {
  ok: boolean;
  error?: string;
}

function extractErrorMessage(data: OtpApiResponse | null, fallback: string): string {
  if (data && typeof data.error === 'string' && data.error.trim()) {
    return data.error.trim();
  }
  if (data && typeof data.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }
  return fallback;
}

async function safeParseJson(res: Response): Promise<OtpApiResponse | null> {
  try {
    return (await res.json()) as OtpApiResponse;
  } catch {
    return null;
  }
}

/**
 * Sends a 6-digit OTP code via WhatsApp using the Supabase Edge Function.
 * Never generates or displays any OTP code on the client.
 */
export async function sendWhatsAppOtp(normalizedWa62: string): Promise<SendOtpResult> {
  try {
    const res = await fetch(OTP_SEND_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: normalizedWa62,
        purpose: OTP_PURPOSE,
      }),
    });

    const data = await safeParseJson(res);
    if (res.ok && data?.ok === true) {
      return {
        ok: true,
        expiresAt: Date.now() + OTP_EXPIRY_SECONDS * 1000,
      };
    }

    return {
      ok: false,
      error: extractErrorMessage(
        data,
        'Gagal mengirim kode OTP via WhatsApp. Coba beberapa saat lagi.'
      ),
    };
  } catch {
    return {
      ok: false,
      error: 'Tidak dapat terhubung ke layanan OTP WhatsApp. Periksa koneksi internet Anda.',
    };
  }
}

/**
 * Verifies a 6-digit OTP code against the Supabase Edge Function.
 * Only returns `ok: true` when the backend responds with `{ ok: true }`.
 */
export async function verifyWhatsAppOtp(
  normalizedWa62: string,
  code: string
): Promise<VerifyOtpResult> {
  const cleanCode = code.replace(/\D/g, '');
  if (cleanCode.length !== OTP_LENGTH) {
    return {
      ok: false,
      error: `Kode OTP harus terdiri dari ${OTP_LENGTH} digit angka.`,
    };
  }

  try {
    const res = await fetch(OTP_VERIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: normalizedWa62,
        code: cleanCode,
        purpose: OTP_PURPOSE,
      }),
    });

    const data = await safeParseJson(res);
    if (res.ok && data?.ok === true) {
      return { ok: true };
    }

    return {
      ok: false,
      error: extractErrorMessage(data, 'Kode OTP tidak valid atau sudah kedaluwarsa.'),
    };
  } catch {
    return {
      ok: false,
      error: 'Gagal memverifikasi kode OTP. Periksa koneksi internet Anda.',
    };
  }
}
