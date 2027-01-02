import { useEffect, useState, type FormEvent } from 'react';
import { FileText, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { LocationPinPicker } from '../../components/LocationPinPicker';
import { Modal } from '../../components/Modal';
import {
  SELLER_TERMS_SECTIONS,
  SELLER_TOS_VERSION,
} from '../../components/SellerTermsConsent';
import { SellerRegistrationWizard } from '../../components/SellerRegistrationWizard';
import { VerificationStatusText } from '../../components/StatusText';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { DEPOK_KECAMATAN, getErrorMessage, safeUrl } from '../../lib/format';
import { isValidCoordPair, isWithinDepokBounds, type GeoCoords } from '../../lib/geo';
import { supabase } from '../../lib/supabase';
import { normalizeIndonesianMobileTo62 } from '../../lib/whatsapp';
import {
  createStore,
  deleteStore,
  getStoreByOwner,
  getStoreLocation,
  updateStore,
} from '../../services/stores';
import type { Store } from '../../types/database';
import { SELLER_NAV_ITEMS } from './sellerNav';

export function SellerStorePage() {
  const { user, refreshStore } = useAuth();
  const { success, error: toastError } = useToast();

  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [namaToko, setNamaToko] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [nomorWa, setNomorWa] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [jamBuka, setJamBuka] = useState('');
  const [jamTutup, setJamTutup] = useState('');
  const [bisaCod, setBisaCod] = useState(true);
  const [bisaAntarLokal, setBisaAntarLokal] = useState(true);
  const [status, setStatus] = useState('aktif');
  const [waError, setWaError] = useState<string | null>(null);
  const [pinCoords, setPinCoords] = useState<GeoCoords | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const tosStorageKey = user ? `depoklaris_seller_tos_${user.id}` : null;

  const applyStore = (s: Store | null, loc?: { latitude: number | null; longitude: number | null } | null) => {
    setStore(s);
    setNamaToko(s?.nama_toko ?? '');
    setDeskripsi(s?.deskripsi ?? '');
    setKecamatan(s?.kecamatan ?? '');
    setAlamat(s?.alamat ?? '');
    setNomorWa(s?.nomor_wa ?? '');
    setLogoUrl(s?.logo_url ?? '');
    setJamBuka(s?.jam_buka ?? '');
    setJamTutup(s?.jam_tutup ?? '');
    setBisaCod(s?.bisa_cod ?? true);
    setBisaAntarLokal(s?.bisa_antar_lokal ?? false);
    setStatus(s?.status ?? 'aktif');
    const lat = loc?.latitude ?? s?.latitude;
    const lng = loc?.longitude ?? s?.longitude;
    if (isValidCoordPair(lat, lng)) {
      setPinCoords({ lat: lat as number, lng: lng as number });
    } else if (!s) {
      setPinCoords(null);
    }
  };

  const loadStore = async (ownerId: string) => {
    setLoading(true);
    setFetchError(null);
    try {
      const own = await getStoreByOwner(ownerId);
      const loc = own ? await getStoreLocation(own.id) : null;
      applyStore(own, loc);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat data toko', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadStore(user.id);
  }, [user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!namaToko.trim()) {
      toastError('Nama toko wajib diisi', 'Masukkan nama toko UMKM Anda.');
      return;
    }

    const normalizedWa = normalizeIndonesianMobileTo62(nomorWa);
    if (!normalizedWa) {
      setWaError('Nomor WhatsApp tidak valid');
      toastError('Nomor WhatsApp tidak valid', 'Gunakan nomor HP Indonesia aktif (contoh: 081234567890).');
      return;
    }
    setWaError(null);

    if (!pinCoords) {
      setPinError('Tandai titik lokasi toko Anda di peta.');
      toastError('Lokasi toko wajib ditandai', 'Gunakan GPS atau geser pin ke lokasi toko Anda.');
      return;
    }
    if (!isWithinDepokBounds(pinCoords.lat, pinCoords.lng)) {
      setPinError('Lokasi di luar wilayah Depok');
      toastError('Lokasi di luar wilayah Depok', 'Pastikan titik pin berada di area Kota Depok.');
      return;
    }
    setPinError(null);

    const trimmedLogo = logoUrl.trim();
    const validLogo = trimmedLogo ? safeUrl(trimmedLogo) : null;
    if (trimmedLogo && !validLogo) {
      toastError('URL logo tidak valid', 'Gunakan tautan http:// atau https://.');
      return;
    }

    setSaving(true);
    try {
      if (store) {
        // Never sends verification_status or owner_id
        const updated = await updateStore(store.id, {
          nama_toko: namaToko.trim(),
          deskripsi: deskripsi.trim() || null,
          kecamatan: kecamatan.trim() || null,
          alamat: alamat.trim() || null,
          nomor_wa: normalizedWa,
          logo_url: validLogo,
          jam_buka: jamBuka.trim() || null,
          jam_tutup: jamTutup.trim() || null,
          bisa_cod: bisaCod,
          bisa_antar_lokal: bisaAntarLokal,
          status: status.trim() || 'aktif',
          latitude: pinCoords.lat,
          longitude: pinCoords.lng,
        });
        applyStore(updated, { latitude: pinCoords.lat, longitude: pinCoords.lng });
        await refreshStore();
        success('Toko diperbarui', 'Perubahan profil toko berhasil disimpan.');
      } else {
        const created = await createStore({
          owner_id: user.id,
          nama_toko: namaToko.trim(),
          deskripsi: deskripsi.trim() || null,
          kecamatan: kecamatan.trim() || null,
          alamat: alamat.trim() || null,
          nomor_wa: normalizedWa,
          logo_url: validLogo,
          jam_buka: jamBuka.trim() || null,
          jam_tutup: jamTutup.trim() || null,
          bisa_cod: bisaCod,
          bisa_antar_lokal: bisaAntarLokal,
          status: status.trim() || 'aktif',
          latitude: pinCoords.lat,
          longitude: pinCoords.lng,
        });
        applyStore(created, { latitude: pinCoords.lat, longitude: pinCoords.lng });
        await refreshStore();
        success('Toko berhasil dibuat', 'Sekarang Anda dapat menambahkan produk.');
      }
    } catch (err) {
      toastError('Gagal menyimpan toko', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!store) return;
    setDeleting(true);
    try {
      await deleteStore(store.id);
      applyStore(null);
      if (tosStorageKey) {
        try {
          localStorage.removeItem(tosStorageKey);
        } catch {
          // Ignore storage errors
        }
      }
      supabase.auth
        .updateUser({ data: { seller_tos_version: null, seller_tos_accepted_at: null } })
        .catch(() => {});
      await refreshStore();
      setConfirmDeleteOpen(false);
      success('Toko dihapus', 'Profil toko Anda telah dihapus.');
    } catch (err) {
      toastError('Gagal menghapus toko', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ConsoleLayout
      consoleTitle="Konsol Penjual"
      pageTitle="Toko Saya"
      pageSubtitle={
        store
          ? 'Perbarui informasi dan operasional toko Anda'
          : 'Daftarkan toko UMKM Anda di DepokLaris'
      }
      navItems={SELLER_NAV_ITEMS}
    >
      {loading ? (
        <div className="h-96 max-w-2xl animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat data toko"
          description={fetchError}
          action={
            user ? (
              <button
                type="button"
                onClick={() => loadStore(user.id)}
                className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
              >
                Coba Lagi
              </button>
            ) : undefined
          }
        />
      ) : !store ? (
        <SellerRegistrationWizard
          onSuccess={(created) => {
            applyStore(created, {
              latitude: created.latitude ?? null,
              longitude: created.longitude ?? null,
            });
          }}
        />
      ) : (
        <div className="max-w-2xl rounded-2xl bg-white p-6 shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
          <div className="mb-6 flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">
                {store ? 'Profil Toko' : 'Buat Toko Baru'}
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Informasi ini ditampilkan kepada pembeli pada halaman detail produk.
              </p>
              {store && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                  <span>Status Verifikasi:</span>
                  <VerificationStatusText status={store.verification_status} />
                  {store.verification_status === 'pending' && (
                    <span className="text-[#64748B]">
                      · Produk tampil di katalog setelah disetujui admin.
                    </span>
                  )}
                </div>
              )}
            </div>
            {store && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors duration-200 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Toko</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="store-nama" className="mb-1.5 block text-sm font-medium text-slate-700">
                Nama Toko
              </label>
              <input
                id="store-nama"
                type="text"
                required
                value={namaToko}
                onChange={(e) => setNamaToko(e.target.value)}
                placeholder="Contoh: Dapur Mama Depok"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
              />
            </div>

            <div>
              <label htmlFor="store-deskripsi" className="mb-1.5 block text-sm font-medium text-slate-700">
                Deskripsi Toko
              </label>
              <textarea
                id="store-deskripsi"
                rows={2}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Ceritakan produk unggulan toko Anda"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="store-kecamatan" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Kecamatan
                </label>
                <select
                  id="store-kecamatan"
                  value={kecamatan}
                  onChange={(e) => setKecamatan(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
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
                <label htmlFor="store-wa" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Nomor WhatsApp Aktif <span className="text-red-600">*</span>
                </label>
                <input
                  id="store-wa"
                  type="tel"
                  required
                  value={nomorWa}
                  onChange={(e) => {
                    setNomorWa(e.target.value);
                    if (waError) setWaError(null);
                  }}
                  placeholder="08xxxxxxxxxx"
                  aria-invalid={Boolean(waError)}
                  className={`h-10 w-full rounded-lg border bg-white px-3 font-mono text-sm text-slate-900 placeholder:font-sans focus:outline-none focus:ring-2 ${
                    waError
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-green-700 focus:ring-green-700/20'
                  }`}
                />
                {waError ? (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                    {waError}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Order dari pembeli akan dikirim ke nomor ini
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="store-alamat" className="mb-1.5 block text-sm font-medium text-slate-700">
                Alamat Lengkap
              </label>
              <textarea
                id="store-alamat"
                rows={2}
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Nama jalan, nomor, RT/RW, kelurahan"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/20"
              />
            </div>

            <LocationPinPicker
              label="Titik Lokasi Toko"
              value={pinCoords}
              onChange={(coords) => {
                setPinCoords(coords);
                setPinError(null);
              }}
              error={pinError}
              heightClass="h-64"
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="store-buka" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Jam Buka
                </label>
                <input
                  id="store-buka"
                  type="text"
                  value={jamBuka}
                  onChange={(e) => setJamBuka(e.target.value)}
                  placeholder="08:00"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-green-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="store-tutup" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Jam Tutup
                </label>
                <input
                  id="store-tutup"
                  type="text"
                  value={jamTutup}
                  onChange={(e) => setJamTutup(e.target.value)}
                  placeholder="20:00"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-green-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="store-status" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Status Toko
                </label>
                <select
                  id="store-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-green-700 focus:outline-none"
                >
                  <option value="aktif">Aktif</option>
                  <option value="buka">Buka</option>
                  <option value="tutup">Tutup</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="store-logo" className="mb-1.5 block text-sm font-medium text-slate-700">
                URL Logo Toko (opsional)
              </label>
              <input
                id="store-logo"
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-green-700 focus:outline-none"
              />
            </div>

            <div className="space-y-3 rounded-lg border border-slate-200 bg-[#F8FAF8] p-4">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">Mendukung COD (bisa_cod)</p>
                  <p className="text-xs text-slate-500">
                    Pembeli dapat membayar langsung saat pesanan tiba.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={bisaCod}
                  onChange={(e) => setBisaCod(e.target.checked)}
                  className="h-4 w-4 accent-green-700"
                />
              </label>

              <div className="border-t border-slate-200 pt-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Antar Lokal / Same Day (bisa_antar_lokal)
                    </p>
                    <p className="text-xs text-slate-500">
                      Tersedia pengiriman cepat di area sekitar Depok.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={bisaAntarLokal}
                    onChange={(e) => setBisaAntarLokal(e.target.checked)}
                    className="h-4 w-4 accent-green-700"
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTermsModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] transition-colors hover:text-[#0B8A4B]"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Syarat &amp; Ketentuan Penjual</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-11 rounded-xl bg-[#0B8A4B] px-6 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : store ? 'Simpan Perubahan' : 'Buat Toko'}
              </button>
            </div>
          </form>
        </div>
      )}

      <Modal
        open={termsModalOpen}
        onClose={() => setTermsModalOpen(false)}
        title="Syarat & Ketentuan Penjual DepokLaris"
        subtitle={`Versi ${SELLER_TOS_VERSION} · Berlaku bagi seluruh mitra UMKM Kota Depok`}
      >
        <div className="space-y-4">
          {SELLER_TERMS_SECTIONS.map((section) => (
            <section key={section.title} className="space-y-1">
              <h3 className="text-sm font-bold text-[#065F46]">{section.title}</h3>
              <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#475569]">
                {section.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Hapus Toko?"
        description="Tindakan ini akan menghapus toko Anda beserta seluruh data terkait jika diizinkan oleh sistem. Yakin ingin melanjutkan?"
        confirmLabel="Ya, Hapus"
        danger
        loading={deleting}
      />
    </ConsoleLayout>
  );
}
