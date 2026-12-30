import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Trash2 } from 'lucide-react';
import { BuyerLayout } from '../components/BuyerLayout';
import { EmptyState } from '../components/EmptyState';
import { LocationPinPicker } from '../components/LocationPinPicker';
import { ProductImage } from '../components/ProductImage';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { DEPOK_KECAMATAN, formatRupiah, getErrorMessage, shortOrderId } from '../lib/format';
import { isValidCoordPair, isWithinDepokBounds, type GeoCoords } from '../lib/geo';
import { isValidIndonesianMobile, type CompletedOrderSummary } from '../lib/whatsapp';
import { saveLastCheckoutOrders } from './CheckoutSuccessPage';
import { createOrder, deleteOrder } from '../services/orders';
import { createOrderItems } from '../services/orderItems';
import { listProductsByIds } from '../services/products';
import { getProfileLocation, updateOwnProfile } from '../services/profiles';
import { listApprovedStores } from '../services/stores';
import { supabase } from '../lib/supabase';
import type { CartItem } from '../types/database';

type MetodeBayar = 'COD' | 'Transfer';
type MetodeKirim = 'Antar Lokal' | 'Ambil Sendiri' | 'Same Day';

const METODE_KIRIM_OPTIONS: MetodeKirim[] = ['Antar Lokal', 'Ambil Sendiri', 'Same Day'];
const METODE_BAYAR_OPTIONS: MetodeBayar[] = ['COD', 'Transfer'];

interface CheckoutFieldErrors {
  namaPenerima?: string;
  nomorWa?: string;
  alamat?: string;
  kecamatan?: string;
  pin?: string;
  metodeKirim?: string;
  metodeBayar?: string;
}

