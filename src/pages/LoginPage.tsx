import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { SocialAuthButtons, SocialAuthDivider } from '../components/SocialAuthButtons';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage, safeReturnTo } from '../lib/format';
import {
  decryptQrPayload,
  generateQrKey,
  generateSessionId,
  isWebCryptoAvailable,
  type EncryptedQrPayload,
} from '../lib/qrCrypto';
import { supabase } from '../lib/supabase';
import type { UserRole } from '../types/database';

const QR_EXPIRY_SECONDS = 120;

function getDefaultRedirectPath(role: UserRole, hasStore: boolean): string {
  if (role === 'admin') return '/admin';
  if (role === 'penjual' || hasStore) return '/seller';
  return '/';
}

function resolvePostLoginPath(
  returnTo: string | null,
  role: UserRole,
  hasStore: boolean
): string {
  if (returnTo) {
    // Only send non-admins to /admin if they actually have admin access
    if (returnTo.startsWith('/admin') && role !== 'admin') {
      return getDefaultRedirectPath(role, hasStore);
    }
    if (returnTo.startsWith('/seller') && role !== 'penjual' && !hasStore) {
      return getDefaultRedirectPath(role, hasStore);
    }
    return returnTo;
  }
  return getDefaultRedirectPath(role, hasStore);
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type QrStatus = 'preparing' | 'waiting' | 'connecting' | 'expired' | 'cancelled' | 'error';

export function LoginPage() {
  const {
    signIn,
    signInWithOAuth,
    setSessionFromTokens,
    user,
    role,
    hasStore,
    loading: authLoading,
  } = useAuth();
  const { success, warning, error: toastError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const returnTo = useMemo(() => {
    const param = safeReturnTo(searchParams.get('returnTo'));
    if (param) return param;
    const stateFrom = (location.state as { from?: string } | null)?.from;
    return safeReturnTo(stateFrom);
  }, [searchParams, location.state]);

  const registerHref = returnTo
    ? `/daftar?returnTo=${encodeURIComponent(returnTo)}`
    : '/daftar';

  const [mode, setMode] = useState<'password' | 'qr'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<'google' | 'facebook' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // QR Login state
  const [qrUrl, setQrUrl] = useState('');
  const [qrStatus, setQrStatus] = useState<QrStatus>('preparing');
  const [qrError, setQrError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(QR_EXPIRY_SECONDS);
  const [qrNonce, setQrNonce] = useState(0);
  const qrHandledRef = useRef(false);

  useEffect(() => {
    if (!authLoading && !submitting && user && role) {
      navigate(resolvePostLoginPath(returnTo, role, hasStore), { replace: true });
    }
  }, [authLoading, submitting, user, role, hasStore, returnTo, navigate]);

  const handleRefreshQr = useCallback(() => {
    qrHandledRef.current = false;
    setQrError(null);
    setSecondsLeft(QR_EXPIRY_SECONDS);
    setQrStatus('preparing');
    setQrNonce((n) => n + 1);
  }, []);

  // Setup end-to-end encrypted QR session over Supabase Realtime Broadcast
  useEffect(() => {
    if (mode !== 'qr') return;

    if (!isWebCryptoAvailable()) {
      setQrStatus('error');
      setQrError('Browser Anda tidak mendukung enkripsi aman untuk login QR.');
      return;
    }

    let active = true;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    qrHandledRef.current = false;
    setQrStatus('preparing');
    setQrError(null);
    setSecondsLeft(QR_EXPIRY_SECONDS);

    async function setupQr() {
      try {
        const sid = generateSessionId();
        const { key, exported } = await generateQrKey();
        if (!active) return;

        const targetUrl = `${window.location.origin}/qr-konfirmasi?sid=${encodeURIComponent(
          sid
        )}#key=${encodeURIComponent(exported)}`;
        setQrUrl(targetUrl);

        const channel = supabase.channel(`qr-login:${sid}`);
        activeChannel = channel;

        channel
          .on('broadcast', { event: 'approve' }, async ({ payload }) => {
            if (!active || qrHandledRef.current) return;
            qrHandledRef.current = true;
            setQrStatus('connecting');
            setSubmitting(true);
            try {
              const enc = payload as EncryptedQrPayload;
              if (!enc || typeof enc.iv !== 'string' || typeof enc.ct !== 'string') {
                throw new Error('Data konfirmasi QR tidak valid.');
              }
              const tokens = await decryptQrPayload(key, enc);
              const result = await setSessionFromTokens(tokens.access_token, tokens.refresh_token);
              if (result.profileMissing) {
                warning(
                  'Profil belum lengkap',
                  'Anda masuk sebagai pembeli. Lengkapi data profil Anda.'
                );
              } else {
                success(
                  'Login QR berhasil',
                  `Masuk sebagai ${result.profile?.nama || result.user.email || 'pengguna'}.`
                );
              }
              navigate(resolvePostLoginPath(returnTo, result.role, result.hasStore), {
                replace: true,
              });
            } catch (err) {
              qrHandledRef.current = false;
              const msg = getErrorMessage(err);
              setQrStatus('error');
              setQrError(msg);
              toastError('Gagal login QR', msg);
            } finally {
              if (active) setSubmitting(false);
            }
          })
          .on('broadcast', { event: 'cancel' }, () => {
            if (!active || qrHandledRef.current) return;
            qrHandledRef.current = true;
            setQrStatus('cancelled');
          })
          .subscribe((status) => {
            if (!active) return;
            if (status === 'SUBSCRIBED') {
              setQrStatus('waiting');
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              setQrStatus('error');
              setQrError('Tidak dapat terhubung ke layanan Realtime Supabase.');
            }
          });
      } catch (err) {
        if (!active) return;
        setQrStatus('error');
        setQrError(getErrorMessage(err));
      }
    }

    setupQr();

    return () => {
      active = false;
      if (activeChannel) {
        supabase.removeChannel(activeChannel);
      }
    };
  }, [mode, qrNonce, returnTo, setSessionFromTokens, navigate, success, warning, toastError]);

  // Countdown timer for active QR code
  useEffect(() => {
    if (mode !== 'qr' || qrStatus !== 'waiting') return;
    if (secondsLeft <= 0) {
      setQrStatus('expired');
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [mode, qrStatus, secondsLeft]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim()) nextErrors.email = 'Mohon isi di kolom berikut';
    if (!password) nextErrors.password = 'Mohon isi di kolom berikut';
    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await signIn(email, password);
      if (result.profileMissing) {
        warning('Profil belum lengkap', 'Anda masuk sebagai pembeli. Lengkapi data profil Anda.');
      } else {
        success(
          'Selamat datang kembali',
          `Masuk sebagai ${result.profile?.nama || email.trim()}.`
        );
      }
      navigate(resolvePostLoginPath(returnTo, result.role, result.hasStore), { replace: true });
    } catch (err) {
      const message = getErrorMessage(err);
      setErrorMsg(message);
      toastError('Gagal masuk', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'facebook') => {
    setErrorMsg(null);
    setOauthProvider(provider);
    try {
      await signInWithOAuth(provider);
    } catch (err) {
      const message = getErrorMessage(err);
      setErrorMsg(message);
      toastError('Gagal masuk', message);
      setOauthProvider(null);
    }
  };

  const toggleMode = () => {
    setErrorMsg(null);
    setMode((prev) => (prev === 'password' ? 'qr' : 'password'));
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] lg:flex-row">
      {/* Left green gradient panel (desktop) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#065F46] via-[#077248] to-[#0B8A4B] p-12 text-white lg:flex lg:w-[44%]">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-[#F59E0B]/15"
          aria-hidden="true"
        />
        <div className="relative z-10">
          <Link
            to="/"
            className="inline-flex items-center rounded-2xl bg-white px-5 py-2.5 shadow-md"
            aria-label="DepokLaris Console"
          >
            <img
              src="/assets/aistudio/image_5b34c883.png"
              alt="DepokLaris"
              className="h-11 w-auto object-contain"
            />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <h1 className="text-3xl font-extrabold leading-tight text-balance">
            Satu pintu untuk belanja, kelola toko, dan pantau UMKM Kota Depok.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-50/90">
            Terhubung langsung dengan database dan akun DepokLaris yang sama di aplikasi Android.
            Setelah masuk, Anda otomatis diarahkan ke halaman sesuai peran akun.
          </p>
          <div className="grid grid-cols-3 gap-4 border-t border-green-700 pt-6 text-xs text-green-100">
            <div>
              <p className="font-semibold text-white">Pembeli</p>
              <p className="mt-1">Katalog & pesanan</p>
            </div>
            <div>
              <p className="font-semibold text-white">Penjual</p>
              <p className="mt-1">Toko, produk & order</p>
            </div>
            <div>
              <p className="font-semibold text-white">Admin</p>
              <p className="mt-1">Pengguna & moderasi</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-green-200">
          Dukungan UMKM lokal di 11 kecamatan Kota Depok.
        </p>
      </div>

      {/* Right login form */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center lg:hidden">
            <Link to="/" aria-label="DepokLaris Console">
              <img
                src="/assets/aistudio/image_5b34c883.png"
                alt="DepokLaris"
                className="h-10 w-auto object-contain mix-blend-multiply"
              />
            </Link>
          </div>

          <div className="relative rounded-2xl bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.06)] sm:p-8">
            {/* Header with speech-bubble tooltip + diagonal QR/Password toggle */}
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B]">
                {mode === 'password' ? 'Log In' : 'Log In dengan QR'}
              </h2>

              <div className="flex items-center gap-2">
                <div className="relative hidden rounded-md border-2 border-[#F59E0B] bg-[#FFFBEB] px-3 py-1.5 text-xs font-bold leading-tight text-[#D97706] sm:block">
                  <span>{mode === 'password' ? 'Log in dengan QR' : 'Log in dengan Email'}</span>
                  <span
                    className="absolute -right-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-r-2 border-t-2 border-[#F59E0B] bg-[#FFFBEB]"
                    aria-hidden="true"
                  />
                </div>

                <button
                  type="button"
                  onClick={toggleMode}
                  aria-label={
                    mode === 'password'
                      ? 'Beralih ke login dengan QR Code'
                      : 'Beralih ke login dengan email dan kata sandi'
                  }
                  title={mode === 'password' ? 'Log in dengan QR' : 'Log in dengan Email'}
                  className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#0B8A4B]/15 bg-[#ECFDF5] text-[#0B8A4B] transition-all duration-200 hover:border-[#0B8A4B]/40 hover:bg-[#0B8A4B] hover:text-white"
                >
                  {mode === 'password' ? (
                    <QrCode className="h-8 w-8 stroke-[1.75]" aria-hidden="true" />
                  ) : (
                    <Mail className="h-6 w-6 stroke-[1.9]" aria-hidden="true" />
                  )}
                  <span
                    className="pointer-events-none absolute -bottom-5 -left-5 h-10 w-10 rotate-45 bg-white transition-transform duration-200"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {returnTo === '/keranjang' && mode === 'password' && (
              <p className="mb-4 rounded-xl bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#065F46]">
                Masuk untuk melanjutkan checkout keranjang belanja Anda.
              </p>
            )}

            {mode === 'password' ? (
              <>
                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {errorMsg}
                  </div>
                )}

                <SocialAuthButtons
                  loadingProvider={oauthProvider}
                  disabled={submitting}
                  onSelect={handleOAuth}
                />

                <SocialAuthDivider label="atau dengan email" />

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors.email) {
                            setFieldErrors((prev) => ({ ...prev, email: undefined }));
                          }
                        }}
                        placeholder="Email akun DepokLaris"
                        className={`h-11 w-full rounded-xl border bg-[#F8FAFC] pl-10 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:bg-white focus:outline-none focus:ring-2 ${
                          fieldErrors.email
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                            : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/20'
                        }`}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (fieldErrors.password) {
                            setFieldErrors((prev) => ({ ...prev, password: undefined }));
                          }
                        }}
                        placeholder="Password"
                        className={`h-11 w-full rounded-xl border bg-[#F8FAFC] pl-10 pr-10 text-sm text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:bg-white focus:outline-none focus:ring-2 ${
                          fieldErrors.password
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                            : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/20'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#64748B] transition-colors hover:text-[#1E293B]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || Boolean(oauthProvider)}
                    className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold tracking-wide text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? 'Memproses...' : 'LOG IN'}
                  </button>
                </form>

                <div className="mt-3 flex items-center justify-between text-sm">
                  <Link
                    to="/lupa-password"
                    className="font-semibold text-[#0B8A4B] hover:text-[#065F46] hover:underline"
                  >
                    Lupa Password
                  </Link>
                  <button
                    type="button"
                    onClick={toggleMode}
                    className="text-xs font-semibold text-[#D97706] hover:underline sm:hidden"
                  >
                    Gunakan QR Code
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center text-center">
                <div className="relative flex h-56 w-56 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#0B8A4B]/20 bg-white p-3 shadow-inner">
                  {qrStatus === 'preparing' ? (
                    <div className="flex flex-col items-center gap-2 text-xs text-[#64748B]">
                      <RefreshCw className="h-6 w-6 animate-spin text-[#0B8A4B]" />
                      <span>Menyiapkan QR Code...</span>
                    </div>
                  ) : qrStatus === 'connecting' ? (
                    <div className="flex flex-col items-center gap-2 text-sm font-semibold text-[#065F46]">
                      <CheckCircle2 className="h-10 w-10 text-[#0B8A4B]" />
                      <span>Menghubungkan akun...</span>
                    </div>
                  ) : qrUrl ? (
                    <QRCodeSVG
                      value={qrUrl}
                      size={196}
                      level="M"
                      fgColor="#065F46"
                      bgColor="#FFFFFF"
                    />
                  ) : null}

                  {(qrStatus === 'expired' || qrStatus === 'cancelled' || qrStatus === 'error') && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-white/95 p-4 backdrop-blur-[2px]">
                      <p className="text-xs font-semibold text-[#1E293B]">
                        {qrStatus === 'expired'
                          ? 'QR code sudah kedaluwarsa'
                          : qrStatus === 'cancelled'
                            ? 'Login dibatalkan dari HP'
                            : qrError || 'Gagal memuat QR code'}
                      </p>
                      <button
                        type="button"
                        onClick={handleRefreshQr}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B8A4B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#065F46]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Muat Ulang QR</span>
                      </button>
                    </div>
                  )}
                </div>

                {qrStatus === 'waiting' && (
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#0B8A4B]" />
                    <span>Menunggu pemindaian · {formatCountdown(secondsLeft)}</span>
                  </div>
                )}

                <div className="mt-5 w-full rounded-xl bg-[#F8FAFC] p-4 text-left text-xs text-[#64748B]">
                  <p className="mb-2 flex items-center gap-1.5 font-bold text-[#1E293B]">
                    <Smartphone className="h-4 w-4 text-[#0B8A4B]" />
                    <span>Cara masuk dengan QR Code</span>
                  </p>
                  <ol className="list-decimal space-y-1 pl-4 leading-relaxed">
                    <li>Buka kamera HP lalu pindai QR code di atas.</li>
                    <li>Masuk ke akun DepokLaris di browser HP (jika belum).</li>
                    <li>
                      Ketuk <strong className="text-[#1E293B]">Setujui Login</strong> untuk masuk
                      otomatis di layar ini.
                    </li>
                  </ol>
                </div>

                <button
                  type="button"
                  onClick={toggleMode}
                  className="mt-4 text-sm font-semibold text-[#0B8A4B] hover:text-[#065F46] hover:underline"
                >
                  Kembali ke login dengan email
                </button>
              </div>
            )}

            <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-center text-sm">
              <p className="text-[#64748B]">
                Belum punya akun?{' '}
                <Link
                  to={registerHref}
                  className="font-bold text-[#0B8A4B] hover:text-[#065F46] hover:underline"
                >
                  Daftar sekarang
                </Link>
              </p>
              <p className="text-[#64748B]">
                Ingin berjualan?{' '}
                <Link
                  to="/daftar-seller"
                  className="font-bold text-[#065F46] underline hover:text-[#0B8A4B]"
                >
                  Daftar Seller / Buka Toko
                </Link>
              </p>
              <Link
                to="/"
                className="inline-block font-semibold text-[#64748B] hover:text-[#1E293B] hover:underline"
              >
                Lanjut belanja tanpa masuk
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
