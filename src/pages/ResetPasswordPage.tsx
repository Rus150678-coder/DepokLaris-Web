import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../lib/format';
import { supabase } from '../lib/supabase';

export function ResetPasswordPage() {
  const { isPasswordRecovery, clearPasswordRecovery, signOut } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [hasValidRecovery, setHasValidRecovery] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    // Inspect URL markers once at mount before Supabase clears the hash
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    const searchParams = new URLSearchParams(search);

    const hasUrlError =
      Boolean(hashParams.get('error')) ||
      Boolean(hashParams.get('error_code')) ||
      Boolean(searchParams.get('error')) ||
      Boolean(searchParams.get('error_code'));

    const hasRecoveryHint =
      hashParams.get('type') === 'recovery' ||
      searchParams.get('type') === 'recovery' ||
      searchParams.has('code');

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' && session && !hasUrlError) {
        setHasValidRecovery(true);
        setChecking(false);
      }
    });

    async function checkSession() {
      if (hasUrlError) {
        if (active) {
          setHasValidRecovery(false);
          setChecking(false);
        }
        return;
      }

      if (isPasswordRecovery) {
        if (active) {
          setHasValidRecovery(true);
          setChecking(false);
        }
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;

      if (session && hasRecoveryHint) {
        setHasValidRecovery(true);
        setChecking(false);
        return;
      }

      // Give URL token exchange a short window when ?code= or #type=recovery is present
      if (hasRecoveryHint) {
        window.setTimeout(async () => {
          if (!active) return;
          const {
            data: { session: retrySession },
          } = await supabase.auth.getSession();
          if (!active) return;
          setHasValidRecovery(Boolean(retrySession));
          setChecking(false);
        }, 700);
      } else {
        setHasValidRecovery(false);
        setChecking(false);
      }
    }

    checkSession();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [isPasswordRecovery]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      clearPasswordRecovery();
      await signOut().catch(() => {});
      success('Kata sandi berhasil diubah', 'Silakan masuk menggunakan kata sandi baru Anda.');
      navigate('/login', { replace: true });
    } catch (err) {
      const msg = getErrorMessage(err);
      setErrorMsg(msg);
      toastError('Gagal mengubah kata sandi', msg);
    } finally {
      setSubmitting(false);
    }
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
            Buat kata sandi baru untuk akun DepokLaris Anda.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-50/90">
            Pilih kata sandi minimal 6 karakter yang kuat dan mudah Anda ingat untuk menjaga keamanan
            akun Anda.
          </p>
        </div>

        <p className="relative z-10 text-xs text-emerald-100">
          Dukungan UMKM lokal di 11 kecamatan Kota Depok.
        </p>
      </div>

      {/* Right form */}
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

          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.06)] sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B]">
                Reset Kata Sandi
              </h2>
              <p className="mt-1.5 text-sm text-[#64748B]">
                Atur ulang kata sandi akun DepokLaris Anda.
              </p>
            </div>

            {checking ? (
              <div className="flex flex-col items-center gap-3 py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#0B8A4B]" />
                <p className="text-sm text-[#64748B]">Memverifikasi tautan reset...</p>
              </div>
            ) : !hasValidRecovery ? (
              <div className="space-y-5">
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
                >
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
                  <p className="leading-relaxed">
                    Link reset tidak valid atau sudah kedaluwarsa
                  </p>
                </div>

                <Link
                  to="/lupa-password"
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46]"
                >
                  Minta Link Reset Baru
                </Link>

                <div className="text-center">
                  <Link
                    to="/login"
                    className="text-sm font-semibold text-[#64748B] hover:text-[#1E293B] hover:underline"
                  >
                    Kembali ke halaman masuk
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="reset-password"
                      className="mb-1.5 block text-sm font-semibold text-[#1E293B]"
                    >
                      Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="reset-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-10 text-sm text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#64748B] hover:text-[#1E293B]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reset-password-confirm"
                      className="mb-1.5 block text-sm font-semibold text-[#1E293B]"
                    >
                      Ulangi Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="reset-password-confirm"
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Masukkan ulang kata sandi baru"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-10 text-sm text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((prev) => !prev)}
                        aria-label={showConfirm ? 'Sembunyikan konfirmasi' : 'Lihat konfirmasi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#64748B] hover:text-[#1E293B]"
                      >
                        {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
