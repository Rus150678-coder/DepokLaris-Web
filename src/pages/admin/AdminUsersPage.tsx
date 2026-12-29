import { useEffect, useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROLE_LABEL, getErrorMessage } from '../../lib/format';
import { listProfiles, updateProfileRole } from '../../services/profiles';
import type { Profile, UserRole } from '../../types/database';
import { ADMIN_NAV_ITEMS } from './adminNav';

const ROLE_OPTIONS: UserRole[] = ['pembeli', 'penjual', 'admin'];

export function AdminUsersPage() {
  const { profile: currentProfile } = useAuth();
  const { success, error: toastError } = useToast();

  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await listProfiles();
      setUsers(data);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat pengguna', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return `${u.nama ?? ''} ${u.nomor_wa ?? ''} ${u.kecamatan ?? ''} ${u.alamat ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [users, search, roleFilter]);

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    setUpdatingId(userId);
    try {
      const updated = await updateProfileRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      success(
        'Peran pengguna diperbarui',
        `${updated.nama || 'Pengguna'} kini menjadi ${ROLE_LABEL[newRole]}.`
      );
    } catch (err) {
      toastError('Gagal mengubah peran', getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <ConsoleLayout
      consoleTitle="Konsol Admin"
      pageTitle="Manajemen Pengguna"
      pageSubtitle="Cari pengguna dan atur peran akses (pembeli, penjual, admin)"
      navItems={ADMIN_NAV_ITEMS}
    >
      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat daftar pengguna"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={loadUsers}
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
                placeholder="Cari nama, no. WA, kecamatan, alamat..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>

            <div className="flex w-fit items-center gap-1 rounded-lg bg-[#EEF2EF] p-1">
              <button
                type="button"
                onClick={() => setRoleFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  roleFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({users.length})
              </button>
              {ROLE_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    roleFilter === r
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ROLE_LABEL[r]}
                </button>
              ))}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6 stroke-[1.5]" />}
              title="Pengguna tidak ditemukan"
              description="Coba ubah kata kunci pencarian atau filter peran Anda."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Nama</th>
                      <th className="px-5 py-3">No. WhatsApp</th>
                      <th className="px-5 py-3">Kecamatan</th>
                      <th className="px-5 py-3">Alamat</th>
                      <th className="px-5 py-3">Peran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => {
                      const isSelf = currentProfile?.id === u.id;
                      return (
                        <tr key={u.id} className="transition-colors duration-150 hover:bg-[#F8FAFC]">
                          <td className="px-5 py-3.5 font-medium text-slate-900">
                            {u.nama || '-'}
                            {isSelf && (
                              <span className="ml-2 text-xs font-normal text-green-700">
                                (Anda)
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                            {u.nomor_wa || '-'}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                            {u.kecamatan || '-'}
                          </td>
                          <td className="max-w-xs truncate px-5 py-3.5 text-xs text-slate-600">
                            {u.alamat || '-'}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5">
                            <select
                              aria-label={`Ubah peran ${u.nama || u.id}`}
                              value={u.role}
                              disabled={updatingId === u.id || isSelf}
                              onChange={(e) =>
                                handleRoleChange(u.id, e.target.value as UserRole)
                              }
                              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {ROLE_OPTIONS.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABEL[r]}
                                </option>
                              ))}
                            </select>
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
