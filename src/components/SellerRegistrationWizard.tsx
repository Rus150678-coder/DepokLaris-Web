import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  IdCard,
  Lock,
  MessageCircle,
  ShieldCheck,
  Store as StoreIcon,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { DEPOK_KECAMATAN, getErrorMessage, safeUrl } from '../lib/format';
import { isValidCoordPair, isWithinDepokBounds, type GeoCoords } from '../lib/geo';
import {
  applyKtpWatermark,
  isValidNik,
  maskNik,
  sanitizeNik,
  uploadKtpToPrivateBucket,
  validateKtpFile,
} from '../lib/ktp';
import {
  OTP_EXPIRY_SECONDS,
  OTP_LENGTH,
  OTP_RESEND_COOLDOWN_SECONDS,
  sendWhatsAppOtp,
  verifyWhatsAppOtp,
} from '../lib/otp';
import { supabase } from '../lib/supabase';
import { normalizeIndonesianMobileTo62 } from '../lib/whatsapp';
import { listCategories } from '../services/categories';
import { createStore } from '../services/stores';
import type { Category, Store } from '../types/database';
import { LocationPinPicker } from './LocationPinPicker';
import { SELLER_TOS_VERSION, SellerTermsConsent } from './SellerTermsConsent';

type WizardStep = 1 | 2 | 3 | 4;

interface SellerRegistrationWizardProps {
  onSuccess?: (store: Store) => void;
  standalone?: boolean;
}

