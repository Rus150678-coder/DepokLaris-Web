function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isWebCryptoAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
}

export function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function generateQrKey(): Promise<{ key: CryptoKey; exported: string }> {
  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  return { key, exported: bytesToBase64Url(raw) };
}

export async function importQrKey(exported: string): Promise<CryptoKey> {
  const raw = base64UrlToBytes(exported);
  if (raw.byteLength !== 32) {
    throw new Error('Kunci QR tidak valid.');
  }
  const buf = new ArrayBuffer(raw.byteLength);
  new Uint8Array(buf).set(raw);
  return crypto.subtle.importKey('raw', buf, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export interface EncryptedQrPayload {
  iv: string;
  ct: string;
}

export async function encryptQrPayload(
  key: CryptoKey,
  payload: { access_token: string; refresh_token: string }
): Promise<EncryptedQrPayload> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    iv: bytesToBase64Url(iv),
    ct: bytesToBase64Url(new Uint8Array(cipher)),
  };
}

export async function decryptQrPayload(
  key: CryptoKey,
  data: EncryptedQrPayload
): Promise<{ access_token: string; refresh_token: string }> {
  const ivRaw = base64UrlToBytes(data.iv);
  const ivBuf = new ArrayBuffer(ivRaw.byteLength);
  new Uint8Array(ivBuf).set(ivRaw);

  const ctRaw = base64UrlToBytes(data.ct);
  const ctBuf = new ArrayBuffer(ctRaw.byteLength);
  new Uint8Array(ctBuf).set(ctRaw);

  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(ivBuf) },
    key,
    ctBuf
  );
  const parsed = JSON.parse(new TextDecoder().decode(plain)) as {
    access_token?: unknown;
    refresh_token?: unknown;
  };
  if (
    typeof parsed.access_token !== 'string' ||
    typeof parsed.refresh_token !== 'string' ||
    !parsed.access_token ||
    !parsed.refresh_token
  ) {
    throw new Error('Data sesi QR tidak valid.');
  }
  return {
    access_token: parsed.access_token,
    refresh_token: parsed.refresh_token,
  };
}

export function isValidQrSessionId(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
