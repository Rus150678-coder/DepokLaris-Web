import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, Store, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ConsoleLayout } from '../../components/ConsoleLayout';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { Modal } from '../../components/Modal';
import { ProductImage } from '../../components/ProductImage';
import { ActiveStatusText } from '../../components/StatusText';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatRupiah, getErrorMessage, safeUrl } from '../../lib/format';
import { isValidIndonesianMobile } from '../../lib/whatsapp';
import { listCategories } from '../../services/categories';
import {
  createProduct,
  deleteProduct,
  listProductsByStore,
  updateProduct,
  uploadProductImage,
} from '../../services/products';
import { getStoreByOwner } from '../../services/stores';
import type { Category, Product, Store as StoreRecord } from '../../types/database';
import { SELLER_NAV_ITEMS } from './sellerNav';

export function SellerProductsPage() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  const [store, setStore] = useState<StoreRecord | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [nama, setNama] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [harga, setHarga] = useState('');
  const [hargaCoret, setHargaCoret] = useState('');
  const [stok, setStok] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [aktif, setAktif] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async (ownerId: string) => {
    setLoading(true);
    setFetchError(null);
    try {
      const [ownStore, catList] = await Promise.all([
        getStoreByOwner(ownerId),
        listCategories().catch(() => [] as Category[]),
      ]);
      setStore(ownStore);
      setCategories(catList);
      if (ownStore) {
        const list = await listProductsByStore(ownStore.id);
        setProducts(list);
      } else {
        setProducts([]);
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setFetchError(msg);
      toastError('Gagal memuat produk', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData(user.id);
  }, [user]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.nama} ${p.categories?.nama ?? ''}`.toLowerCase().includes(q)
    );
  }, [products, search]);

  const hasValidStoreWa = Boolean(store && isValidIndonesianMobile(store.nomor_wa));

  const openCreateModal = () => {
    if (!hasValidStoreWa) {
      toastError(
        'Lengkapi nomor WhatsApp toko',
        'Isi nomor WhatsApp toko yang valid sebelum menambah atau menerbitkan produk.'
      );
      return;
    }
    setEditing(null);
    setNama('');
    setDeskripsi('');
    setCategoryId(categories[0]?.id ?? '');
    setHarga('');
    setHargaCoret('');
    setStok('10');
    setFotoUrl('');
    setAktif(true);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditing(product);
    setNama(product.nama);
    setDeskripsi(product.deskripsi || '');
    setCategoryId(product.category_id || '');
    setHarga(String(product.harga ?? 0));
    setHargaCoret(product.harga_coret ? String(product.harga_coret) : '');
    setStok(String(product.stok ?? 0));
    setFotoUrl(product.foto_url || product.image_url || '');
    setAktif(product.aktif);
    setModalOpen(true);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !store) return;

    setUploading(true);
    try {
      const publicUrl = await uploadProductImage(file);
      setFotoUrl(publicUrl);
      success('Foto berhasil diunggah', 'Gambar tersimpan di bucket product-images.');
    } catch (err) {
      toastError('Gagal mengunggah foto', getErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!store) return;

    if ((!editing || aktif) && !hasValidStoreWa) {
      toastError(
        'Lengkapi nomor WhatsApp toko',
        'Produk baru tidak dapat ditambahkan atau diterbitkan sebelum nomor WhatsApp toko diisi dengan benar.'
      );
      return;
    }

    const numericHarga = Number(harga);
    const numericHargaCoret = hargaCoret.trim() ? Number(hargaCoret) : null;
    const numericStok = Number(stok);

    if (!nama.trim()) {
      toastError('Nama produk wajib diisi');
      return;
    }
    if (Number.isNaN(numericHarga) || numericHarga < 0) {
      toastError('Harga tidak valid', 'Masukkan harga dalam angka Rupiah.');
      return;
    }
    if (numericHargaCoret !== null && (Number.isNaN(numericHargaCoret) || numericHargaCoret < 0)) {
      toastError('Harga coret tidak valid');
      return;
    }
    if (Number.isNaN(numericStok) || numericStok < 0) {
      toastError('Stok tidak valid', 'Masukkan jumlah stok 0 atau lebih.');
      return;
    }

    const trimmedFotoUrl = fotoUrl.trim();
    const validatedFotoUrl = trimmedFotoUrl ? safeUrl(trimmedFotoUrl) : null;
    if (trimmedFotoUrl && !validatedFotoUrl) {
      toastError('URL gambar tidak valid', 'Gunakan tautan yang diawali http:// atau https://.');
      return;
    }

    const selectedCat = categories.find((c) => c.id === categoryId) ?? null;

    setSaving(true);
    try {
      if (editing) {
        const updated = await updateProduct(editing.id, {
          category_id: categoryId || null,
          nama: nama.trim(),
          deskripsi: deskripsi.trim() || null,
          harga: numericHarga,
          harga_coret: numericHargaCoret,
          stok: Math.floor(numericStok),
          foto_url: validatedFotoUrl,
          aktif,
        });
        const enriched: Product = {
          ...updated,
          categories: selectedCat
            ? { id: selectedCat.id, nama: selectedCat.nama, emoji: selectedCat.emoji }
            : null,
        };
        setProducts((prev) => prev.map((p) => (p.id === updated.id ? enriched : p)));
        success('Produk diperbarui', `${updated.nama} berhasil disimpan.`);
      } else {
        const created = await createProduct({
          store_id: store.id,
          category_id: categoryId || null,
          nama: nama.trim(),
          deskripsi: deskripsi.trim() || null,
          harga: numericHarga,
          harga_coret: numericHargaCoret,
          stok: Math.floor(numericStok),
          foto_url: validatedFotoUrl,
          aktif,
        });
        const enriched: Product = {
          ...created,
          categories: selectedCat
            ? { id: selectedCat.id, nama: selectedCat.nama, emoji: selectedCat.emoji }
            : null,
        };
        setProducts((prev) => [enriched, ...prev]);
        success('Produk ditambahkan', `${created.nama} berhasil ditambahkan ke toko.`);
      }
      setModalOpen(false);
    } catch (err) {
      toastError('Gagal menyimpan produk', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget.id);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      success('Produk dihapus', `${deleteTarget.nama} telah dihapus.`);
      setDeleteTarget(null);
    } catch (err) {
      toastError('Gagal menghapus produk', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ConsoleLayout
      consoleTitle="Konsol Penjual"
      pageTitle="Produk Saya"
      pageSubtitle={
        store
          ? `Kelola katalog produk milik ${store.nama_toko}`
          : 'Tambahkan dan kelola produk UMKM Anda'
      }
      navItems={SELLER_NAV_ITEMS}
      headerActions={
        store && (
          <button
            type="button"
            onClick={openCreateModal}
            disabled={!hasValidStoreWa}
            title={
              hasValidStoreWa
                ? 'Tambah Produk'
                : 'Lengkapi nomor WhatsApp toko terlebih dahulu'
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0B8A4B] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Produk</span>
          </button>
        )
      }
    >
      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : fetchError ? (
        <EmptyState
          title="Gagal memuat produk"
          description={fetchError}
          action={
            user ? (
              <button
                type="button"
                onClick={() => loadData(user.id)}
                className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
              >
                Coba Lagi
              </button>
            ) : undefined
          }
        />
      ) : !store ? (
        <EmptyState
          icon={<Store className="h-6 w-6 stroke-[1.5]" />}
          title="Buat toko terlebih dahulu"
          description="Anda perlu membuat profil toko sebelum dapat menambahkan produk."
          action={
            <Link
              to="/seller/toko"
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
            >
              Buka Pengaturan Toko
            </Link>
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
                placeholder="Cari nama produk atau kategori..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>
            <p className="text-sm font-medium text-[#64748B] tabular-nums">
              {filteredProducts.length} produk
            </p>
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              emoji={search ? '🔍' : '📦'}
              title={search ? 'Produk tidak ditemukan' : 'Belum ada produk'}
              description={
                search
                  ? 'Tidak ada produk yang cocok dengan pencarian Anda.'
                  : 'Tambahkan produk pertama Anda lengkap dengan foto dan harga Rupiah.'
              }
              action={
                !search ? (
                  hasValidStoreWa ? (
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#065F46]"
                    >
                      Tambah Produk Pertama
                    </button>
                  ) : (
                    <Link
                      to="/seller/toko"
                      className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-amber-700"
                    >
                      Lengkapi Nomor WhatsApp Toko
                    </Link>
                  )
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
                    <tr>
                      <th className="px-5 py-3">Produk</th>
                      <th className="px-5 py-3">Kategori</th>
                      <th className="px-5 py-3 text-right">Harga</th>
                      <th className="px-5 py-3 text-right">Stok</th>
                      <th className="px-5 py-3 text-right">Terjual</th>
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
                        <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                          {product.categories?.nama || '-'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                          <div>{formatRupiah(product.harga)}</div>
                          {product.harga_coret && Number(product.harga_coret) > Number(product.harga) ? (
                            <div className="text-[11px] font-normal text-slate-400 line-through">
                              {formatRupiah(product.harga_coret)}
                            </div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-slate-700 tabular-nums">
                          {product.stok}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-slate-700 tabular-nums">
                          {product.terjual ?? 0}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3">
                          <ActiveStatusText active={product.aktif} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              aria-label={`Edit ${product.nama}`}
                              className="rounded-xl p-2 text-[#64748B] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(product)}
                              aria-label={`Hapus ${product.nama}`}
                              className="rounded-xl p-2 text-[#64748B] transition-colors duration-200 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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

      {/* Create/Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Produk' : 'Tambah Produk Baru'}
        subtitle="Foto produk akan diunggah ke bucket product-images."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="prod-nama" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nama Produk
            </label>
            <input
              id="prod-nama"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Kopi Susu Gula Aren Depok"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-green-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prod-deskripsi" className="mb-1.5 block text-sm font-medium text-slate-700">
              Deskripsi Produk
            </label>
            <textarea
              id="prod-deskripsi"
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Detail ukuran, bahan, atau rasa produk..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prod-category" className="mb-1.5 block text-sm font-medium text-slate-700">
              Kategori
            </label>
            <select
              id="prod-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-green-700 focus:outline-none"
            >
              <option value="">Tanpa Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="prod-harga" className="mb-1.5 block text-sm font-medium text-slate-700">
                Harga (Rp)
              </label>
              <input
                id="prod-harga"
                type="number"
                required
                min="0"
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                placeholder="25000"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums focus:border-green-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-harga-coret" className="mb-1.5 block text-sm font-medium text-slate-700">
                Harga Coret
              </label>
              <input
                id="prod-harga-coret"
                type="number"
                min="0"
                value={hargaCoret}
                onChange={(e) => setHargaCoret(e.target.value)}
                placeholder="Opsional"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums focus:border-green-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-stok" className="mb-1.5 block text-sm font-medium text-slate-700">
                Stok
              </label>
              <input
                id="prod-stok"
                type="number"
                required
                min="0"
                value={stok}
                onChange={(e) => setStok(e.target.value)}
                placeholder="10"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums focus:border-green-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-slate-700">Foto Produk</label>
            <div className="flex items-start gap-4">
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-[#F1F5F2]">
                <ProductImage src={fotoUrl} alt={nama || 'Pratinjau'} className="h-full w-full" />
              </div>
              <div className="flex-1 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploading ? 'Mengunggah...' : 'Unggah Foto'}</span>
                </button>
                <p className="text-xs text-slate-500">
                  JPG, PNG, WebP, atau GIF maksimal 5 MB.
                </p>
              </div>
            </div>
            <input
              type="url"
              value={fotoUrl}
              onChange={(e) => setFotoUrl(e.target.value)}
              placeholder="Atau tempel URL gambar https://..."
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-700 focus:border-green-700 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAF8] px-3.5 py-2.5">
            <span className="text-sm font-medium text-slate-800">Tampilkan produk di katalog</span>
            <input
              type="checkbox"
              checked={aktif}
              onChange={(e) => setAktif(e.target.checked)}
              className="h-4 w-4 accent-green-700"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="h-10 rounded-lg bg-green-700 px-5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Hapus Produk?"
        description={`Produk "${deleteTarget?.nama ?? ''}" akan dihapus dari toko Anda.`}
        confirmLabel="Ya, Hapus"
        danger
        loading={deleting}
      />
    </ConsoleLayout>
  );
}
