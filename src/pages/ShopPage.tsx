import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Minus,
  Plus,
  Search,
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
import heroBasketImg from '../assets/images/grocery_hero_basket_1798760785862.jpg';
import freshProduceImg from '../assets/images/grocery_fresh_produce_1798760784744.jpg';
import deliveryBagImg from '../assets/images/grocery_delivery_bag_1798760785346.jpg';
import { ALL_CATEGORY_PHOTO, getCategoryPhoto } from '../lib/categoryPhotos';

type SortOption = 'terlaris' | 'termurah' | 'rating';

export function ShopPage() {
  const { items: cartItems, addItem, updateQty, removeItem } = useCart();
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
  const [codOnly, setCodOnly] = useState(false);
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

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cartItems) {
      map.set(item.product.id, (map.get(item.product.id) ?? 0) + item.qty);
    }
    return map;
  }, [cartItems]);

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
      if (codOnly && !p.stores.bisa_cod) return false;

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
  }, [products, search, categoryId, kecamatan, minPrice, maxPrice, codOnly, sortBy]);

  const hasActiveFilter = Boolean(
    search || categoryId || kecamatan || minPrice || maxPrice || codOnly
  );

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setKecamatan('');
    setMinPrice('');
    setMaxPrice('');
    setCodOnly(false);
    setSortBy('terlaris');
  };

  const scrollToCatalog = () => {
    document.getElementById('katalog-produk')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleQuickAdd = (product: Product) => {
    if (Number(product.stok ?? 0) <= 0) {
      toastError('Stok habis', `${product.nama} sedang tidak tersedia.`);
      return;
    }
    addItem(product, 1);
    success('Masuk keranjang', `${product.nama} ditambahkan.`);
  };

  return (
    <BuyerLayout searchValue={search} onSearchChange={setSearch}>
      <div className="space-y-6 sm:space-y-8">
        {/* Grocery Delivery Hero Banner with Studio Photography */}
        <section className="relative overflow-hidden rounded-[24px] bg-[#065F46] shadow-[0_14px_38px_rgba(6,95,70,0.18)]">
          <img
            src={heroBasketImg}
            alt="Keranjang belanja produk segar dan UMKM lokal Depok"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-right"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#065F46] via-[#065F46]/90 to-[#065F46]/20"
            aria-hidden="true"
          />

          <div className="relative z-10 flex min-h-[240px] flex-col justify-center px-6 py-9 sm:min-h-[300px] sm:px-10 sm:py-12 lg:min-h-[330px] lg:max-w-[60%]">
            <p className="text-xs font-semibold text-[#FDE68A] sm:text-sm">
              11 Kecamatan Kota Depok · COD &amp; Antar Lokal
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-[1.15] tracking-tight text-white text-balance sm:text-4xl lg:text-[42px]">
              Belanja Kebutuhan Harian &amp; UMKM Depok
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-emerald-50/90 sm:text-base">
              Pesan sayur segar, kuliner lokal, hingga kebutuhan rumah tangga langsung dari toko
              terverifikasi di sekitar Anda.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-[#F59E0B] px-6 text-sm font-extrabold text-[#17231C] shadow-md transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#fbbf24]"
              >
                <span>Belanja Sekarang</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-xs font-medium text-emerald-100 tabular-nums sm:text-sm">
                {filteredProducts.length} produk siap diantar
              </span>
            </div>
          </div>
        </section>

        {/* Mobile Search Bar (hidden on md+ since header has center search) */}
        <div className="relative md:hidden">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B8A4B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk atau toko UMKM..."
            aria-label="Cari produk"
            className="h-11 w-full rounded-full border border-[#DDE6E0] bg-white pl-11 pr-4 text-sm text-[#17231C] placeholder:text-[#5B6B62] shadow-[0_2px_10px_rgba(15,23,42,0.04)] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
          />
        </div>

        {/* Grocery App Category Icon Tiles */}
        {categories.length > 0 && (
          <section aria-label="Kategori produk">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold tracking-tight text-[#17231C] sm:text-lg">
                Kategori Belanja
              </h2>
              {categoryId && (
                <button
                  type="button"
                  onClick={() => setCategoryId('')}
                  className="text-xs font-bold text-[#0B8A4B] hover:underline"
                >
                  Lihat Semua
                </button>
              )}
            </div>

            <div className="no-scrollbar flex items-stretch gap-3 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCategoryId('')}
                className={`group flex w-[88px] shrink-0 flex-col items-center gap-2 rounded-2xl p-2 text-center transition-all duration-200 sm:w-[104px] sm:p-2.5 ${
                  categoryId === ''
                    ? 'bg-[#0B8A4B] text-white shadow-[0_8px_18px_rgba(11,138,75,0.24)]'
                    : 'bg-white text-[#17231C] shadow-[0_2px_10px_rgba(15,23,42,0.04)] hover:bg-[#ECFDF5]'
                }`}
              >
                <span
                  className={`relative block h-14 w-14 overflow-hidden rounded-xl bg-[#EAF5EE] sm:h-16 sm:w-16 ${
                    categoryId === '' ? 'ring-2 ring-white/40' : ''
                  }`}
                >
                  <img
                    src={ALL_CATEGORY_PHOTO}
                    alt="Semua kategori"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                </span>
                <span className="line-clamp-2 text-[11px] font-bold leading-tight sm:text-xs">
                  Semua
                </span>
              </button>

              {categories.map((cat) => {
                const active = categoryId === cat.id;
                const catPhoto = getCategoryPhoto(cat.id, cat.nama);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(active ? '' : cat.id)}
                    className={`group flex w-[88px] shrink-0 flex-col items-center gap-2 rounded-2xl p-2 text-center transition-all duration-200 sm:w-[104px] sm:p-2.5 ${
                      active
                        ? 'bg-[#0B8A4B] text-white shadow-[0_8px_18px_rgba(11,138,75,0.24)]'
                        : 'bg-white text-[#17231C] shadow-[0_2px_10px_rgba(15,23,42,0.04)] hover:bg-[#ECFDF5]'
                    }`}
                  >
                    <span
                      className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-[#EAF5EE] sm:h-16 sm:w-16 ${
                        active ? 'ring-2 ring-white/40' : ''
                      }`}
                    >
                      {catPhoto ? (
                        <img
                          src={catPhoto}
                          alt={cat.nama}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                        />
                      ) : (
                        <span className="text-2xl" aria-hidden="true">
                          {cat.emoji || '🛍️'}
                        </span>
                      )}
                    </span>
                    <span className="line-clamp-2 text-[11px] font-bold leading-tight sm:text-xs">
                      {cat.nama}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Two Curated Grocery Delivery Highlight Cards (functional quick filters) */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setSortBy('terlaris');
              setCodOnly(false);
              scrollToCatalog();
            }}
            className="group relative flex min-h-[144px] items-center justify-between overflow-hidden rounded-2xl bg-[#EAF5EE] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(11,138,75,0.12)] sm:p-6"
          >
            <img
              src={freshProduceImg}
              alt="Produk segar pilihan terlaris"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/15"
              aria-hidden="true"
            />
            <div className="relative z-10 max-w-[65%]">
              <p className="text-xs font-bold text-[#0B8A4B]">Pilihan Favorit</p>
              <h3 className="mt-1 text-lg font-extrabold text-[#17231C] sm:text-xl">
                Produk Terlaris Depok
              </h3>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#065F46]">
                <span>Lihat produk</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setCodOnly(true);
              scrollToCatalog();
            }}
            className="group relative flex min-h-[144px] items-center justify-between overflow-hidden rounded-2xl bg-[#FEF7E6] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(245,158,11,0.15)] sm:p-6"
          >
            <img
              src={deliveryBagImg}
              alt="Antar lokal dan bayar di tempat COD"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#FFFBEB]/95 via-[#FFFBEB]/85 to-transparent"
              aria-hidden="true"
            />
            <div className="relative z-10 max-w-[65%]">
              <p className="text-xs font-bold text-[#B45309]">Bayar di Tempat</p>
              <h3 className="mt-1 text-lg font-extrabold text-[#17231C] sm:text-xl">
                Khusus Toko Bisa COD
              </h3>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#92400E]">
                <span>Filter toko COD</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>
        </section>

        {/* Catalog Section */}
        <section id="katalog-produk" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[#17231C] sm:text-2xl">
                Katalog Produk Segar &amp; UMKM
              </h2>
              <p className="mt-0.5 text-xs text-[#5B6B62] tabular-nums sm:text-sm">
                Menampilkan {filteredProducts.length} produk siap dipesan
                {codOnly ? ' · Hanya COD' : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCodOnly((prev) => !prev)}
                className={`inline-flex h-10 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-bold transition-colors duration-200 ${
                  codOnly
                    ? 'border-[#0B8A4B] bg-[#0B8A4B] text-white'
                    : 'border-[#DDE6E0] bg-white text-[#17231C] hover:bg-[#ECFDF5]'
                }`}
              >
                COD Saja
              </button>

              <button
                type="button"
                onClick={() => setShowFiltersMobile((prev) => !prev)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE6E0] bg-white px-3.5 text-xs font-bold text-[#17231C] transition-colors hover:bg-[#ECFDF5] md:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#0B8A4B]" aria-hidden="true" />
                <span>Filter</span>
              </button>

              <label htmlFor="sort-select" className="sr-only">
                Urutkan produk
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-10 rounded-full border border-[#DDE6E0] bg-white px-3.5 text-xs font-bold text-[#17231C] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              >
                <option value="terlaris">Terlaris</option>
                <option value="termurah">Harga Termurah</option>
                <option value="rating">Rating Tertinggi</option>
              </select>
            </div>
          </div>

          {/* Tidy Inline Filter Bar */}
          <div
            className={`grid grid-cols-1 gap-3 rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:grid-cols-2 lg:grid-cols-5 ${
              showFiltersMobile ? 'grid' : 'hidden md:grid'
            }`}
          >
            <div>
              <label
                htmlFor="filter-category"
                className="mb-1 block text-xs font-semibold text-[#5B6B62]"
              >
                Kategori
              </label>
              <select
                id="filter-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-9 w-full rounded-xl border border-[#DDE6E0] bg-[#F4F7F5] px-2.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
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
              <label
                htmlFor="filter-kecamatan"
                className="mb-1 block text-xs font-semibold text-[#5B6B62]"
              >
                Kecamatan
              </label>
              <select
                id="filter-kecamatan"
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                className="h-9 w-full rounded-xl border border-[#DDE6E0] bg-[#F4F7F5] px-2.5 text-sm text-[#17231C] focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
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
              <label
                htmlFor="filter-min-price"
                className="mb-1 block text-xs font-semibold text-[#5B6B62]"
              >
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
                className="h-9 w-full rounded-xl border border-[#DDE6E0] bg-[#F4F7F5] px-3 text-sm tabular-nums text-[#17231C] placeholder:text-[#5B6B62] focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>

            <div>
              <label
                htmlFor="filter-max-price"
                className="mb-1 block text-xs font-semibold text-[#5B6B62]"
              >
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
                className="h-9 w-full rounded-xl border border-[#DDE6E0] bg-[#F4F7F5] px-3 text-sm tabular-nums text-[#17231C] placeholder:text-[#5B6B62] focus:border-[#0B8A4B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={resetFilters}
                disabled={!hasActiveFilter && sortBy === 'terlaris'}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#DDE6E0] bg-white px-3 text-sm font-semibold text-[#5B6B62] transition-colors hover:bg-[#ECFDF5] hover:text-[#0B8A4B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Product Grid */}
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
                  className="rounded-full bg-[#0B8A4B] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#065F46]"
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
                    className="rounded-full bg-[#0B8A4B] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#065F46]"
                  >
                    Reset Filter
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map((product) => {
                const maxStock = Math.max(0, Number(product.stok ?? 0));
                const outOfStock = maxStock <= 0;
                const qtyInCart = cartQtyMap.get(product.id) ?? 0;
                const hargaNum = Number(product.harga ?? 0);
                const coretNum = Number(product.harga_coret ?? 0);
                const hasDiscount = coretNum > hargaNum && hargaNum > 0;
                const discountPct = hasDiscount
                  ? Math.round(((coretNum - hargaNum) / coretNum) * 100)
                  : 0;

                const metaParts = [
                  product.categories?.nama || 'Umum',
                  product.stores?.kecamatan || null,
                ].filter(Boolean);

                const deliveryParts = [
                  product.stores?.bisa_cod ? 'COD' : null,
                  product.stores?.bisa_antar_lokal ? 'Antar Lokal' : null,
                ].filter(Boolean);

                return (
                  <article
                    key={product.id}
                    className="group flex flex-col overflow-hidden rounded-[20px] bg-white p-2.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(11,138,75,0.12)] sm:p-3"
                  >
                    {/* Inner rounded image frame (r_inner = 20 - 8 = 12px) */}
                    <Link
                      to={`/produk/${product.id}`}
                      className="relative block aspect-square w-full overflow-hidden rounded-xl bg-[#EEF6F1]"
                    >
                      <ProductImage
                        productId={product.id}
                        src={product.foto_url}
                        fallbackSrc={product.image_url}
                        emoji={product.emoji || product.categories?.emoji}
                        alt={product.nama}
                        emojiSizeClass="text-6xl"
                        className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                      />

                      {hasDiscount && discountPct > 0 && (
                        <span className="absolute left-2 top-2 rounded-lg bg-[#F59E0B] px-2 py-0.5 text-[11px] font-extrabold text-[#17231C] shadow-sm tabular-nums">
                          -{discountPct}%
                        </span>
                      )}

                      {outOfStock && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px]">
                          <span className="rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-[#17231C]">
                            Stok Habis
                          </span>
                        </div>
                      )}
                    </Link>

                    {/* Clean unboxed card content */}
                    <div className="flex flex-1 flex-col pt-3">
                      <p className="truncate text-[11px] font-medium text-[#5B6B62]">
                        {metaParts.join(' · ')}
                      </p>

                      <Link to={`/produk/${product.id}`} className="mt-1 block">
                        <h3 className="line-clamp-2 min-h-[2.5em] text-sm font-bold leading-snug text-[#17231C] transition-colors group-hover:text-[#0B8A4B]">
                          {product.nama}
                        </h3>
                      </Link>

                      <div className="mt-1 flex items-center gap-1 text-[11px] text-[#5B6B62]">
                        <BadgeCheck
                          className="h-3.5 w-3.5 shrink-0 text-[#0B8A4B]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{product.stores?.nama_toko || 'Toko UMKM'}</span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#5B6B62] tabular-nums">
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#17231C]">
                          <Star
                            className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]"
                            aria-hidden="true"
                          />
                          {Number(product.rating ?? 0).toFixed(1)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{product.terjual ?? 0} terjual</span>
                        {deliveryParts.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#065F46]">
                              {deliveryParts.join(' · ')}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Signature Grocery App Price + Circular Add / Inline Stepper */}
                      <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                        <div className="min-w-0">
                          {hasDiscount && (
                            <p className="truncate text-[11px] text-[#5B6B62] line-through tabular-nums">
                              {formatRupiah(coretNum)}
                            </p>
                          )}
                          <p className="truncate text-[15px] font-extrabold text-[#0B8A4B] tabular-nums sm:text-base">
                            {formatRupiah(hargaNum)}
                          </p>
                        </div>

                        {qtyInCart > 0 ? (
                          <div className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#0B8A4B] px-1 text-white shadow-[0_4px_12px_rgba(11,138,75,0.28)]">
                            <button
                              type="button"
                              onClick={() =>
                                qtyInCart <= 1
                                  ? removeItem(product.id)
                                  : updateQty(product.id, qtyInCart - 1)
                              }
                              aria-label={`Kurangi ${product.nama}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/20"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[18px] text-center text-xs font-extrabold tabular-nums">
                              {qtyInCart}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(product.id, qtyInCart + 1)}
                              disabled={qtyInCart >= maxStock}
                              aria-label={`Tambah ${product.nama}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/20 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(product)}
                            disabled={outOfStock}
                            aria-label={`Tambah ${product.nama} ke keranjang`}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B8A4B] text-white shadow-[0_4px_12px_rgba(11,138,75,0.25)] transition-all duration-200 hover:scale-105 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
                          >
                            <Plus className="h-5 w-5 stroke-[2.5]" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </BuyerLayout>
  );
}
