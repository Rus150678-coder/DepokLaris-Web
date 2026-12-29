import { useEffect, useMemo, useState } from 'react';
import { Package, Search } from 'lucide-react';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProductImage } from '../../components/ProductImage';
import { ActiveStatusText } from '../../components/StatusText';
import { useToast } from '../../contexts/ToastContext';
import { formatRupiah, getErrorMessage } from '../../lib/format';
import { listAllProductsWithStores, setProductActive } from '../../services/products';
import type { Product } from '../../types/database';
import { ADMIN_NAV_ITEMS } from './adminNav';

export function AdminProductsPage() {
  const { success, error: toastError } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadProducts = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await listAllProductsWithStores();
      setProducts(data);
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat produk', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.nama} ${p.categories?.nama ?? ''} ${p.stores?.nama_toko ?? ''} ${p.stores?.kecamatan ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, search]);

  const handleToggleActive = async (product: Product) => {
    setUpdatingId(product.id);
    const nextState = !product.aktif;
    try {
      const updated = await setProductActive(product.id, nextState);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, aktif: updated.aktif } : p))
      );
      success(
        nextState ? 'Produk diaktifkan' : 'Produk dinonaktifkan',
        `${product.nama} kini ${nextState ? 'tampil di katalog' : 'disembunyikan'}.`
      );
    } catch (err) {
      toastError('Gagal mengubah status produk', getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <ConsoleLayout
      consoleTitle="Konsol Admin"
      pageTitle="Manajemen Produk"
      pageSubtitle="Tinjau seluruh produk UMKM dan aktifkan atau nonaktifkan penayangan"
      navItems={ADMIN_NAV_ITEMS}
    >
      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat daftar produk"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={loadProducts}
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
                placeholder="Cari produk, kategori, atau toko..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>
            <p className="text-sm text-slate-600 tabular-nums">
              {filteredProducts.length} produk
            </p>
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              icon={<Package className="h-6 w-6 stroke-[1.5]" />}
              title="Produk tidak ditemukan"
              description="Coba ubah kata kunci pencarian Anda."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Produk</th>
                      <th className="px-5 py-3">Toko</th>
                      <th className="px-5 py-3">Kategori</th>
                      <th className="px-5 py-3 text-right">Harga</th>
                      <th className="px-5 py-3 text-right">Stok</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((product) => (
                      <tr key={product.id} className="transition-colors duration-150 hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-[#F1F5F2]">
                              <ProductImage
                                src={product.foto_url}
                                fallbackSrc={product.image_url}
                                emoji={product.emoji || product.categories?.emoji}
                                alt={product.nama}
                                className="h-full w-full"
                              />
                            </div>
                            <span className="font-medium text-slate-900">{product.nama}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <p className="text-slate-800">{product.stores?.nama_toko || '-'}</p>
                          {product.stores?.kecamatan && (
                            <p className="text-xs text-slate-500">{product.stores.kecamatan}</p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                          {product.categories?.nama || '-'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                          {formatRupiah(product.harga)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-slate-700 tabular-nums">
                          {product.stok}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3">
                          <ActiveStatusText active={product.aktif} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(product)}
                            disabled={updatingId === product.id}
                            className={`h-8 rounded-xl px-3.5 text-xs font-semibold transition-colors duration-200 disabled:opacity-50 ${
                              product.aktif
                                ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                : 'bg-[#ECFDF5] text-[#065F46] hover:bg-emerald-100'
                            }`}
                          >
                            {updatingId === product.id
                              ? 'Memproses...'
                              : product.aktif
                                ? 'Nonaktifkan'
                                : 'Aktifkan'}
                          </button>
                        </td>
                      </tr>
                    ))}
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
