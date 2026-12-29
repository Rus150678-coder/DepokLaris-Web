import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, XCircle } from 'lucide-react';
import { SocialAuthButtons, SocialAuthDivider } from '../components/SocialAuthButtons';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../lib/format';
import {
  encryptQrPayload,
  importQrKey,
  isValidQrSessionId,
  isWebCryptoAvailable,
} from '../lib/qrCrypto';
import { supabase } from '../lib/supabase';

type ConfirmState = 'idle' | 'sending' | 'approved' | 'cancelled' | 'error';

export function QrConfirmPage() {
  const { user, session, profile, loading: authLoading, signIn, signInWithOAuth } = useAuth();
  const { success, error: toastError } = useToast();
  const [searchParams] = useSearchParams();

  const sid = searchParams.get('sid');
  const keyParam = useMemo(() => {
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    return params.get('key');
  }, []);

  const linkValid = isWebCryptoAvailable() && isValidQrSessionId(sid) && Boolean(keyParam);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<'google' | 'facebook' | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmState>('idle');
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    // Keep hash intact so returning after OAuth can still read it if needed
    if (linkValid && sid && keyParam) {
      sessionStorage.setItem('depoklaris_qr_sid', sid);
      sessionStorage.setItem('depoklaris_qr_key', keyParam);
    }
  }, [linkValid, sid, keyParam]);

  const effectiveSid = sid || sessionStorage.getItem('depoklaris_qr_sid');
  const effectiveKey = keyParam || sessionStorage.getItem('depoklaris_qr_key');
  const canConfirm =
    isWebCryptoAvailable() && isValidQrSessionId(effectiveSid) && Boolean(effectiveKey);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim()) nextErrors.email = 'Mohon isi di kolom berikut';
    if (!password) nextErrors.password = 'Mohon isi di kolom berikut';
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoggingIn(true);
    try {
      await signIn(email, password);
      success('Berhasil masuk', 'Sekarang ketuk Setujui Login untuk menghubungkan perangkat.');
    } catch (err) {
      setLoginError(getErrorMessage(err));
    } finally {
      setLoggingIn(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'facebook') => {
    setLoginError(null);
    setOauthProvider(provider);
    try {
      const returnPath = `/qr-konfirmasi?sid=${encodeURIComponent(effectiveSid || '')}`;
      await signInWithOAuth(provider, returnPath);
    } catch (err) {
      const msg = getErrorMessage(err);
      setLoginError(msg);
      toastError('Gagal masuk', msg);
      setOauthProvider(null);
    }
  };

  const broadcastMessage = async (
    event: 'approve' | 'cancel',
    payload: Record<string, unknown>
  ) => {
    if (!effectiveSid) throw new Error('ID sesi QR tidak valid.');
    const channel = supabase.channel(`qr-login:${effectiveSid}`, {
      config: { broadcast: { ack: true } },
    });

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        supabase.removeChannel(channel);
        reject(new Error('Koneksi ke perangkat komputer habis waktu.'));
      }, 10000);

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try {
            const res = await channel.send({
              type: 'broadcast',
              event,
              payload,
            });
            clearTimeout(timer);
            supabase.removeChannel(channel);
            if (res === 'ok') resolve();
            else reject(new Error('Gagal mengirim konfirmasi ke komputer.'));
          } catch (sendErr) {
            clearTimeout(timer);
            supabase.removeChannel(channel);
            reject(sendErr);
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timer);
          supabase.removeChannel(channel);
          reject(new Error('Gagal terhubung ke saluran Realtime Supabase.'));
        }
      });
    });
  };

  const handleApprove = async () => {
    if (!session?.access_token || !session?.refresh_token || !effectiveKey || !effectiveSid) {
      setConfirmError('Sesi login tidak lengkap. Silakan masuk ulang.');
      setConfirmState('error');
      return;
    }

    setConfirmState('sending');
    setConfirmError(null);
    try {
      const cryptoKey = await importQrKey(effectiveKey);
      const encrypted = await encryptQrPayload(cryptoKey, {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });
      await broadcastMessage('approve', encrypted as unknown as Record<string, unknown>);
      sessionStorage.removeItem('depoklaris_qr_sid');
      sessionStorage.removeItem('depoklaris_qr_key');
      setConfirmState('approved');
      success('Perangkat terhubung', 'Komputer Anda akan masuk otomatis.');
    } catch (err) {
      setConfirmError(getErrorMessage(err));
      setConfirmState('error');
    }
  };

  const handleCancel = async () => {
    setConfirmState('sending');
    try {
      if (effectiveSid) {
        await broadcastMessage('cancel', { cancelled: true }).catch(() => {});
      }
      sessionStorage.removeItem('depoklaris_qr_sid');
      sessionStorage.removeItem('depoklaris_qr_key');
      setConfirmState('cancelled');
    } finally {
      setConfirmState('cancelled');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.08)] sm:p-8">
        <div className="mb-6 flex justify-center">
          <Link to="/" aria-label="DepokLaris">
            <img
              src="/assets/aistudio/image_5b34c883.png"
              alt="DepokLaris"
              className="h-10 w-auto object-contain mix-blend-multiply"
            />
          </Link>
        </div>

        {!canConfirm ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
              <XCircle className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-extrabold text-[#1E293B]">QR Code Tidak Valid</h1>
            <p className="text-sm text-[#64748B]">
              Tautan konfirmasi QR tidak lengkap atau browser Anda tidak mendukung enkripsi aman.
              Muat ulang QR code di halaman login komputer Anda.
            </p>
            <Link
              to="/login"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white hover:bg-[#065F46]"
            >
              Kembali ke Halaman Login
            </Link>
          </div>
        ) : confirmState === 'approved' ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-extrabold text-[#1E293B]">Login Disetujui</h1>
            <p className="text-sm text-[#64748B]">
              Perangkat komputer Anda sedang masuk secara otomatis. Anda dapat menutup halaman ini.
            </p>
            <Link
              to="/"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white hover:bg-[#065F46]"
            >
              Buka Katalog DepokLaris
            </Link>
          </div>
        ) : confirmState === 'cancelled' ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <XCircle className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-extrabold text-[#1E293B]">Permintaan Dibatalkan</h1>
            <p className="text-sm text-[#64748B]">
              Tidak ada sesi yang dikirim ke perangkat lain.
            </p>
            <Link
              to="/"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-[#1E293B] hover:bg-slate-50"
            >
              Kembali ke Beranda
            </Link>
          </div>
        ) : authLoading ? (
          <div className="py-10 text-center text-sm text-[#64748B]">Memeriksa akun...</div>
        ) : user ? (
          <div className="space-y-5">
            <div className="text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
                <ShieldCheck className="h-8 w-8" />
              </div>
              <h1 className="text-xl font-extrabold text-[#1E293B]">
                Setujui Login di Perangkat Lain?
              </h1>
              <p className="mt-1.5 text-sm text-[#64748B]">
                Anda akan masuk di browser komputer menggunakan akun:
              </p>
            </div>

            <div className="rounded-xl bg-[#ECFDF5] px-4 py-3 text-center">
              <p className="text-sm font-bold text-[#065F46]">
                {profile?.nama || user.email || 'Akun DepokLaris'}
              </p>
              {user.email && <p className="text-xs text-[#0B8A4B]">{user.email}</p>}
            </div>

            {confirmState === 'error' && confirmError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {confirmError}
              </div>
            )}

            <p className="text-center text-xs text-[#64748B]">
              Pastikan QR code yang Anda pindai tampil di layar komputer milik Anda sendiri. Sesi
              dienkripsi ujung-ke-ujung.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleApprove}
                disabled={confirmState === 'sending'}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#065F46] disabled:opacity-60"
              >
                {confirmState === 'sending' ? 'Menghubungkan...' : 'Setujui Login'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={confirmState === 'sending'}
                className="flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#64748B] transition-colors hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <h1 className="text-xl font-extrabold text-[#1E293B]">Masuk untuk Konfirmasi QR</h1>
              <p className="mt-1 text-sm text-[#64748B]">
                Masuk ke akun DepokLaris di HP Anda untuk menyetujui login di komputer.
              </p>
            </div>

            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {loginError}
              </div>
            )}

            <SocialAuthButtons
              loadingProvider={oauthProvider}
              disabled={loggingIn}
              onSelect={handleOAuth}
            />

            <SocialAuthDivider label="atau dengan email" />

            <form onSubmit={handleLogin} noValidate className="space-y-3.5">
              <div>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="Email akun DepokLaris"
                    className={`h-11 w-full rounded-xl border bg-[#F8FAFC] pl-10 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.email
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/20'
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password)
                        setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    placeholder="Kata sandi"
                    className={`h-11 w-full rounded-xl border bg-[#F8FAFC] pl-10 pr-10 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.password
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#64748B]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loggingIn || Boolean(oauthProvider)}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white transition-colors hover:bg-[#065F46] disabled:opacity-60"
              >
                {loggingIn ? 'Memproses...' : 'LOG IN'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
