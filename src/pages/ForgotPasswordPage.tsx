import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { supabase } from '../lib/supabase';

const RESET_SENT_MESSAGE =
  'Jika email terdaftar, link reset sudah dikirim. Cek inbox dan folder spam.';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setValidationError('Masukkan alamat email yang valid.');
      return;
    }

    setSubmitting(true);
    try {
      await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
    } catch {
      // Intentionally swallow errors to avoid leaking whether an email is registered
    } finally {
      setSubmitting(false);
      setSubmitted(true);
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
            Pulihkan akses akun DepokLaris Anda dengan aman.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-50/90">
            Kami akan mengirimkan tautan pengaturan ulang kata sandi ke alamat email akun Anda agar
            Anda dapat kembali berbelanja atau mengelola toko.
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
                Lupa Kata Sandi
              </h2>
              <p className="mt-1.5 text-sm text-[#64748B]">
                Masukkan email akun Anda untuk menerima tautan reset kata sandi.
              </p>
            </div>

            {submitted ? (
              <div className="space-y-5">
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-[#ECFDF5] p-4 text-sm text-[#065F46]"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
                  <p className="leading-relaxed">{RESET_SENT_MESSAGE}</p>
                </div>

                <Link
                  to="/login"
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46]"
                >
                  Kembali ke Halaman Masuk
                </Link>

                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="w-full text-center text-sm font-semibold text-[#64748B] hover:text-[#1E293B] hover:underline"
                >
                  Kirim ulang dengan email lain
                </button>
              </div>
            ) : (
              <>
                {validationError && (
                  <div
                    role="alert"
                    className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {validationError}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="forgot-email"
                      className="mb-1.5 block text-sm font-semibold text-[#1E293B]"
                    >
                      Alamat Email
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@contoh.com"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? 'Mengirim...' : 'Kirim Link Reset'}
                  </button>
                </form>
              </>
            )}

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-green-700 hover:text-green-800 hover:underline"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali ke Masuk</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
