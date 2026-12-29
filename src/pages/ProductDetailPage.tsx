import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Minus, Phone, Plus, ShoppingCart, Star, Store } from 'lucide-react';
import { BuyerLayout } from '../components/BuyerLayout';
import { EmptyState } from '../components/EmptyState';
import { ProductImage } from '../components/ProductImage';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { formatDateShort, formatRupiah, getErrorMessage } from '../lib/format';
import { getProductByIdWithStore } from '../services/products';
import { listReviewsByProduct } from '../services/reviews';
import type { Product, Review } from '../types/database';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { success, error: toastError } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const [data, reviewRows] = await Promise.all([
          getProductByIdWithStore(id),
          listReviewsByProduct(id).catch(() => [] as Review[]),
        ]);
        if (!active) return;
        setProduct(data);
        setReviews(reviewRows);
        setQty(1);
      } catch (err) {
        if (!active) return;
        const msg = getErrorMessage(err);
        setErrorMsg(msg);
        toastError('Gagal memuat detail produk', msg);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleAddToCart = () => {
    if (!product || Number(product.stok ?? 0) <= 0) return;
    addItem(product, qty);
    success('Masuk ke keranjang', `${qty}× ${product.nama} ditambahkan.`);
  };

  const handleBuyNow = () => {
    if (!product || Number(product.stok ?? 0) <= 0) return;
    addItem(product, qty);
    navigate('/keranjang');
  };

  const isUnavailable =
    Boolean(errorMsg) ||
    !product ||
    !product.aktif ||
    !product.stores ||
    product.stores.verification_status !== 'approved';

  const hasDiscount =
    product &&
    product.harga_coret !== null &&
    product.harga_coret !== undefined &&
    Number(product.harga_coret) > Number(product.harga);

  return (
    <BuyerLayout>
      <div className="mb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] transition-colors duration-200 hover:text-[#0B8A4B]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Katalog</span>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="aspect-[4/3] animate-pulse rounded-2xl bg-[#ECFDF5] lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-7 w-40 animate-pulse rounded bg-slate-200" />
            <div className="h-24 w-full animate-pulse rounded-2xl bg-slate-200" />
          </div>
        </div>
      ) : isUnavailable || !product ? (
        <EmptyState
          emoji="🛍️"
          title="Produk tidak tersedia"
          description={
            errorMsg ||
            'Produk ini tidak ditemukan, dinonaktifkan, atau tokonya belum terverifikasi.'
          }
          action={
            <Link
              to="/"
              className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46]"
            >
              Jelajahi Produk Lain
            </Link>
          }
        />
      ) : (
        <div className="space-y-10">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Gallery & Description */}
            <div className="space-y-6 lg:col-span-7">
              <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]">
                <div className="aspect-[4/3] w-full bg-[#ECFDF5]">
                  <ProductImage
                    src={product.foto_url}
                    fallbackSrc={product.image_url}
                    emoji={product.emoji || product.categories?.emoji}
                    emojiSizeClass="text-7xl"
                    alt={product.nama}
                    className="h-full w-full"
                  />
                </div>
              </div>

              {product.deskripsi && (
                <section className="rounded-2xl bg-white p-6 shadow-[0_2px_16px_rgba(15,23,42,0.06)]">
                  <h2 className="text-base font-bold text-[#1E293B]">Deskripsi Produk</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#64748B]">
                    {product.deskripsi}
                  </p>
                </section>
              )}
            </div>

            {/* Contiguous Purchase Module */}
            <div className="space-y-6 rounded-2xl bg-white p-6 shadow-[0_2px_16px_rgba(15,23,42,0.06)] lg:sticky lg:top-24 lg:col-span-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#0B8A4B]">
                  <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5">
                    {product.categories?.nama || 'Umum'}
                  </span>
                  {product.stores?.kecamatan && (
                    <span className="text-[#64748B]">· {product.stores.kecamatan}</span>
                  )}
                </div>

                <h1 className="mt-2.5 text-2xl font-bold leading-snug text-[#1E293B]">
                  {product.nama}
                </h1>

                <div className="mt-3 flex items-baseline gap-2.5">
                  <p className="text-2xl font-extrabold text-[#0B8A4B] tabular-nums">
                    {formatRupiah(product.harga)}
                  </p>
                  {hasDiscount && (
                    <p className="text-sm text-[#64748B] line-through tabular-nums">
                      {formatRupiah(product.harga_coret)}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[#64748B] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#1E293B]">
                    <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                    {Number(product.rating ?? 0).toFixed(1)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>{product.terjual ?? 0} terjual</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span
                    className={
                      Number(product.stok ?? 0) > 0
                        ? 'text-[#1E293B]'
                        : 'font-semibold text-red-600'
                    }
                  >
                    {Number(product.stok ?? 0) > 0
                      ? `Stok tersedia: ${product.stok}`
                      : 'Stok habis'}
                  </span>
                </div>
              </div>

              {/* Quantity Stepper */}
              <div className="border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#1E293B]">Jumlah Pembelian</span>
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                      disabled={qty <= 1 || Number(product.stok ?? 0) <= 0}
                      aria-label="Kurangi jumlah"
                      className="flex h-9 w-9 items-center justify-center rounded-l-xl text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B] disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-[2.5rem] text-center text-sm font-semibold tabular-nums">
                      {Number(product.stok ?? 0) > 0 ? qty : 0}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQty((prev) => Math.min(Number(product.stok ?? 0), prev + 1))
                      }
                      disabled={
                        qty >= Number(product.stok ?? 0) || Number(product.stok ?? 0) <= 0
                      }
                      aria-label="Tambah jumlah"
                      className="flex h-9 w-9 items-center justify-center rounded-r-xl text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B] disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-[#64748B]">Subtotal</span>
                  <span className="font-bold text-[#1E293B] tabular-nums">
                    {formatRupiah(
                      Number(product.harga) * (Number(product.stok ?? 0) > 0 ? qty : 0)
                    )}
                  </span>
                </div>

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={Number(product.stok ?? 0) <= 0}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#0B8A4B] bg-white px-4 text-sm font-semibold text-[#0B8A4B] transition-colors duration-200 hover:bg-[#ECFDF5] disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                  >
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    <span>Keranjang</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    disabled={Number(product.stok ?? 0) <= 0}
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {Number(product.stok ?? 0) > 0 ? 'Beli Sekarang' : 'Stok Habis'}
                  </button>
                </div>
              </div>

              {/* Store info */}
              {product.stores && (
                <div className="border-t border-slate-100 pt-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#0B8A4B]">
                      <Store className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1 text-sm">
                      <p className="font-bold text-[#1E293B]">{product.stores.nama_toko}</p>
                      {(product.stores.kecamatan || product.stores.alamat) && (
                        <p className="flex items-start gap-1.5 text-xs text-[#64748B]">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
                          <span>
                            {[product.stores.alamat, product.stores.kecamatan]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </p>
                      )}
                      {product.stores.nomor_wa && (
                        <p className="flex items-center gap-1.5 text-xs text-[#64748B] tabular-nums">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
                          <span>{product.stores.nomor_wa}</span>
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1.5 text-[11px] font-semibold">
                        <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[#065F46]">
                          {product.stores.bisa_cod ? 'COD' : 'Non-COD'}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-blue-700">
                          {product.stores.bisa_antar_lokal
                            ? 'Antar Lokal'
                            : 'Pengiriman Reguler'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Reviews */}
          <section className="rounded-2xl bg-white p-6 shadow-[0_2px_16px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-base font-bold text-[#1E293B]">
                Ulasan Pembeli ({reviews.length})
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Diurutkan terbaru
              </span>
            </div>

            {reviews.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">
                Belum ada ulasan untuk produk ini.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {reviews.map((rev) => (
                  <li key={rev.id} className="py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          Pembeli DepokLaris
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-700 tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                          {rev.bintang}/5
                        </span>
                      </div>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatDateShort(rev.created_at)}
                      </span>
                    </div>
                    {rev.komentar && (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                        {rev.komentar}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </BuyerLayout>
  );
}
