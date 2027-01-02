import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, MapPin, Phone, User } from 'lucide-react';
import { LocationPinPicker } from '../components/LocationPinPicker';
import { SocialAuthButtons, SocialAuthDivider } from '../components/SocialAuthButtons';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { DEPOK_KECAMATAN, getErrorMessage, safeReturnTo } from '../lib/format';
import { isWithinDepokBounds, type GeoCoords } from '../lib/geo';

export function RegisterPage() {
  const { signUp, signInWithOAuth, user, loading: authLoading } = useAuth();
  const { success, warning, error: toastError } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const returnTo = useMemo(
    () => safeReturnTo(searchParams.get('returnTo')),
    [searchParams]
  );

  const loginHref = returnTo
    ? `/login?returnTo=${encodeURIComponent(returnTo)}`
    : '/login';

  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [noWa, setNoWa] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [patokan, setPatokan] = useState('');
  const [pinCoords, setPinCoords] = useState<GeoCoords | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<'google' | 'facebook' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState(false);

  useEffect(() => {
    if (!authLoading && !submitting && user) {
      navigate(returnTo || '/', { replace: true });
    }
  }, [authLoading, submitting, user, returnTo, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setPendingConfirm(false);

    if (!nama.trim()) {
      setErrorMsg('Nama lengkap wajib diisi.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Alamat email wajib diisi.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (!noWa.trim()) {
      setErrorMsg('Nomor WhatsApp wajib diisi.');
      return;
    }
    if (!kecamatan) {
      setErrorMsg('Pilih kecamatan domisili Anda di Depok.');
      return;
    }
    if (!alamat.trim()) {
      setErrorMsg('Alamat lengkap wajib diisi.');
      return;
    }
    if (!pinCoords) {
      setPinError('Tandai titik lokasi rumah Anda di peta.');
      setErrorMsg('Tandai titik lokasi rumah Anda di peta.');
      return;
    }
    if (!isWithinDepokBounds(pinCoords.lat, pinCoords.lng)) {
      setPinError('Lokasi di luar wilayah Depok');
      setErrorMsg('Lokasi di luar wilayah Depok');
      return;
    }
    setPinError(null);

    setSubmitting(true);
    try {
      const result = await signUp({
        nama,
        email,
        password,
        no_wa: noWa,
        kecamatan,
        alamat: alamat.trim(),
        alamat_detail: alamat.trim(),
        patokan: patokan.trim(),
        latitude: pinCoords.lat,
        longitude: pinCoords.lng,
      });

      if (result.needsEmailConfirmation) {
        setPendingConfirm(true);
        warning(
          'Pendaftaran berhasil',
          'Silakan periksa email Anda untuk verifikasi akun sebelum masuk.'
        );
        return;
      }

      success(
        'Akun berhasil dibuat',
        `Selamat datang di DepokLaris, ${result.profile?.nama || nama.trim()}.`
      );
      navigate(returnTo || '/', { replace: true });
    } catch (err) {
      const message = getErrorMessage(err);
      setErrorMsg(message);
      toastError('Gagal mendaftar', message);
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
            aria-label="DepokLaris"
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
            Bergabung dan belanja produk UMKM lokal dari sekitar Depok.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-50/90">
            Buat akun pembeli untuk menyimpan pesanan, checkout lebih cepat dengan dukungan COD,
            dan langsung terhubung dengan penjual di 11 kecamatan Kota Depok.
          </p>
        </div>

        <p className="relative z-10 text-xs text-emerald-100">
          Akun ini terhubung langsung dengan aplikasi DepokLaris Android.
        </p>
      </div>

      {/* Right registration form */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-lg">
          <div className="mb-8 flex items-center lg:hidden">
            <Link to="/" aria-label="DepokLaris">
              <img
                src="/assets/aistudio/image_5b34c883.png"
                alt="DepokLaris"
                className="h-10 w-auto object-contain mix-blend-multiply"
              />
            </Link>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.06)] sm:p-8">
            {/* Switcher: Pembeli vs Seller / Buka Toko */}
            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F4F7F5] p-1">
              <span className="inline-flex h-9 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#065F46] shadow-sm sm:text-sm">
                Akun Pembeli
              </span>
              <Link
                to="/daftar-seller"
                className="inline-flex h-9 items-center justify-center rounded-lg text-xs font-bold text-[#5B6B62] transition-colors hover:bg-[#ECFDF5] hover:text-[#0B8A4B] sm:text-sm"
              >
                Seller / Buka Toko
              </Link>
            </div>

            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B]">
                Daftar Akun Pembeli
              </h2>
              <p className="mt-1.5 text-sm text-[#64748B]">
                {returnTo === '/keranjang'
                  ? 'Daftar gratis untuk menyelesaikan checkout keranjang Anda.'
                  : 'Lengkapi data diri Anda untuk mulai berbelanja di DepokLaris.'}
              </p>
            </div>

            {pendingConfirm ? (
              <div className="space-y-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900">
                <p className="font-semibold">Periksa email Anda</p>
                <p className="leading-relaxed text-green-800">
                  Kami telah mengirim tautan konfirmasi ke{' '}
                  <span className="font-medium">{email.trim()}</span>. Setelah verifikasi selesai,
                  silakan masuk menggunakan akun baru Anda.
                </p>
                <Link
                  to={loginHref}
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-green-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-green-800"
                >
                  Ke Halaman Masuk
                </Link>
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    <p>{errorMsg}</p>
                    {errorMsg.includes('Email sudah terdaftar') && (
                      <Link
                        to={loginHref}
                        className="mt-1.5 inline-block font-semibold text-red-800 underline hover:text-red-900"
                      >
                        Masuk sekarang
                      </Link>
                    )}
                  </div>
                )}

                <SocialAuthButtons
                  loadingProvider={oauthProvider}
                  disabled={submitting}
                  onSelect={handleOAuth}
                />

                <SocialAuthDivider label="atau dengan email" />

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="reg-nama"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Nama Lengkap
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-nama"
                        type="text"
                        autoComplete="name"
                        required
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Alamat Email
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@contoh.com"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-wa"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Nomor WhatsApp
                    </label>
                    <div className="relative">
                      <Phone
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-wa"
                        type="tel"
                        autoComplete="tel"
                        required
                        value={noWa}
                        onChange={(e) => setNoWa(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition-colors focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-kecamatan"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Kecamatan (Depok)
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <select
                        id="reg-kecamatan"
                        required
                        value={kecamatan}
                        onChange={(e) => setKecamatan(e.target.value)}
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 transition-colors focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
                      >
                        <option value="">Pilih Kecamatan</option>
                        {DEPOK_KECAMATAN.map((kec) => (
                          <option key={kec} value={kec}>
                            {kec}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-alamat"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Alamat Lengkap <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      id="reg-alamat"
                      rows={2}
                      required
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-patokan"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Patokan <span className="text-xs font-normal text-slate-400">(opsional)</span>
                    </label>
                    <input
                      id="reg-patokan"
                      type="text"
                      value={patokan}
                      onChange={(e) => setPatokan(e.target.value)}
                      placeholder="Contoh: dekat minimarket, pagar hijau"
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
                    />
                  </div>

                  <LocationPinPicker
                    label="Titik Lokasi Rumah"
                    value={pinCoords}
                    onChange={(coords) => {
                      setPinCoords(coords);
                      setPinError(null);
                    }}
                    error={pinError}
                    heightClass="h-56"
                  />

                  <button
                    type="submit"
                    disabled={submitting || Boolean(oauthProvider)}
                    className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? 'Mendaftarkan Akun...' : 'Daftar'}
                  </button>
                </form>
              </>
            )}

            <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-center text-sm">
              <div className="rounded-xl border border-emerald-200 bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46] sm:text-sm">
                Ingin berjualan produk UMKM?{' '}
                <Link
                  to="/daftar-seller"
                  className="font-extrabold text-[#0B8A4B] underline hover:text-[#065F46]"
                >
                  Daftar Seller / Buka Toko
                </Link>
              </div>
              <p className="text-slate-600">
                Sudah punya akun?{' '}
                <Link
                  to={loginHref}
                  className="font-semibold text-green-700 hover:text-green-800 hover:underline"
                >
                  Masuk
                </Link>
              </p>
              <Link
                to="/"
                className="inline-block font-medium text-slate-500 hover:text-slate-800 hover:underline"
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
