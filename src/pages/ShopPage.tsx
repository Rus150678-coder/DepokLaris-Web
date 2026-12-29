import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  MapPin,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { BuyerLayout } from '../components/BuyerLayout';
import { EmptyState } from '../components/EmptyState';
import { ProductGridSkeleton } from '../components/LoadingSkeleton';
import { ProductImage } from '../components/ProductImage';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { DEPOK_KECAMATAN, formatRupiah, getErrorMessage } from '../lib/format';
import { listCategories } from '../services/categories';
import { listActiveProductsWithStores } from '../services/products';
import type { Category, Product } from '../types/database';

type SortOption = 'terlaris' | 'termurah' | 'rating';

export function ShopPage() {
  const { addItem } = useCart();
  const { success, error: toastError } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('terlaris');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [prodData, catData] = await Promise.all([
        listActiveProductsWithStores(),
        listCategories().catch(() => [] as Category[]),
      ]);
      setProducts(prodData);
      setCategories(catData);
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

  const availableKecamatan = useMemo(() => {
    const set = new Set<string>(DEPOK_KECAMATAN);
    for (const p of products) {
      if (p.stores?.kecamatan?.trim()) set.add(p.stores.kecamatan.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice.trim() ? Number(minPrice) : null;
    const max = maxPrice.trim() ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      if (!p.aktif) return false;
      if (!p.stores || p.stores.verification_status !== 'approved') return false;

      if (q) {
        const hay =
          `${p.nama} ${p.deskripsi ?? ''} ${p.categories?.nama ?? ''} ${p.stores?.nama_toko ?? ''} ${p.stores?.kecamatan ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (categoryId && p.category_id !== categoryId) {
        return false;
      }

      if (
        kecamatan &&
        (p.stores?.kecamatan ?? '').toLowerCase() !== kecamatan.toLowerCase()
      ) {
        return false;
      }

      const harga = Number(p.harga ?? 0);
      if (min !== null && !Number.isNaN(min) && harga < min) return false;
      if (max !== null && !Number.isNaN(max) && harga > max) return false;

      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'termurah') {
        return Number(a.harga ?? 0) - Number(b.harga ?? 0);
      }
      if (sortBy === 'rating') {
        return Number(b.rating ?? 0) - Number(a.rating ?? 0);
      }
      return Number(b.terjual ?? 0) - Number(a.terjual ?? 0);
    });

    return sorted;
  }, [products, search, categoryId, kecamatan, minPrice, maxPrice, sortBy]);

  const hasActiveFilter = Boolean(search || categoryId || kecamatan || minPrice || maxPrice);

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setKecamatan('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('terlaris');
  };

  const handleQuickAdd = (product: Product) => {
    if (Number(product.stok ?? 0) <= 0) {
      toastError('Stok habis', `${product.nama} sedang tidak tersedia.`);
      return;
    }
    addItem(product, 1);
    success('Masuk ke keranjang', `${product.nama} ditambahkan ke keranjang.`);
  };

  return (
    <BuyerLayout searchValue={search} onSearchChange={setSearch}>
      {/* Hero Banner */}
      <section className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#065F46] via-[#077248] to-[#0B8A4B] px-6 py-9 text-white shadow-[0_12px_36px_rgba(6,95,70,0.18)] sm:px-10 sm:py-12">
        {/* Decorative soft circles */}
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-16 right-28 h-40 w-40 rounded-full bg-[#F59E0B]/20"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-1/2 -top-20 h-44 w-44 rounded-full bg-emerald-300/10"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl text-balance">
              Belanja Produk UMKM Kota Depok
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-emerald-50/90 sm:text-base">
              Temukan kuliner, kerajinan, fashion, dan kebutuhan harian langsung dari penjual lokal
              terverifikasi di 11 kecamatan dengan pilihan COD & antar lokal.
            </p>
          </div>

          <div className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-sm tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" aria-hidden="true" />
            <span>{filteredProducts.length} produk siap dipesan</span>
          </div>
        </div>
      </section>

      {/* Category Chips Row */}
      {categories.length > 0 && (
        <section className="mb-5" aria-label="Kategori produk">
          <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryId('')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                categoryId === ''
                  ? 'bg-[#0B8A4B] text-white shadow-[0_4px_12px_rgba(11,138,75,0.28)]'
                  : 'bg-white text-[#1E293B] shadow-[0_2px_8px_rgba(15,23,42,0.05)] hover:bg-[#ECFDF5] hover:text-[#0B8A4B]'
              }`}
            >
              <span aria-hidden="true">🛍️</span>
              <span>Semua</span>
            </button>
            {categories.map((cat) => {
              const active = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(active ? '' : cat.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-[#0B8A4B] text-white shadow-[0_4px_12px_rgba(11,138,75,0.28)]'
                      : 'bg-white text-[#1E293B] shadow-[0_2px_8px_rgba(15,23,42,0.05)] hover:bg-[#ECFDF5] hover:text-[#0B8A4B]'
                  }`}
                >
                  {cat.emoji && <span aria-hidden="true">{cat.emoji}</span>}
                  <span>{cat.nama}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact White Filter Card */}
      <section className="mb-6 rounded-2xl bg-white p-4 shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk, kategori, atau nama toko..."
              aria-label="Cari produk"
              className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFiltersMobile((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] md:hidden"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#0B8A4B]" aria-hidden="true" />
              <span>Filter</span>
            </button>

            <label htmlFor="sort-select" className="sr-only">
              Urutkan produk
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-semibold text-[#1E293B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20 md:w-44 md:flex-none"
            >
              <option value="terlaris">Terlaris</option>
              <option value="termurah">Termurah</option>
              <option value="rating">Rating Tertinggi</option>
            </select>
          </div>
        </div>

        <div
          className={`mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-5 ${
            showFiltersMobile ? 'grid' : 'hidden md:grid'
          }`}
        >
          <div>
            <label htmlFor="filter-category" className="mb-1 block text-xs font-semibold text-[#64748B]">
              Kategori
            </label>
            <select
              id="filter-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 text-sm text-[#1E293B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-kecamatan" className="mb-1 block text-xs font-semibold text-[#64748B]">
              Kecamatan
            </label>
            <select
              id="filter-kecamatan"
              value={kecamatan}
              onChange={(e) => setKecamatan(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 text-sm text-[#1E293B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
            >
              <option value="">Semua Kecamatan</option>
              {availableKecamatan.map((kec) => (
                <option key={kec} value={kec}>
                  {kec}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-min-price" className="mb-1 block text-xs font-semibold text-[#64748B]">
              Harga Min (Rp)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="1000"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="0"
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
            />
          </div>

          <div>
            <label htmlFor="filter-max-price" className="mb-1 block text-xs font-semibold text-[#64748B]">
              Harga Max (Rp)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="1000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Tanpa batas"
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums text-[#1E293B] placeholder:text-[#64748B] transition-all duration-200 focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilter && sortBy === 'terlaris'}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#64748B] transition-all duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </section>

      {/* Product Grid: 2 mobile, 3 tablet, 5 desktop */}
      {loading ? (
        <ProductGridSkeleton count={10} />
      ) : fetchError ? (
        <EmptyState
          emoji="⚠️"
          title="Gagal memuat katalog produk"
          description={fetchError}
          action={
            <button
              type="button"
              onClick={loadProducts}
              className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#065F46]"
            >
              Coba Lagi
            </button>
          }
        />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          emoji={hasActiveFilter ? '🔍' : '🛍️'}
          title={hasActiveFilter ? 'Produk tidak ditemukan' : 'Belum ada produk aktif'}
          description={
            hasActiveFilter
              ? 'Coba ubah kata kunci pencarian, kategori, kecamatan, atau rentang harga Anda.'
              : 'Saat ini belum ada produk aktif dari toko terverifikasi di katalog DepokLaris.'
          }
          action={
            hasActiveFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#065F46]"
              >
                Reset Filter
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          {filteredProducts.map((product) => {
            const outOfStock = Number(product.stok ?? 0) <= 0;
            const hargaNum = Number(product.harga ?? 0);
            const coretNum = Number(product.harga_coret ?? 0);
            const hasDiscount = coretNum > hargaNum && hargaNum > 0;
            const discountPct = hasDiscount
              ? Math.round(((coretNum - hargaNum) / coretNum) * 100)
              : 0;

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(11,138,75,0.14)]"
              >
                {/* Square Image Area */}
                <Link
                  to={`/produk/${product.id}`}
                  className="relative block aspect-square w-full overflow-hidden bg-[#ECFDF5]"
                >
                  <ProductImage
                    src={product.foto_url}
                    fallbackSrc={product.image_url}
                    emoji={product.emoji || product.categories?.emoji}
                    alt={product.nama}
                    emojiSizeClass="text-6xl"
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />

                  {hasDiscount && discountPct > 0 && (
                    <span className="absolute left-2.5 top-2.5 rounded-lg bg-[#F59E0B] px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
                      -{discountPct}%
                    </span>
                  )}

                  {outOfStock && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px]">
                      <span className="rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-800">
                        Stok Habis
                      </span>
                    </div>
                  )}
                </Link>

                {/* Card Content */}
                <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                  <p className="truncate text-[11px] font-semibold text-[#0B8A4B]">
                    {product.categories?.nama || 'Umum'}
                  </p>

                  <Link to={`/produk/${product.id}`} className="mt-1 block">
                    <h2 className="line-clamp-2 min-h-[2.5em] text-sm font-bold leading-snug text-[#1E293B] transition-colors duration-200 group-hover:text-[#0B8A4B]">
                      {product.nama}
                    </h2>
                  </Link>

                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#64748B]">
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
                    <span className="truncate font-medium text-[#1E293B]/80">
                      {product.stores?.nama_toko || 'Toko UMKM Depok'}
                    </span>
                  </div>

                  {product.stores?.kecamatan && (
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B]">
                      <MapPin className="h-3 w-3 shrink-0 text-[#64748B]" aria-hidden="true" />
                      <span className="truncate">{product.stores.kecamatan}</span>
                    </div>
                  )}

                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#64748B] tabular-nums">
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#1E293B]">
                      <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                      {Number(product.rating ?? 0).toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{product.terjual ?? 0} terjual</span>
                  </div>

                  <div className="mt-auto pt-2.5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <p className="text-base font-extrabold text-[#0B8A4B] tabular-nums">
                        {formatRupiah(hargaNum)}
                      </p>
                      {hasDiscount && (
                        <p className="text-[11px] text-[#64748B] line-through tabular-nums">
                          {formatRupiah(coretNum)}
                        </p>
                      )}
                    </div>

                    {/* Soft Badges */}
                    {(product.stores?.bisa_cod || product.stores?.bisa_antar_lokal) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {product.stores?.bisa_cod && (
                          <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#065F46]">
                            COD
                          </span>
                        )}
                        {product.stores?.bisa_antar_lokal && (
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                            Antar Lokal
                          </span>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleQuickAdd(product)}
                      disabled={outOfStock}
                      className="mt-2.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B8A4B] px-3 text-xs font-bold text-white transition-all duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{outOfStock ? 'Habis' : '+ Keranjang'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </BuyerLayout>
  );
}
