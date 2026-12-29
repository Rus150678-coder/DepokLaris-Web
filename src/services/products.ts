import { PRODUCT_IMAGES_BUCKET, supabase } from '../lib/supabase';
import type { Category, Product, Store } from '../types/database';
import { listCategories } from './categories';
import { getStoreById, listApprovedStores, listStores } from './stores';

const TABLE = 'products';

const SELECT_FIELDS =
  'id, store_id, category_id, nama, deskripsi, harga, harga_coret, stok, emoji, foto_url, varian, terjual, rating, aktif, created_at, image_url';

export type ProductWritePayload = {
  store_id: string;
  category_id: string | null;
  nama: string;
  deskripsi: string | null;
  harga: number;
  harga_coret: number | null;
  stok: number;
  foto_url: string | null;
  aktif: boolean;
};

export type ProductUpdatePayload = Omit<ProductWritePayload, 'store_id'>;

function attachRelations(
  products: Product[],
  stores: Store[],
  categories: Category[]
): Product[] {
  const storeMap = new Map<string, Store>();
  for (const store of stores) storeMap.set(store.id, store);

  const catMap = new Map<string, Category>();
  for (const cat of categories) catMap.set(cat.id, cat);

  return products.map((product) => {
    const store = storeMap.get(product.store_id) ?? null;
    const cat = product.category_id ? catMap.get(product.category_id) ?? null : null;
    return {
      ...product,
      categories: cat ? { id: cat.id, nama: cat.nama, emoji: cat.emoji } : null,
      stores: store
        ? {
            id: store.id,
            nama_toko: store.nama_toko,
            kecamatan: store.kecamatan,
            alamat: store.alamat,
            nomor_wa: store.nomor_wa,
            bisa_cod: store.bisa_cod,
            bisa_antar_lokal: store.bisa_antar_lokal,
            status: store.status,
            verification_status: store.verification_status,
          }
        : null,
    };
  });
}

/**
 * Buyer shop query: ONLY returns products where `aktif = true`
 * AND store `verification_status = 'approved'`.
 */
export async function listActiveProductsWithStores(): Promise<Product[]> {
  const [approvedStores, categories] = await Promise.all([
    listApprovedStores(),
    listCategories().catch(() => [] as Category[]),
  ]);

  if (approvedStores.length === 0) return [];

  const approvedStoreIds = approvedStores.map((s) => s.id);
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('aktif', true)
    .in('store_id', approvedStoreIds)
    .order('terjual', { ascending: false, nullsFirst: false });

  if (error) throw error;
  const products = (data as Product[]) ?? [];
  return attachRelations(products, approvedStores, categories);
}

export async function listAllProductsWithStores(): Promise<Product[]> {
  const [productsRes, stores, categories] = await Promise.all([
    supabase.from(TABLE).select(SELECT_FIELDS).order('nama', { ascending: true }),
    listStores(),
    listCategories().catch(() => [] as Category[]),
  ]);

  if (productsRes.error) throw productsRes.error;
  const products = (productsRes.data as Product[]) ?? [];
  return attachRelations(products, stores, categories);
}

export async function listProductsByStore(storeId: string): Promise<Product[]> {
  const [productsRes, categories] = await Promise.all([
    supabase
      .from(TABLE)
      .select(SELECT_FIELDS)
      .eq('store_id', storeId)
      .order('nama', { ascending: true }),
    listCategories().catch(() => [] as Category[]),
  ]);

  if (productsRes.error) throw productsRes.error;
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return ((productsRes.data as Product[]) ?? []).map((p) => {
    const cat = p.category_id ? catMap.get(p.category_id) ?? null : null;
    return {
      ...p,
      categories: cat ? { id: cat.id, nama: cat.nama, emoji: cat.emoji } : null,
    };
  });
}

export async function listProductsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .in('id', ids);

  if (error) throw error;
  return (data as Product[]) ?? [];
}

export async function getProductByIdWithStore(id: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const product = data as Product;
  const [store, categories] = await Promise.all([
    getStoreById(product.store_id).catch(() => null),
    listCategories().catch(() => [] as Category[]),
  ]);

  const cat = product.category_id
    ? categories.find((c) => c.id === product.category_id) ?? null
    : null;

  return {
    ...product,
    categories: cat ? { id: cat.id, nama: cat.nama, emoji: cat.emoji } : null,
    stores: store
      ? {
          id: store.id,
          nama_toko: store.nama_toko,
          kecamatan: store.kecamatan,
          alamat: store.alamat,
          nomor_wa: store.nomor_wa,
          bisa_cod: store.bisa_cod,
          bisa_antar_lokal: store.bisa_antar_lokal,
          status: store.status,
          verification_status: store.verification_status,
        }
      : null,
  };
}

export async function createProduct(payload: ProductWritePayload): Promise<Product> {
  const cleanPayload: ProductWritePayload = {
    store_id: payload.store_id,
    category_id: payload.category_id,
    nama: payload.nama,
    deskripsi: payload.deskripsi,
    harga: payload.harga,
    harga_coret: payload.harga_coret,
    stok: payload.stok,
    foto_url: payload.foto_url,
    aktif: payload.aktif,
  };

  const { data, error } = await supabase
    .from(TABLE)
    .insert(cleanPayload)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Product;
}

export async function updateProduct(
  id: string,
  payload: Partial<ProductUpdatePayload>
): Promise<Product> {
  const cleanPayload: Partial<ProductUpdatePayload> = {};
  if ('category_id' in payload) cleanPayload.category_id = payload.category_id;
  if ('nama' in payload && payload.nama !== undefined) cleanPayload.nama = payload.nama;
  if ('deskripsi' in payload) cleanPayload.deskripsi = payload.deskripsi;
  if ('harga' in payload && payload.harga !== undefined) cleanPayload.harga = payload.harga;
  if ('harga_coret' in payload) cleanPayload.harga_coret = payload.harga_coret;
  if ('stok' in payload && payload.stok !== undefined) cleanPayload.stok = payload.stok;
  if ('foto_url' in payload) cleanPayload.foto_url = payload.foto_url;
  if ('aktif' in payload && payload.aktif !== undefined) cleanPayload.aktif = payload.aktif;

  const { data, error } = await supabase
    .from(TABLE)
    .update(cleanPayload)
    .eq('id', id)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Product;
}

export async function setProductActive(id: string, aktif: boolean): Promise<Product> {
  return updateProduct(id, { aktif });
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Uploads a product image into the `product-images` bucket inside a folder
 * strictly named after `auth.uid()`.
 */
export async function uploadProductImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Format gambar harus JPG, PNG, WebP, atau GIF.');
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Ukuran gambar maksimal 5 MB.');
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Sesi akun tidak ditemukan. Silakan masuk kembali untuk mengunggah foto.');
  }

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const filename = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(filename, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(filename);
  return data.publicUrl;
}
