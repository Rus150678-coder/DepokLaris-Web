import { useEffect, useMemo, useState } from 'react';
import { Search, Store } from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ActiveStatusText, VerificationStatusText } from '../../components/StatusText';
import { useToast } from '../../contexts/ToastContext';
import {
  STORE_VERIFICATION_LABEL,
  getErrorMessage,
  isStoreActiveStatus,
} from '../../lib/format';
import { listProfiles } from '../../services/profiles';
import {
  listStores,
  setStoreStatus,
  setStoreVerificationStatus,
} from '../../services/stores';
import type {
  Profile,
  Store as StoreRecord,
  StoreVerificationStatus,
} from '../../types/database';
import { ADMIN_NAV_ITEMS } from './adminNav';

export function AdminStoresPage() {
  const { success, error: toastError } = useToast();

  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [ownerMap, setOwnerMap] = useState<Map<string, Profile>>(new Map());
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadStores = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [storeList, profileList] = await Promise.all([
        listStores(),
        listProfiles().catch(() => [] as Profile[]),
      ]);
      setStores(storeList);
      const map = new Map<string, Profile>();
      for (const p of profileList) map.set(p.id, p);
      setOwnerMap(map);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat data toko', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStores();
  }, []);

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter((s) => {
      const owner = ownerMap.get(s.owner_id);
      return `${s.nama_toko} ${s.kecamatan ?? ''} ${s.alamat ?? ''} ${s.nomor_wa ?? ''} ${owner?.nama ?? ''} ${owner?.nomor_wa ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [stores, ownerMap, search]);

  const handleToggleStatus = async (store: StoreRecord) => {
    setUpdatingId(store.id);
    const currentlyActive = isStoreActiveStatus(store.status);
    const nextStatus = currentlyActive ? 'nonaktif' : 'aktif';
    try {
      const updated = await setStoreStatus(store.id, nextStatus);
      setStores((prev) => prev.map((s) => (s.id === store.id ? updated : s)));
      success(
        currentlyActive ? 'Toko dinonaktifkan' : 'Toko diaktifkan',
        `${store.nama_toko} kini berstatus ${nextStatus}.`
      );
    } catch (err) {
      toastError('Gagal mengubah status toko', getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleVerificationChange = async (
    store: StoreRecord,
    nextStatus: StoreVerificationStatus
  ) => {
    setUpdatingId(store.id);
    try {
      const updated = await setStoreVerificationStatus(store.id, nextStatus);
      setStores((prev) => prev.map((s) => (s.id === store.id ? updated : s)));
      success(
        'Verifikasi toko diperbarui',
        `${store.nama_toko} kini berstatus ${STORE_VERIFICATION_LABEL[nextStatus]}.`
      );
    } catch (err) {
      toastError('Gagal mengubah verifikasi toko', getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <ConsoleLayout
      consoleTitle="Konsol Admin"
      pageTitle="Manajemen Toko"
      pageSubtitle="Kelola verifikasi serta aktifkan atau nonaktifkan toko UMKM Depok"
      navItems={ADMIN_NAV_ITEMS}
    >
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat daftar toko"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={loadStores}
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
            >
              Coba Lagi
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama toko, pemilik, atau kecamatan..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>
            <p className="text-sm text-slate-600 tabular-nums">{filteredStores.length} toko</p>
          </div>

          {filteredStores.length === 0 ? (
            <EmptyState
              icon={<Store className="h-6 w-6 stroke-[1.5]" />}
              title="Toko tidak ditemukan"
              description="Coba ubah kata kunci pencarian Anda."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Nama Toko</th>
                      <th className="px-5 py-3">Pemilik</th>
                      <th className="px-5 py-3">Kecamatan</th>
                      <th className="px-5 py-3">Verifikasi</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStores.map((store) => {
                      const owner = ownerMap.get(store.owner_id);
                      const busy = updatingId === store.id;
                      const active = isStoreActiveStatus(store.status);
                      return (
                        <tr key={store.id} className="transition-colors duration-150 hover:bg-[#F8FAFC]">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-slate-900">{store.nama_toko}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {[
                                store.nomor_wa,
                                store.bisa_cod ? 'COD' : 'Non-COD',
                                store.bisa_antar_lokal ? 'Antar Lokal' : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">
                            {owner ? owner.nama || owner.nomor_wa || '-' : '-'}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                            {store.kecamatan || '-'}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5">
                            <div className="flex flex-col gap-1">
                              <VerificationStatusText status={store.verification_status} />
                              <select
                                aria-label={`Status verifikasi ${store.nama_toko}`}
                                value={store.verification_status}
                                disabled={busy}
                                onChange={(e) =>
                                  handleVerificationChange(
                                    store,
                                    e.target.value as StoreVerificationStatus
                                  )
                                }
                                className="h-7 w-fit rounded border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-green-700 focus:outline-none disabled:opacity-50"
                              >
                                <option value="pending">Menunggu Verifikasi</option>
                                <option value="approved">Disetujui</option>
                              </select>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5">
                            <ActiveStatusText active={active} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(store)}
                              disabled={busy}
                              className={`h-8 rounded-xl px-3.5 text-xs font-semibold transition-colors duration-200 disabled:opacity-50 ${
                                active
                                  ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                  : 'bg-[#ECFDF5] text-[#065F46] hover:bg-emerald-100'
                              }`}
                            >
                              {busy ? 'Memproses...' : active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </ConsoleLayout>
  );
}