export function CartPage() {
  const { items, subtotal, updateQty, removeItem, clearCart } = useCart();
  const { user, profile } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();

  const [namaPenerima, setNamaPenerima] = useState('');
  const [nomorWa, setNomorWa] = useState('');
  const [alamat, setAlamat] = useState('');
  const [patokan, setPatokan] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [pinCoords, setPinCoords] = useState<GeoCoords | null>(null);
  const [metodeKirim, setMetodeKirim] = useState<MetodeKirim>('Antar Lokal');
  const [metodeBayar, setMetodeBayar] = useState<MetodeBayar>('COD');
  const [catatan, setCatatan] = useState('');
  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  // Prefill from logged-in user profile + optional saved GPS columns
  useEffect(() => {
    if (!profile) return;
    if (profile.nama && !namaPenerima) setNamaPenerima(profile.nama);
    if (profile.nomor_wa && !nomorWa) setNomorWa(profile.nomor_wa);
    if (profile.alamat && !alamat) setAlamat(profile.alamat);
    if (profile.kecamatan && !kecamatan) setKecamatan(profile.kecamatan);
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    getProfileLocation(user.id).then((loc) => {
      if (!active || !loc) return;
      if (loc.alamat_detail) {
        setAlamat((prev) => prev || loc.alamat_detail || '');
      }
      if (loc.patokan) {
        setPatokan((prev) => prev || loc.patokan || '');
      }
      if (isValidCoordPair(loc.latitude, loc.longitude)) {
        setPinCoords((prev) =>
          prev ?? { lat: loc.latitude as number, lng: loc.longitude as number }
        );
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const groupedByStore = useMemo(() => {
    const map = new Map<
      string,
      {
        storeId: string;
        storeName: string;
        kecamatan: string | null;
        sellerWa: string | null;
        hasValidWa: boolean;
        bisaCod: boolean;
        bisaAntarLokal: boolean;
        items: CartItem[];
        subtotal: number;
      }
    >();

    for (const item of items) {
      const storeId = item.product.store_id;
      const existing = map.get(storeId);
      const lineTotal = Math.round(Number(item.product.harga)) * Math.round(item.qty);
      if (existing) {
        existing.items.push(item);
        existing.subtotal += lineTotal;
      } else {
        const wa = item.product.stores?.nomor_wa ?? null;
        map.set(storeId, {
          storeId,
          storeName: item.product.stores?.nama_toko || 'Toko UMKM Depok',
          kecamatan: item.product.stores?.kecamatan || null,
          sellerWa: wa,
          hasValidWa: isValidIndonesianMobile(wa),
          bisaCod: item.product.stores?.bisa_cod ?? true,
          bisaAntarLokal: item.product.stores?.bisa_antar_lokal ?? false,
          items: [item],
          subtotal: lineTotal,
        });
      }
    }

    return Array.from(map.values());
  }, [items]);

  const codAvailableForAll = useMemo(
    () => groupedByStore.every((group) => group.bisaCod),
    [groupedByStore]
  );

  const storesMissingWa = useMemo(
    () => groupedByStore.filter((group) => !group.hasValidWa),
    [groupedByStore]
  );

  const ongkirPerStore = metodeKirim === 'Ambil Sendiri' ? 0 : 10000;
  const totalOngkir = ongkirPerStore * groupedByStore.length;
  const totalDiskon = 0;
  const integerSubtotal = Math.round(subtotal);
  const grandTotal = integerSubtotal + totalOngkir - totalDiskon;

  const clearFieldError = (field: keyof CheckoutFieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateCheckoutForm = (): boolean => {
    const errors: CheckoutFieldErrors = {};
    if (!namaPenerima.trim()) errors.namaPenerima = 'Nama penerima wajib diisi.';
    if (!nomorWa.trim()) errors.nomorWa = 'Nomor WhatsApp wajib diisi.';
    if (!alamat.trim()) errors.alamat = 'Alamat lengkap wajib diisi.';
    if (!kecamatan.trim()) errors.kecamatan = 'Pilih kecamatan di Depok.';
    if (!pinCoords) {
      errors.pin = 'Tandai titik lokasi pengantaran di peta.';
    } else if (!isWithinDepokBounds(pinCoords.lat, pinCoords.lng)) {
      errors.pin = 'Lokasi di luar wilayah Depok';
    }
    if (!METODE_KIRIM_OPTIONS.includes(metodeKirim)) {
      errors.metodeKirim = 'Pilih metode pengiriman.';
    }
    if (!METODE_BAYAR_OPTIONS.includes(metodeBayar)) {
      errors.metodeBayar = 'Pilih metode pembayaran.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCheckout = async () => {
    if (!user) {
      toastError('Silakan masuk terlebih dahulu', 'Anda harus masuk untuk menyelesaikan checkout.');
      navigate(`/login?returnTo=${encodeURIComponent('/keranjang')}`);
      return;
    }

    if (items.length === 0) return;

    if (!validateCheckoutForm()) {
      toastError('Data belum lengkap', 'Periksa kolom yang wajib diisi pada formulir checkout.');
      return;
    }

    if (metodeBayar === 'COD' && !codAvailableForAll) {
      toastError(
        'COD tidak tersedia',
        'Salah satu toko di keranjang tidak mendukung COD. Pilih Transfer.'
      );
      return;
    }

    if (storesMissingWa.length > 0) {
      toastError(
        'Penjual belum melengkapi WhatsApp',
        `Checkout diblokir untuk toko: ${storesMissingWa.map((s) => s.storeName).join(', ')}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const productIds = items.map((i) => i.product.id);
      const [liveProducts, approvedStores] = await Promise.all([
        listProductsByIds(productIds),
        listApprovedStores(),
      ]);
      const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
      const approvedStoreMap = new Map(approvedStores.map((s) => [s.id, s]));
      const completedOrders: CompletedOrderSummary[] = [];

      for (const group of groupedByStore) {
        const liveStore = approvedStoreMap.get(group.storeId);
        if (!liveStore) {
          throw new Error(
            `Toko "${group.storeName}" sedang tidak aktif atau belum terverifikasi.`
          );
        }
        if (!isValidIndonesianMobile(liveStore.nomor_wa)) {
          throw new Error(
            `Penjual belum melengkapi WhatsApp (${group.storeName}). Hapus produk dari toko ini untuk melanjutkan checkout.`
          );
        }

        const verifiedItems = group.items.map((item) => {
          const live = liveMap.get(item.product.id);
          if (!live || !live.aktif) {
            throw new Error(`Produk "${item.product.nama}" sudah tidak tersedia.`);
          }
          const qtyInt = Math.round(item.qty);
          if (qtyInt > Number(live.stok)) {
            throw new Error(`Stok "${live.nama}" tidak mencukupi (tersisa ${live.stok}).`);
          }
          const hargaInt = Math.round(Number(live.harga));
          return {
            product_id: item.product.id,
            nama_produk: live.nama,
            varian:
              typeof item.varian === 'string' && item.varian.trim()
                ? item.varian.trim()
                : 'Reguler',
            harga: hargaInt,
            jumlah: qtyInt,
          };
        });

        const orderSubtotal = verifiedItems.reduce((sum, it) => sum + it.harga * it.jumlah, 0);
        const orderOngkir = metodeKirim === 'Ambil Sendiri' ? 0 : 10000;
        const orderDiskon = 0;
        const orderTotal = orderSubtotal + orderOngkir - orderDiskon;

        // Do NOT send status — let database default 'menunggu' apply
        const createdOrder = await createOrder({
          buyer_id: user.id,
          store_id: group.storeId,
          nama_penerima: namaPenerima.trim(),
          nomor_wa: nomorWa.trim(),
          alamat: alamat.trim(),
          kecamatan: kecamatan.trim(),
          metode_kirim: metodeKirim,
          ongkir: orderOngkir,
          metode_bayar: metodeBayar,
          subtotal: orderSubtotal,
          diskon: orderDiskon,
          total: orderTotal,
          catatan: catatan.trim() || null,
          latitude: pinCoords?.lat ?? null,
          longitude: pinCoords?.lng ?? null,
        });

        try {
          await createOrderItems(
            verifiedItems.map((it) => ({
              order_id: createdOrder.id,
              product_id: it.product_id,
              nama_produk: it.nama_produk,
              varian: it.varian,
              harga: it.harga,
              jumlah: it.jumlah,
            }))
          );
        } catch (itemErr) {
          // Roll back created order row when order_items insert fails
          await deleteOrder(createdOrder.id).catch(() => {});
          throw itemErr;
        }

        const approvedStore = approvedStoreMap.get(group.storeId);
        // Non-blocking Realtime broadcast ping for immediate seller web console alerts
        try {
          const pingChannel = supabase.channel(`seller-orders-ping:${group.storeId}`);
          pingChannel.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              pingChannel
                .send({
                  type: 'broadcast',
                  event: 'new_order',
                  payload: {
                    id: createdOrder.id,
                    store_id: group.storeId,
                    total: orderTotal,
                    nama_penerima: namaPenerima.trim(),
                  },
                })
                .finally(() => {
                  setTimeout(() => supabase.removeChannel(pingChannel), 500);
                });
            }
          });
        } catch {
          // Never block checkout completion on notification ping
        }

        completedOrders.push({
          orderId: createdOrder.id,
          shortId: shortOrderId(createdOrder.id),
          storeId: group.storeId,
          storeName: approvedStore?.nama_toko || group.storeName,
          sellerWa: approvedStore?.nomor_wa ?? null,
          buyerName: namaPenerima.trim(),
          alamat: alamat.trim(),
          patokan: patokan.trim() || null,
          kecamatan: kecamatan.trim(),
          latitude: pinCoords?.lat ?? null,
          longitude: pinCoords?.lng ?? null,
          ongkir: orderOngkir,
          subtotal: orderSubtotal,
          total: orderTotal,
          metodeBayar,
          metodeKirim,
          items: verifiedItems.map((it) => ({
            nama_produk: it.nama_produk,
            jumlah: it.jumlah,
            harga: it.harga,
            varian: it.varian,
          })),
        });
      }

      // Best-effort save updated buyer address/pin back to profile for next checkout
      if (pinCoords) {
        updateOwnProfile(user.id, {
          alamat: alamat.trim(),
          alamat_detail: alamat.trim(),
          patokan: patokan.trim() || null,
          kecamatan: kecamatan.trim(),
          latitude: pinCoords.lat,
          longitude: pinCoords.lng,
        }).catch(() => {});
      }

      clearCart();
      saveLastCheckoutOrders(completedOrders);
      success(
        'Pesanan berhasil dibuat',
        `${groupedByStore.length} pesanan telah dikirim dengan status menunggu.`
      );
      navigate('/checkout-sukses', { state: { orders: completedOrders }, replace: true });
    } catch (err) {
      toastError('Gagal membuat pesanan', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BuyerLayout>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] transition-colors duration-200 hover:text-[#0B8A4B]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Lanjut Belanja</span>
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            Keranjang Belanja
          </h1>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          emoji="🛒"
          title="Keranjang belanja Anda masih kosong"
          description="Tambahkan produk lokal favorit dari katalog UMKM Depok untuk mulai memesan."
          action={
            <Link
              to="/"
              className="rounded-xl bg-[#0B8A4B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46]"
            >
              Mulai Belanja
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Items grouped by store */}
          <div className="space-y-4 lg:col-span-7">
            {groupedByStore.map((group) => (
              <div
                key={group.storeId}
                className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]"
              >
                <div className="flex items-center justify-between border-b border-[#0B8A4B]/10 bg-[#ECFDF5] px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#1E293B]">
                      {group.storeName}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {[
                        group.kecamatan,
                        group.bisaCod ? 'Mendukung COD' : 'Non-COD',
                        group.bisaAntarLokal ? 'Antar Lokal' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-[#065F46] tabular-nums">
                    {formatRupiah(group.subtotal)}
                  </p>
                </div>

                {!group.hasValidWa && (
                  <div
                    role="alert"
                    className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs font-semibold text-amber-800"
                  >
                    Penjual belum melengkapi WhatsApp — checkout tidak dapat dilakukan untuk toko
                    ini.
                  </div>
                )}

                <ul className="divide-y divide-slate-100">
                  {group.items.map(({ product, qty, varian }) => (
                    <li
                      key={product.id}
                      className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
                    >
                      <Link
                        to={`/produk/${product.id}`}
                        className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-[#ECFDF5]"
                      >
                        <ProductImage
                          src={product.foto_url}
                          fallbackSrc={product.image_url}
                          emoji={product.emoji || product.categories?.emoji}
                          alt={product.nama}
                          className="h-full w-full"
                        />
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/produk/${product.id}`}
                          className="line-clamp-1 text-sm font-semibold text-[#1E293B] transition-colors duration-200 hover:text-[#0B8A4B]"
                        >
                          {product.nama}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          {product.categories?.nama || 'Umum'} · Varian {varian || 'Reguler'} · Stok{' '}
                          {product.stok}
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#0B8A4B] tabular-nums">
                          {formatRupiah(product.harga)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white">
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, qty - 1)}
                            aria-label={`Kurangi jumlah ${product.nama}`}
                            className="flex h-8 w-8 items-center justify-center rounded-l-xl text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[2.25rem] text-center text-sm font-semibold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, qty + 1)}
                            disabled={qty >= product.stok}
                            aria-label={`Tambah jumlah ${product.nama}`}
                            className="flex h-8 w-8 items-center justify-center rounded-r-xl text-[#1E293B] transition-colors duration-200 hover:bg-[#ECFDF5] hover:text-[#0B8A4B] disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(product.id)}
                          aria-label={`Hapus ${product.nama}`}
                          className="rounded-xl p-2 text-slate-400 transition-colors duration-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Checkout Form & Summary */}
          <div className="space-y-4 rounded-2xl bg-white p-6 shadow-[0_2px_16px_rgba(15,23,42,0.06)] lg:sticky lg:top-24 lg:col-span-5">
            <h2 className="text-base font-bold text-[#1E293B]">Detail Checkout</h2>

            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="checkout-nama"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Nama Penerima <span className="text-red-600">*</span>
                </label>
                <input
                  id="checkout-nama"
                  type="text"
                  value={namaPenerima}
                  onChange={(e) => {
                    setNamaPenerima(e.target.value);
                    clearFieldError('namaPenerima');
                  }}
                  placeholder="Nama lengkap penerima pesanan"
                  className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-[#1E293B] transition-colors duration-200 focus:outline-none focus:ring-2 ${
                    fieldErrors.namaPenerima
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/15'
                  }`}
                />
                {fieldErrors.namaPenerima && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.namaPenerima}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-wa"
                  className="mb-1 block text-sm font-medium text-[#1E293B]"
                >
                  Nomor WhatsApp <span className="text-red-600">*</span>
                </label>
                <input
                  id="checkout-wa"
                  type="tel"
                  value={nomorWa}
                  onChange={(e) => {
                    setNomorWa(e.target.value);
                    clearFieldError('nomorWa');
                  }}
                  placeholder="0812xxxxxxxx"
                  className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-[#1E293B] transition-colors duration-200 focus:outline-none focus:ring-2 ${
                    fieldErrors.nomorWa
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/15'
                  }`}
                />
                {fieldErrors.nomorWa && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.nomorWa}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-kecamatan"
                  className="mb-1 block text-sm font-medium text-[#1E293B]"
                >
                  Kecamatan <span className="text-red-600">*</span>
                </label>
                <select
                  id="checkout-kecamatan"
                  value={kecamatan}
                  onChange={(e) => {
                    setKecamatan(e.target.value);
                    clearFieldError('kecamatan');
                  }}
                  className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-[#1E293B] transition-colors duration-200 focus:outline-none focus:ring-2 ${
                    fieldErrors.kecamatan
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/15'
                  }`}
                >
                  <option value="">Pilih Kecamatan (Depok)</option>
                  {DEPOK_KECAMATAN.map((kec) => (
                    <option key={kec} value={kec}>
                      {kec}
                    </option>
                  ))}
                </select>
                {fieldErrors.kecamatan && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.kecamatan}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-alamat"
                  className="mb-1 block text-sm font-medium text-[#1E293B]"
                >
                  Alamat Lengkap <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="checkout-alamat"
                  rows={2}
                  value={alamat}
                  onChange={(e) => {
                    setAlamat(e.target.value);
                    clearFieldError('alamat');
                  }}
                  placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan..."
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#1E293B] transition-colors duration-200 focus:outline-none focus:ring-2 ${
                    fieldErrors.alamat
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-200 focus:border-[#0B8A4B] focus:ring-[#0B8A4B]/15'
                  }`}
                />
                {fieldErrors.alamat && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.alamat}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-patokan"
                  className="mb-1 block text-sm font-medium text-[#1E293B]"
                >
                  Patokan <span className="text-xs font-normal text-[#64748B]">(opsional)</span>
                </label>
                <input
                  id="checkout-patokan"
                  type="text"
                  value={patokan}
                  onChange={(e) => setPatokan(e.target.value)}
                  placeholder="Contoh: rumah pagar hijau, seberang masjid"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#1E293B] transition-colors duration-200 focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/15"
                />
              </div>

              <LocationPinPicker
                label="Titik Lokasi Pengantaran"
                value={pinCoords}
                onChange={(coords) => {
                  setPinCoords(coords);
                  clearFieldError('pin');
                }}
                error={fieldErrors.pin}
                heightClass="h-56"
              />

              <div>
                <label
                  htmlFor="metode-kirim"
                  className="mb-1 block text-sm font-medium text-[#1E293B]"
                >
                  Metode Kirim <span className="text-red-600">*</span>
                </label>
                <select
                  id="metode-kirim"
                  value={metodeKirim}
                  onChange={(e) => {
                    setMetodeKirim(e.target.value as MetodeKirim);
                    clearFieldError('metodeKirim');
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#1E293B] transition-colors duration-200 focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/15"
                >
                  {METODE_KIRIM_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt} {opt === 'Ambil Sendiri' ? '(Rp0)' : '(Rp10.000/toko)'}
                    </option>
                  ))}
                </select>
                {fieldErrors.metodeKirim && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.metodeKirim}</p>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-sm font-medium text-[#1E293B]">
                  Metode Bayar <span className="text-red-600">*</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {METODE_BAYAR_OPTIONS.map((method) => {
                    const disabled = method === 'COD' && !codAvailableForAll;
                    return (
                      <label
                        key={method}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors duration-200 ${
                          metodeBayar === method
                            ? 'border-[#0B8A4B] bg-[#ECFDF5] text-[#065F46]'
                            : 'border-slate-200 bg-white text-[#1E293B] hover:bg-slate-50'
                        } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                      >
                        <input
                          type="radio"
                          name="metode_bayar"
                          value={method}
                          disabled={disabled}
                          checked={metodeBayar === method}
                          onChange={() => {
                            setMetodeBayar(method);
                            clearFieldError('metodeBayar');
                          }}
                          className="accent-[#0B8A4B]"
                        />
                        <span className="font-semibold">{method}</span>
                      </label>
                    );
                  })}
                </div>
                {!codAvailableForAll && (
                  <p className="mt-1 text-xs text-amber-700">
                    Salah satu toko di keranjang tidak mendukung COD.
                  </p>
                )}
                {fieldErrors.metodeBayar && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.metodeBayar}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="catatan-order"
                  className="mb-1 block text-sm font-medium text-[#1E293B]"
                >
                  Catatan (opsional)
                </label>
                <input
                  id="catatan-order"
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: tanpa sambal, titip di satpam"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#1E293B] transition-colors duration-200 focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/15"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal Produk ({groupedByStore.length} toko)</span>
                <span className="font-medium text-[#1E293B] tabular-nums">{formatRupiah(integerSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>Ongkir ({metodeKirim})</span>
                <span className="font-medium text-[#1E293B] tabular-nums">{formatRupiah(totalOngkir)}</span>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>Diskon</span>
                <span className="font-medium text-[#1E293B] tabular-nums">{formatRupiah(totalDiskon)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2.5 text-base font-bold text-[#1E293B]">
                <span>Total Bayar</span>
                <span className="text-[#0B8A4B] tabular-nums">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>

            {storesMissingWa.length > 0 && (
              <p
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-amber-800"
              >
                Penjual belum melengkapi WhatsApp ({storesMissingWa.map((s) => s.storeName).join(', ')}
                ). Hapus produk dari toko tersebut untuk melanjutkan checkout.
              </p>
            )}

            {!user && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                Anda belum masuk. Klik tombol di bawah untuk masuk atau daftar terlebih dahulu — isi
                keranjang tetap tersimpan.
              </p>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              disabled={submitting || (Boolean(user) && storesMissingWa.length > 0)}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0B8A4B] px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Memproses Pesanan...'
                : user
                  ? 'Buat Pesanan Sekarang'
                  : 'Masuk untuk Checkout'}
            </button>
          </div>
        </div>
      )}
    </BuyerLayout>
  );
}
