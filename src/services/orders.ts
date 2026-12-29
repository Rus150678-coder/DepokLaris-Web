import { supabase } from '../lib/supabase';
import type { Order, OrderItem, OrderStatus, Product, Profile, Store } from '../types/database';
import { listOrderItemsByOrderIds } from './orderItems';
import { listProductsByIds } from './products';
import { listProfiles } from './profiles';
import { listStores } from './stores';

const TABLE = 'orders';

const SELECT_FIELDS =
  'id, buyer_id, store_id, nama_penerima, nomor_wa, alamat, kecamatan, metode_kirim, ongkir, metode_bayar, subtotal, diskon, total, status, catatan, created_at';

export type CreateOrderPayload = {
  buyer_id: string;
  store_id: string;
  nama_penerima: string;
  nomor_wa: string;
  alamat: string;
  kecamatan: string;
  metode_kirim: string;
  ongkir: number;
  metode_bayar: string;
  subtotal: number;
  diskon: number;
  total: number;
  catatan: string | null;
};

async function enrichOrders(orders: Order[], includeProfiles = false): Promise<Order[]> {
  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.id);
  const [stores, items, profiles] = await Promise.all([
    listStores().catch(() => [] as Store[]),
    listOrderItemsByOrderIds(orderIds).catch(() => [] as OrderItem[]),
    includeProfiles ? listProfiles().catch(() => [] as Profile[]) : Promise.resolve([] as Profile[]),
  ]);

  const productIds = Array.from(
    new Set(items.map((i) => i.product_id).filter((id): id is string => Boolean(id)))
  );
  const productMap = new Map<
    string,
    Pick<Product, 'id' | 'nama' | 'foto_url' | 'image_url' | 'emoji'>
  >();
  if (productIds.length > 0) {
    const prodRows = await listProductsByIds(productIds).catch(() => [] as Product[]);
    for (const p of prodRows) {
      productMap.set(p.id, {
        id: p.id,
        nama: p.nama,
        foto_url: p.foto_url,
        image_url: p.image_url,
        emoji: p.emoji,
      });
    }
  }

  const storeMap = new Map<string, Store>();
  for (const s of stores) storeMap.set(s.id, s);

  const profileMap = new Map<string, Profile>();
  for (const p of profiles) profileMap.set(p.id, p);

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const item of items) {
    const enrichedItem: OrderItem = {
      ...item,
      products: item.product_id ? productMap.get(item.product_id) ?? null : null,
    };
    const arr = itemsByOrder.get(item.order_id) ?? [];
    arr.push(enrichedItem);
    itemsByOrder.set(item.order_id, arr);
  }

  return orders.map((order) => {
    const store = storeMap.get(order.store_id) ?? null;
    const profile = profileMap.get(order.buyer_id) ?? null;
    return {
      ...order,
      stores: store
        ? { id: store.id, nama_toko: store.nama_toko, kecamatan: store.kecamatan }
        : null,
      profiles: profile
        ? {
            id: profile.id,
            nama: profile.nama,
            nomor_wa: profile.nomor_wa,
            kecamatan: profile.kecamatan,
            alamat: profile.alamat,
          }
        : null,
      order_items: itemsByOrder.get(order.id) ?? [],
    };
  });
}

export async function listAllOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return enrichOrders((data as Order[]) ?? [], true);
}

export async function listOrdersByBuyer(buyerId: string): Promise<Order[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('buyer_id', buyerId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return enrichOrders((data as Order[]) ?? [], false);
}

export async function listOrdersByStore(storeId: string): Promise<Order[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('store_id', storeId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return enrichOrders((data as Order[]) ?? [], true);
}

/**
 * Inserts an order using the exact live columns.
 * Does NOT send `status` so the database default (`menunggu`) applies.
 * Never sends kode_order, alamat_kirim, or updated_at.
 */
export async function createOrder(payload: CreateOrderPayload): Promise<Order> {
  const cleanPayload = {
    buyer_id: payload.buyer_id,
    store_id: payload.store_id,
    nama_penerima: payload.nama_penerima.trim(),
    nomor_wa: payload.nomor_wa.trim(),
    alamat: payload.alamat.trim(),
    kecamatan: payload.kecamatan.trim(),
    metode_kirim: payload.metode_kirim,
    ongkir: Math.round(Number(payload.ongkir)),
    metode_bayar: payload.metode_bayar,
    subtotal: Math.round(Number(payload.subtotal)),
    diskon: Math.round(Number(payload.diskon)),
    total: Math.round(Number(payload.total)),
    catatan: payload.catatan ? payload.catatan.trim() : null,
  };

  const { data, error } = await supabase
    .from(TABLE)
    .insert(cleanPayload)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Order;
}

/**
 * Deletes an order row (used to roll back when order_items insert fails).
 */
export async function deleteOrder(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ status })
    .eq('id', id)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Order;
}