const STEP_LABELS: Array<{ step: WizardStep; title: string }> = [
  { step: 1, title: 'S&K Toko' },
  { step: 2, title: 'KTP & OTP WA' },
  { step: 3, title: 'Profil Toko' },
  { step: 4, title: 'Konfirmasi' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatCountdown(seconds: number): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function SellerRegistrationWizard({
  onSuccess,
  standalone = false,
}: SellerRegistrationWizardProps) {
  const { user, profile, signUp, refreshStore } = useAuth();
  const { success, error: toastError } = useToast();

  const [step, setStep] = useState<WizardStep>(1);
  const [tosAcceptedAt, setTosAcceptedAt] = useState<string | null>(null);

  // Step 2: Owner Identity + Account (if guest)
  const [ownerName, setOwnerName] = useState(profile?.nama ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [nik, setNik] = useState('');

  // KTP Upload
  const [ktpFile, setKtpFile] = useState<File | null>(null);
  const [ktpPreviewUrl, setKtpPreviewUrl] = useState<string | null>(null);
  const [applyWatermark, setApplyWatermark] = useState(true);
  const [ktpError, setKtpError] = useState<string | null>(null);
  const ktpInputRef = useRef<HTMLInputElement>(null);

  // WhatsApp + OTP
  const [nomorWa, setNomorWa] = useState(profile?.nomor_wa ?? '');
  const [waError, setWaError] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpRemaining, setOtpRemaining] = useState(0);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [waVerifiedNumber, setWaVerifiedNumber] = useState<string | null>(null);
  const [waVerifiedAt, setWaVerifiedAt] = useState<string | null>(null);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Step 3: Store Details
  const [categories, setCategories] = useState<Category[]>([]);
  const [namaToko, setNamaToko] = useState('');
  const [kategoriUtama, setKategoriUtama] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kecamatan, setKecamatan] = useState(profile?.kecamatan ?? '');
  const [alamat, setAlamat] = useState(profile?.alamat ?? '');
  const [pinCoords, setPinCoords] = useState<GeoCoords | null>(() =>
    isValidCoordPair(profile?.latitude, profile?.longitude)
      ? { lat: profile!.latitude as number, lng: profile!.longitude as number }
      : null
  );
  const [pinError, setPinError] = useState<string | null>(null);
  const [jamBuka, setJamBuka] = useState('08:00');
  const [jamTutup, setJamTutup] = useState('20:00');
  const [bisaCod, setBisaCod] = useState(true);
  const [bisaAntarLokal, setBisaAntarLokal] = useState(true);
  const [logoUrl, setLogoUrl] = useState('');

  // Step 4: Review & Submit
  const [finalConfirm, setFinalConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedInfo, setCompletedInfo] = useState<{
    storeName: string;
    needsEmailConfirm: boolean;
    ktpBucketMissing: boolean;
    ktpWarning: string | null;
  } | null>(null);

  useEffect(() => {
    listCategories()
      .then((list) => setCategories(list))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (profile?.nama && !ownerName) setOwnerName(profile.nama);
    if (profile?.nomor_wa && !nomorWa) setNomorWa(profile.nomor_wa);
    if (profile?.kecamatan && !kecamatan) setKecamatan(profile.kecamatan);
    if (profile?.alamat && !alamat) setAlamat(profile.alamat);
    if (user?.email && !email) setEmail(user.email);
  }, [profile, user]);

  // Revoke object URL on change or unmount
  useEffect(() => {
    return () => {
      if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
    };
  }, [ktpPreviewUrl]);

  // OTP countdown & cooldown ticker
  useEffect(() => {
    if (!otpExpiresAt && otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      if (otpExpiresAt) {
        const left = Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000));
        setOtpRemaining(left);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpExpiresAt, otpCooldown]);

  const normalizedWa = normalizeIndonesianMobileTo62(nomorWa);
  const isWaVerified = Boolean(normalizedWa && waVerifiedNumber === normalizedWa);

  const handleWaChange = (val: string) => {
    setNomorWa(val);
    setWaError(null);
    const nextNormalized = normalizeIndonesianMobileTo62(val);
    if (waVerifiedNumber && nextNormalized !== waVerifiedNumber) {
      setWaVerifiedNumber(null);
      setWaVerifiedAt(null);
      setOtpSent(false);
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setOtpExpiresAt(null);
      setOtpRemaining(0);
      setOtpError(null);
    }
  };

  const handleKtpSelected = (file: File | null) => {
    if (!file) return;
    const err = validateKtpFile(file);
    if (err) {
      setKtpError(err);
      toastError('Foto KTP tidak valid', err);
      return;
    }
    setKtpError(null);
    if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
    setKtpFile(file);
    setKtpPreviewUrl(URL.createObjectURL(file));
  };

  const handleSendOtp = async () => {
    if (!normalizedWa) {
      setWaError('Nomor WhatsApp tidak valid');
      toastError(
        'Nomor WhatsApp tidak valid',
        'Masukkan nomor HP aktif Indonesia (contoh: 081234567890).'
      );
      return;
    }
    if (otpCooldown > 0 || otpSending) return;

    setOtpSending(true);
    setOtpError(null);
    setWaError(null);
    try {
      const result = await sendWhatsAppOtp(normalizedWa);
      if (result.ok) {
        setOtpSent(true);
        setOtpExpiresAt(result.expiresAt ?? Date.now() + OTP_EXPIRY_SECONDS * 1000);
        setOtpRemaining(OTP_EXPIRY_SECONDS);
        setOtpCooldown(OTP_RESEND_COOLDOWN_SECONDS);
        setOtpDigits(Array(OTP_LENGTH).fill(''));
        setWaVerifiedNumber(null);
        setWaVerifiedAt(null);
        success(
          'Kode OTP terkirim',
          `Kode verifikasi 6 digit telah dikirim ke WhatsApp +${normalizedWa}.`
        );
        window.setTimeout(() => otpInputRefs.current[0]?.focus(), 80);
      } else {
        const msg = result.error || 'Gagal mengirim kode OTP via WhatsApp.';
        setWaError(msg);
        toastError('Gagal mengirim OTP', msg);
      }
    } finally {
      setOtpSending(false);
    }
  };

  const verifyEnteredOtp = async (digitsArray: string[]) => {
    const code = digitsArray.join('');
    if (code.length < OTP_LENGTH || !normalizedWa || otpVerifying) return;
    if (!otpExpiresAt || Date.now() > otpExpiresAt) {
      setOtpError('Kode OTP sudah kedaluwarsa. Silakan kirim ulang kode baru.');
      return;
    }

    setOtpVerifying(true);
    setOtpError(null);
    try {
      const result = await verifyWhatsAppOtp(normalizedWa, code);
      if (result.ok) {
        setWaVerifiedNumber(normalizedWa);
        setWaVerifiedAt(new Date().toISOString());
        setOtpError(null);
        success('WhatsApp terverifikasi', `Nomor +${normalizedWa} berhasil diotorisasi.`);
      } else {
        const msg = result.error || 'Kode OTP tidak valid.';
        setOtpError(msg);
        toastError('Verifikasi OTP gagal', msg);
      }
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleOtpDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }
    const next = [...otpDigits];
    next[index] = clean.slice(-1);
    setOtpDigits(next);
    setOtpError(null);
    if (index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus();
    }
    if (next.every((d) => d.length === 1)) {
      verifyEnteredOtp(next);
    }
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i += 1) next[i] = pasted[i];
    setOtpDigits(next);
    setOtpError(null);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    otpInputRefs.current[focusIdx]?.focus();
    if (pasted.length === OTP_LENGTH) {
      verifyEnteredOtp(next);
    }
  };

  const validateStep2 = (): boolean => {
    if (ownerName.trim().length < 3) {
      toastError('Nama lengkap wajib diisi', 'Masukkan nama sesuai KTP (minimal 3 karakter).');
      return false;
    }
    if (!user) {
      if (!EMAIL_REGEX.test(email.trim())) {
        toastError('Email tidak valid', 'Masukkan alamat email aktif yang benar.');
        return false;
      }
      if (password.length < 6) {
        toastError('Password terlalu pendek', 'Password akun minimal 6 karakter.');
        return false;
      }
    }
    if (!isValidNik(nik)) {
      toastError('NIK tidak valid', 'NIK harus terdiri dari tepat 16 digit angka sesuai KTP.');
      return false;
    }
    if (!ktpFile) {
      setKtpError('Foto e-KTP asli wajib diunggah.');
      toastError('Foto KTP wajib diunggah', 'Unggah foto e-KTP jelas untuk verifikasi penjual.');
      return false;
    }
    if (!normalizedWa) {
      setWaError('Nomor WhatsApp tidak valid');
      toastError('Nomor WhatsApp tidak valid', 'Masukkan nomor HP aktif Indonesia.');
      return false;
    }
    if (!isWaVerified) {
      setOtpError('Otorisasi OTP WhatsApp wajib diselesaikan.');
      toastError('OTP WhatsApp belum terverifikasi', 'Kirim dan masukkan kode OTP 6 digit terlebih dahulu.');
      return false;
    }
    return true;
  };

  const validateStep3 = (): boolean => {
    if (namaToko.trim().length < 3) {
      toastError('Nama toko minimal 3 karakter', 'Masukkan nama toko UMKM yang jelas.');
      return false;
    }
    if (deskripsi.trim().length < 10) {
      toastError('Deskripsi toko terlalu singkat', 'Tuliskan deskripsi minimal 10 karakter.');
      return false;
    }
    if (!kecamatan.trim()) {
      toastError('Kecamatan wajib dipilih', 'Pilih salah satu kecamatan di Kota Depok.');
      return false;
    }
    if (alamat.trim().length < 10) {
      toastError('Alamat lengkap wajib diisi', 'Masukkan nama jalan, nomor, RT/RW, dan kelurahan.');
      return false;
    }
    if (!pinCoords) {
      setPinError('Tandai titik lokasi toko Anda di peta.');
      toastError('Lokasi toko wajib ditandai', 'Gunakan GPS atau geser pin ke lokasi toko Anda.');
      return false;
    }
    if (!isWithinDepokBounds(pinCoords.lat, pinCoords.lng)) {
      setPinError('Lokasi di luar wilayah Depok');
      toastError('Lokasi di luar wilayah Depok', 'Pastikan pin toko berada di area Kota Depok.');
      return false;
    }
    setPinError(null);

    const trimmedLogo = logoUrl.trim();
    if (trimmedLogo && !safeUrl(trimmedLogo)) {
      toastError('URL logo tidak valid', 'Gunakan tautan yang diawali http:// atau https://.');
      return false;
    }
    return true;
  };

  const handleFinalSubmit = async () => {
    if (!finalConfirm) {
      toastError('Persetujuan akhir wajib', 'Centang pernyataan kebenaran data terlebih dahulu.');
      return;
    }
    if (!validateStep2() || !validateStep3() || !normalizedWa || !pinCoords || !ktpFile) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    let activeUserId = user?.id ?? null;
    let needsEmailConfirm = false;
    let ktpPath: string | null = null;
    let ktpBucketMissing = false;
    let ktpWarning: string | null = null;

    try {
      // 1. Register new Supabase Auth account if visitor is not logged in
      if (!activeUserId) {
        const res = await signUp({
          nama: ownerName.trim(),
          email: email.trim(),
          password,
          no_wa: normalizedWa,
          kecamatan: kecamatan.trim(),
          alamat: alamat.trim(),
          alamat_detail: alamat.trim(),
          latitude: pinCoords.lat,
          longitude: pinCoords.lng,
        });
        activeUserId = res.user.id;
        needsEmailConfirm = res.needsEmailConfirmation;
      }

      // 2. Prepare watermarked KTP file & upload strictly to private `seller-ktp` bucket
      if (!needsEmailConfirm && activeUserId) {
        const fileToUpload = applyWatermark
          ? await applyKtpWatermark(ktpFile).catch(() => ktpFile)
          : ktpFile;

        const uploadRes = await uploadKtpToPrivateBucket(fileToUpload, activeUserId);
        ktpPath = uploadRes.path;
        ktpBucketMissing = uploadRes.bucketMissing;
        if (!uploadRes.path && uploadRes.errorMessage) {
          ktpWarning = uploadRes.errorMessage;
        }
      }

      const acceptedTimestamp = tosAcceptedAt || new Date().toISOString();
      const verifiedTimestamp = waVerifiedAt || new Date().toISOString();
      const nikLast4 = sanitizeNik(nik).slice(-4);

      // 3. Save non-sensitive verification metadata in Supabase Auth user_metadata
      // (Never stores raw 16-digit NIK or raw OTP code!)
      if (!needsEmailConfirm) {
        await supabase.auth
          .updateUser({
            data: {
              seller_tos_version: SELLER_TOS_VERSION,
              seller_tos_accepted_at: acceptedTimestamp,
              seller_wa_verified: true,
              seller_wa_verified_at: verifiedTimestamp,
              seller_nik_last4: nikLast4,
              seller_ktp_path: ktpPath,
              seller_main_category: kategoriUtama || null,
            },
          })
          .catch(() => {});
      }

      // 4. Create the store record (`verification_status` defaulted safely by DB to 'pending')
      let createdStore: Store | null = null;
      if (!needsEmailConfirm && activeUserId) {
        const fullDeskripsi = kategoriUtama
          ? `${deskripsi.trim()}\n[Kategori Utama: ${kategoriUtama}]`
          : deskripsi.trim();

        createdStore = await createStore({
          owner_id: activeUserId,
          nama_toko: namaToko.trim(),
          deskripsi: fullDeskripsi,
          kecamatan: kecamatan.trim(),
          alamat: alamat.trim(),
          nomor_wa: normalizedWa,
          logo_url: logoUrl.trim() ? safeUrl(logoUrl.trim()) : null,
          jam_buka: jamBuka.trim() || null,
          jam_tutup: jamTutup.trim() || null,
          bisa_cod: bisaCod,
          bisa_antar_lokal: bisaAntarLokal,
          status: 'aktif',
          latitude: pinCoords.lat,
          longitude: pinCoords.lng,
          nik_last4: nikLast4,
          ktp_path: ktpPath,
          wa_verified_at: verifiedTimestamp,
          tos_version: SELLER_TOS_VERSION,
        });

        await refreshStore();
        try {
          localStorage.setItem(
            `depoklaris_seller_tos_${activeUserId}`,
            JSON.stringify({
              accepted: true,
              version: SELLER_TOS_VERSION,
              acceptedAt: acceptedTimestamp,
            })
          );
        } catch {
          // Ignore storage error
        }
      }

      setCompletedInfo({
        storeName: namaToko.trim(),
        needsEmailConfirm,
        ktpBucketMissing,
        ktpWarning,
      });

      success(
        needsEmailConfirm ? 'Cek email konfirmasi Anda' : 'Pendaftaran toko terkirim!',
        needsEmailConfirm
          ? 'Konfirmasi email untuk mengaktifkan akun dan melanjutkan verifikasi toko.'
          : 'Tim Admin DepokLaris akan meninjau data dan verifikasi toko Anda.'
      );

      if (createdStore && onSuccess && !ktpBucketMissing) {
        onSuccess(createdStore);
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setSubmitError(msg);
      toastError('Gagal mengirim pendaftaran', msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (completedInfo) {
    return (
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl bg-white p-8 text-center shadow-[0_12px_36px_rgba(11,138,75,0.1)]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-2xl font-extrabold text-[#17231C]">
          {completedInfo.needsEmailConfirm
            ? 'Konfirmasi Email Terlebih Dahulu'
            : 'Pendaftaran Toko Berhasil Dikirim'}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#5B6B62]">
          {completedInfo.needsEmailConfirm ? (
            <>
              Akun calon penjual untuk toko <strong>{completedInfo.storeName}</strong> telah dibuat.
              Silakan buka tautan konfirmasi pada email <strong>{email}</strong>, lalu masuk ke
              Konsol Penjual untuk menyelesaikan pengajuan toko Anda.
            </>
          ) : (
            <>
              Pengajuan toko <strong>{completedInfo.storeName}</strong> kini berstatus{' '}
              <strong className="text-amber-700">Menunggu Verifikasi Admin</strong>. Produk toko
              Anda akan tampil di katalog pembeli setelah disetujui oleh Admin DepokLaris.
            </>
          )}
        </p>

        {completedInfo.ktpWarning && (
          <div className="mx-auto mt-5 max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left text-xs leading-relaxed text-amber-900">
            <p className="font-bold">Catatan Penyimpanan Foto KTP:</p>
            <p className="mt-1">{completedInfo.ktpWarning}</p>
            {completedInfo.ktpBucketMissing && (
              <p className="mt-1.5 text-amber-800">
                Demi keamanan data pribadi, foto KTP tidak disimpan ke bucket publik. Setelah Admin
                membuat bucket privat <code className="font-mono font-bold">seller-ktp</code> di
                Supabase Storage, foto KTP dapat diunggah langsung.
              </p>
            )}
          </div>
        )}

        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/seller"
            className="inline-flex h-11 items-center justify-center rounded-full bg-[#0B8A4B] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#065F46]"
          >
            Buka Konsol Penjual
          </Link>
          <Link
            to="/"
            className="inline-flex h-11 items-center justify-center rounded-full border border-[#DDE6E0] bg-white px-6 text-sm font-semibold text-[#17231C] transition-colors hover:bg-[#ECFDF5]"
          >
            Kembali ke Belanja
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={standalone ? 'mx-auto max-w-3xl space-y-6' : 'max-w-3xl space-y-6'}>
      {/* Stepper Header */}
      <nav
        aria-label="Tahapan pendaftaran seller"
        className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.05)] sm:p-5"
      >
        <ol className="grid grid-cols-4 gap-2 sm:gap-3">
          {STEP_LABELS.map((item) => {
            const done = step > item.step;
            const current = step === item.step;
            return (
              <li key={item.step} className="flex flex-col items-center gap-1.5 text-center">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold transition-colors sm:h-9 sm:w-9 sm:text-sm ${
                    done
                      ? 'bg-[#0B8A4B] text-white'
                      : current
                        ? 'bg-[#F59E0B] text-[#17231C] ring-4 ring-[#F59E0B]/20'
                        : 'bg-[#EEF4F0] text-[#5B6B62]'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" /> : item.step}
                </span>
                <span
                  className={`text-[11px] font-bold leading-tight sm:text-xs ${
                    current ? 'text-[#065F46]' : done ? 'text-[#0B8A4B]' : 'text-[#5B6B62]'
                  }`}
                >
                  {item.title}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* STEP 1: Syarat & Ketentuan */}
      {step === 1 && (
        <SellerTermsConsent
          onAccept={() => {
            setTosAcceptedAt(new Date().toISOString());
            setStep(2);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* STEP 2: Data Pemilik, Foto KTP & Otorisasi OTP WhatsApp */}
      {step === 2 && (
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]">
          <div className="border-b border-slate-100 bg-gradient-to-r from-[#065F46] to-[#0B8A4B] px-6 py-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Langkah 2 dari 4 · Verifikasi Identitas
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold">Data Pemilik, Foto KTP &amp; OTP WhatsApp</h2>
            <p className="mt-1 text-xs text-emerald-50/90 sm:text-sm">
              Data identitas dan verifikasi OTP diperlukan untuk melindungi pembeli dan menjaga
              kepercayaan di DepokLaris.
            </p>
          </div>

          <div className="space-y-6 p-6">
            {/* Guest Account Signup Notice */}
            {!user && (
              <div className="space-y-4 rounded-2xl border border-[#DDE6E0] bg-[#F4F7F5] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#17231C]">Akun Seller Baru</h3>
                  <Link
                    to="/login?returnTo=/daftar-seller"
                    className="text-xs font-bold text-[#0B8A4B] hover:underline"
                  >
                    Sudah punya akun? Masuk di sini
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="seller-email"
                      className="mb-1.5 block text-xs font-bold text-[#17231C]"
                    >
                      Email Aktif <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="seller-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pemilik@toko.id"
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="seller-password"
                      className="mb-1.5 block text-xs font-bold text-[#17231C]"
                    >
                      Kata Sandi Akun <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="seller-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-3 pr-10 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5B6B62] hover:text-[#17231C]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Nama & NIK */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="seller-owner-name"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  Nama Lengkap Sesuai KTP <span className="text-red-600">*</span>
                </label>
                <input
                  id="seller-owner-name"
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="seller-nik"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  NIK (16 Digit KTP) <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <IdCard
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6B62]"
                    aria-hidden="true"
                  />
                  <input
                    id="seller-nik"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={16}
                    value={nik}
                    onChange={(e) => setNik(sanitizeNik(e.target.value))}
                    placeholder="3276xxxxxxxxxxxx"
                    className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3 font-mono text-sm tracking-wide text-[#17231C] focus:outline-none focus:ring-2 ${
                      nik.length > 0 && !isValidNik(nik)
                        ? 'border-amber-400 focus:border-amber-500 focus:ring-amber-100'
                        : isValidNik(nik)
                          ? 'border-[#0B8A4B] focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/20'
                          : 'border-slate-300 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/20'
                    }`}
                  />
                </div>
                <p
                  className={`mt-1 text-xs tabular-nums ${
                    isValidNik(nik) ? 'font-semibold text-[#0B8A4B]' : 'text-[#5B6B62]'
                  }`}
                >
                  {isValidNik(nik)
                    ? '✓ Format NIK 16 digit valid (hanya 4 digit akhir disimpan)'
                    : `${nik.length}/16 digit angka`}
                </p>
              </div>
            </div>

            {/* KTP Upload Section */}
            <div className="space-y-3 rounded-2xl border border-[#DDE6E0] bg-[#F4F7F5]/70 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#17231C]">
                    <Camera className="h-4 w-4 text-[#0B8A4B]" aria-hidden="true" />
                    <span>
                      Foto e-KTP Asli Pemilik <span className="text-red-600">*</span>
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs text-[#5B6B62]">
                    Pastikan seluruh bagian KTP terlihat jelas, tidak buram, dan tidak terpotong.
                    Format JPG/PNG/WebP maksimal 5 MB.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#065F46]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Privat &amp; Terlindungi UU PDP</span>
                </span>
              </div>

              <input
                ref={ktpInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={(e) => handleKtpSelected(e.target.files?.[0] ?? null)}
                className="sr-only"
              />

              {ktpPreviewUrl ? (
                <div className="space-y-3">
                  <div className="relative overflow-hidden rounded-xl border border-[#DDE6E0] bg-white">
                    <img
                      src={ktpPreviewUrl}
                      alt="Pratinjau foto e-KTP"
                      className="max-h-64 w-full object-contain"
                    />
                    {applyWatermark && (
                      <div
                        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
                        aria-hidden="true"
                      >
                        <span className="-rotate-12 select-none rounded-lg border-2 border-emerald-700/30 bg-white/30 px-4 py-1.5 text-sm font-extrabold tracking-widest text-[#065F46]/65 sm:text-lg">
                          VERIFIKASI DEPOKLARIS
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#17231C]">
                      <input
                        type="checkbox"
                        checked={applyWatermark}
                        onChange={(e) => setApplyWatermark(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#0B8A4B]"
                      />
                      <span>Tambahkan watermark keamanan otomatis</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => ktpInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDE6E0] bg-white px-4 text-xs font-bold text-[#065F46] hover:bg-[#ECFDF5]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Ganti Foto KTP</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => ktpInputRef.current?.click()}
                  className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-white px-4 py-8 text-center transition-colors hover:border-[#0B8A4B] hover:bg-[#ECFDF5]/40 ${
                    ktpError ? 'border-red-400' : 'border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#17231C]">
                      Klik untuk Unggah / Ambil Foto e-KTP
                    </p>
                    <p className="mt-0.5 text-xs text-[#5B6B62]">JPG, PNG, atau WebP (maks. 5 MB)</p>
                  </div>
                </button>
              )}

              {ktpError && (
                <p role="alert" className="text-xs font-semibold text-red-600">
                  {ktpError}
                </p>
              )}
            </div>

            {/* WhatsApp + OTP Authorization Section */}
            <div className="space-y-4 rounded-2xl border border-[#DDE6E0] bg-white p-4 sm:p-5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#17231C]">
                  <MessageCircle className="h-4 w-4 text-[#0B8A4B]" aria-hidden="true" />
                  <span>
                    Nomor WhatsApp Aktif &amp; Otorisasi OTP <span className="text-red-600">*</span>
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-[#5B6B62]">
                  Nomor ini wajib aktif karena semua pesanan pembeli akan masuk ke WhatsApp Anda.
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="flex-1">
                  <input
                    id="seller-wa-otp"
                    type="tel"
                    required
                    value={nomorWa}
                    onChange={(e) => handleWaChange(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    aria-label="Nomor WhatsApp aktif"
                    className={`h-11 w-full rounded-xl border bg-white px-3.5 font-mono text-sm text-[#17231C] placeholder:font-sans focus:outline-none focus:ring-2 ${
                      waError
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : isWaVerified
                          ? 'border-[#0B8A4B] bg-[#ECFDF5]/40 focus:ring-[#0B8A4B]/20'
                          : 'border-slate-300 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/20'
                    }`}
                  />
                  {waError && (
                    <p role="alert" className="mt-1 text-xs font-semibold text-red-600">
                      {waError}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpSending || otpCooldown > 0 || !normalizedWa || isWaVerified}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0B8A4B] px-5 text-sm font-bold text-white transition-colors hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isWaVerified ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Terverifikasi</span>
                    </>
                  ) : otpSending ? (
                    <span>Mengirim...</span>
                  ) : otpCooldown > 0 ? (
                    <span className="tabular-nums">Kirim Ulang ({otpCooldown}d)</span>
                  ) : (
                    <span>{otpSent ? 'Kirim Ulang Kode' : 'Kirim Kode via WhatsApp'}</span>
                  )}
                </button>
              </div>

              {isWaVerified && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#ECFDF5] px-4 py-2.5 text-xs font-bold text-[#065F46]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
                  <span>Nomor WhatsApp +{waVerifiedNumber} berhasil diotorisasi via OTP.</span>
                </div>
              )}

              {/* OTP Input Panel */}
              {otpSent && !isWaVerified && (
                <div className="space-y-4 rounded-xl border border-[#DDE6E0] bg-[#F4F7F5] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#17231C]">
                      Masukkan 6 Digit Kode OTP dari WhatsApp Anda
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#5B6B62] tabular-nums">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {otpRemaining > 0 ? formatCountdown(otpRemaining) : 'Kedaluwarsa'}
                    </span>
                  </div>

                  <p className="text-xs text-[#5B6B62]">
                    Kode verifikasi dikirim ke WhatsApp{' '}
                    <span className="font-mono font-semibold text-[#17231C]">+{normalizedWa}</span>.
                    Jangan bagikan kode ini kepada siapa pun.
                  </p>

                  <div className="flex items-center justify-center gap-2 sm:gap-3">
                    {otpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        disabled={otpVerifying}
                        value={digit}
                        onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onPaste={handleOtpPaste}
                        aria-label={`Digit OTP ${idx + 1}`}
                        className="h-12 w-10 rounded-xl border border-slate-300 bg-white text-center font-mono text-lg font-extrabold text-[#17231C] shadow-sm focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20 disabled:opacity-60 sm:h-14 sm:w-12"
                      />
                    ))}
                  </div>

                  {otpError && (
                    <p role="alert" className="text-center text-xs font-semibold text-red-600">
                      {otpError}
                    </p>
                  )}

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => void verifyEnteredOtp(otpDigits)}
                      disabled={
                        otpVerifying || otpDigits.some((d) => !d) || otpRemaining === 0
                      }
                      className="inline-flex h-9 items-center rounded-full bg-[#065F46] px-5 text-xs font-bold text-white transition-colors hover:bg-[#0B8A4B] disabled:opacity-40"
                    >
                      {otpVerifying ? 'Memverifikasi...' : 'Verifikasi Kode OTP'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2 Nav */}
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#DDE6E0] bg-white px-5 text-sm font-semibold text-[#5B6B62] hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep2()) {
                    setStep(3);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0B8A4B] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#065F46]"
              >
                <span>Lanjut ke Profil Toko</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Profil Toko & Lokasi GPS */}
      {step === 3 && (
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]">
          <div className="border-b border-slate-100 bg-gradient-to-r from-[#065F46] to-[#0B8A4B] px-6 py-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Langkah 3 dari 4 · Profil Toko UMKM
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold">Informasi &amp; Lokasi Toko di Depok</h2>
            <p className="mt-1 text-xs text-emerald-50/90 sm:text-sm">
              Pin lokasi toko digunakan untuk menghitung jarak dan ongkos kirim otomatis bagi
              pembeli.
            </p>
          </div>

          <div className="space-y-4 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-store-name"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  Nama Toko <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-store-name"
                  type="text"
                  required
                  maxLength={60}
                  value={namaToko}
                  onChange={(e) => setNamaToko(e.target.value)}
                  placeholder="Contoh: Dapur Segar Sawangan"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-store-category"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  Kategori Utama Usaha
                </label>
                <select
                  id="reg-store-category"
                  value={kategoriUtama}
                  onChange={(e) => setKategoriUtama(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                >
                  <option value="">Pilih Kategori Utama</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.nama}>
                      {cat.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-store-desc"
                className="mb-1.5 block text-sm font-semibold text-[#17231C]"
              >
                Deskripsi Singkat Toko <span className="text-red-600">*</span>
              </label>
              <textarea
                id="reg-store-desc"
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Ceritakan produk unggulan, jam pengantaran, atau keunggulan toko Anda (min. 10 karakter)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-store-kec"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  Kecamatan (Kota Depok) <span className="text-red-600">*</span>
                </label>
                <select
                  id="reg-store-kec"
                  value={kecamatan}
                  onChange={(e) => setKecamatan(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                >
                  <option value="">Pilih Kecamatan</option>
                  {DEPOK_KECAMATAN.map((kec) => (
                    <option key={kec} value={kec}>
                      {kec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reg-store-logo"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  URL Logo Toko (Opsional)
                </label>
                <input
                  id="reg-store-logo"
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-store-addr"
                className="mb-1.5 block text-sm font-semibold text-[#17231C]"
              >
                Alamat Lengkap Toko <span className="text-red-600">*</span>
              </label>
              <textarea
                id="reg-store-addr"
                rows={2}
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Nama jalan, nomor, RT/RW, kelurahan"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>

            <LocationPinPicker
              label="Titik Lokasi GPS Toko (Wajib area Kota Depok)"
              value={pinCoords}
              onChange={(coords) => {
                setPinCoords(coords);
                setPinError(null);
              }}
              error={pinError}
              heightClass="h-64"
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-store-open"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  Jam Buka
                </label>
                <input
                  id="reg-store-open"
                  type="time"
                  value={jamBuka}
                  onChange={(e) => setJamBuka(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-store-close"
                  className="mb-1.5 block text-sm font-semibold text-[#17231C]"
                >
                  Jam Tutup
                </label>
                <input
                  id="reg-store-close"
                  type="time"
                  value={jamTutup}
                  onChange={(e) => setJamTutup(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-[#17231C] focus:border-[#0B8A4B] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#DDE6E0] bg-[#F4F7F5]/70 p-4">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#17231C]">Terima Bayar di Tempat (COD)</p>
                  <p className="text-xs text-[#5B6B62]">Pembeli bisa membayar tunai saat barang tiba.</p>
                </div>
                <input
                  type="checkbox"
                  checked={bisaCod}
                  onChange={(e) => setBisaCod(e.target.checked)}
                  className="h-4 w-4 accent-[#0B8A4B]"
                />
              </label>

              <div className="border-t border-[#DDE6E0] pt-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#17231C]">
                      Antar Lokal / Same Day Depok
                    </p>
                    <p className="text-xs text-[#5B6B62]">
                      Tersedia pengantaran cepat oleh kurir toko di area sekitar.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={bisaAntarLokal}
                    onChange={(e) => setBisaAntarLokal(e.target.checked)}
                    className="h-4 w-4 accent-[#0B8A4B]"
                  />
                </label>
              </div>
            </div>

            {/* Step 3 Nav */}
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#DDE6E0] bg-white px-5 text-sm font-semibold text-[#5B6B62] hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep3()) {
                    setStep(4);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0B8A4B] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#065F46]"
              >
                <span>Tinjau &amp; Konfirmasi</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Review & Submit */}
      {step === 4 && (
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]">
          <div className="border-b border-slate-100 bg-gradient-to-r from-[#065F46] to-[#0B8A4B] px-6 py-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Langkah 4 dari 4 · Tinjau Data
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold">Konfirmasi Pendaftaran Toko</h2>
            <p className="mt-1 text-xs text-emerald-50/90 sm:text-sm">
              Periksa kembali seluruh data pemilik, verifikasi OTP WhatsApp, dan lokasi toko Anda
              sebelum mengirim pengajuan.
            </p>
          </div>

          <div className="space-y-5 p-6">
            {/* Summary Grid */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2.5 rounded-2xl bg-[#F4F7F5] p-4 text-xs sm:text-sm">
                <p className="flex items-center gap-1.5 font-bold text-[#065F46]">
                  <FileCheck2 className="h-4 w-4 text-[#0B8A4B]" />
                  <span>Identitas &amp; Otorisasi</span>
                </p>
                <dl className="space-y-1.5 text-[#17231C]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">S&amp;K Mitra</dt>
                    <dd className="font-bold text-[#0B8A4B]">Disetujui (v{SELLER_TOS_VERSION})</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">Nama KTP</dt>
                    <dd className="font-semibold text-right">{ownerName}</dd>
                  </div>
                  {!user && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5B6B62]">Email Akun</dt>
                      <dd className="truncate font-semibold">{email}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">NIK</dt>
                    <dd className="font-mono font-semibold">{maskNik(nik)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">WhatsApp OTP</dt>
                    <dd className="font-mono font-bold text-[#0B8A4B]">+{waVerifiedNumber} ✓</dd>
                  </div>
                </dl>
                {ktpPreviewUrl && (
                  <div className="flex items-center gap-3 rounded-xl border border-[#DDE6E0] bg-white p-2">
                    <img
                      src={ktpPreviewUrl}
                      alt="Thumbnail KTP"
                      className="h-12 w-20 rounded-lg object-cover"
                    />
                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-[#065F46]">Foto e-KTP siap diunggah</p>
                      <p className="text-[#5B6B62]">
                        {applyWatermark ? 'Dengan watermark keamanan' : 'Tanpa watermark tambahan'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 rounded-2xl bg-[#F4F7F5] p-4 text-xs sm:text-sm">
                <p className="flex items-center gap-1.5 font-bold text-[#065F46]">
                  <StoreIcon className="h-4 w-4 text-[#0B8A4B]" />
                  <span>Profil &amp; Lokasi Toko</span>
                </p>
                <dl className="space-y-1.5 text-[#17231C]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">Nama Toko</dt>
                    <dd className="font-bold text-right">{namaToko}</dd>
                  </div>
                  {kategoriUtama && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5B6B62]">Kategori</dt>
                      <dd className="font-semibold">{kategoriUtama}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">Kecamatan</dt>
                    <dd className="font-semibold">{kecamatan}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">Jam Buka</dt>
                    <dd className="font-mono font-semibold">
                      {jamBuka} – {jamTutup}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5B6B62]">Layanan</dt>
                    <dd className="font-semibold text-right">
                      {[bisaCod ? 'COD' : null, bisaAntarLokal ? 'Antar Lokal' : null]
                        .filter(Boolean)
                        .join(' · ') || '-'}
                    </dd>
                  </div>
                  {pinCoords && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5B6B62]">Koordinat</dt>
                      <dd className="font-mono text-[11px] font-semibold">
                        {pinCoords.lat.toFixed(5)}, {pinCoords.lng.toFixed(5)}
                      </dd>
                    </div>
                  )}
                </dl>
                <p className="rounded-xl bg-white px-3 py-2 text-xs text-[#5B6B62]">{alamat}</p>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#DDE6E0] bg-white p-4 text-xs leading-relaxed text-[#17231C] sm:text-sm">
              <input
                type="checkbox"
                checked={finalConfirm}
                onChange={(e) => setFinalConfirm(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0B8A4B]"
              />
              <span>
                Saya menyatakan seluruh data pendaftaran, foto e-KTP asli, dan otorisasi nomor
                WhatsApp di atas adalah benar serta bersedia menunggu proses verifikasi Admin
                DepokLaris.
              </span>
            </label>

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
              >
                {submitError}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStep(3)}
                disabled={submitting}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#DDE6E0] bg-white px-5 text-sm font-semibold text-[#5B6B62] hover:bg-slate-50 disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={!finalConfirm || submitting}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0B8A4B] px-7 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{submitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran Toko'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
