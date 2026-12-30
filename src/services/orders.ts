import { supabase } from '../lib/supabase';
import type { Order, OrderItem, OrderStatus, Product, Profile, Store } from '../types/database';
import { listOrderItemsByOrderIds } from './orderItems';
import { listProductsByIds } from './products';
import { isUnknownColumnError, listProfiles } from './profiles';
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
  latitude?: number | null;
  longitude?: number | null;
};

async function fetchOrderLocationsMap(
  orderIds: string[]
): Promise<Map<string, { latitude: number | null; longitude: number | null }>> {
  const map = new Map<string, { latitude: number | null; longitude: number | null }>();
  if (orderIds.length === 0) return map;
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .select('id, latitude, longitude')
      .in('id', orderIds);

    if (error || !data) return map;
    for (const row of data as Array<{ id: string; latitude?: unknown; longitude?: unknown }>) {
      map.set(row.id, {
        latitude: typeof row.latitude === 'number' ? row.latitude : null,
        longitude: typeof row.longitude === 'number' ? row.longitude : null,
      });
    }
  } catch {
    // Ignore when optional columns have not been migrated yet
  }
  return map;
}

async function enrichOrders(orders: Order[], includeProfiles = false): Promise<Order[]> {
  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.id);
  const [stores, items, profiles, locationsMap] = await Promise.all([
    listStores().catch(() => [] as Store[]),
    listOrderItemsByOrderIds(orderIds).catch(() => [] as OrderItem[]),
    includeProfiles ? listProfiles().catch(() => [] as Profile[]) : Promise.resolve([] as Profile[]),
    fetchOrderLocationsMap(orderIds),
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
    const loc = locationsMap.get(order.id);
    return {
      ...order,
      latitude: loc?.latitude ?? order.latitude ?? null,
      longitude: loc?.longitude ?? order.longitude ?? null,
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
  let cleanPayload: Record<string, unknown> = {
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

  if (typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)) {
    cleanPayload.latitude = payload.latitude;
  }
  if (typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)) {
    cleanPayload.longitude = payload.longitude;
  }

  let data: unknown = null;
  let error: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await supabase
      .from(TABLE)
      .insert(cleanPayload)
      .select(SELECT_FIELDS)
      .single();

    data = res.data;
    error = res.error;

    if (!error || !isUnknownColumnError(error)) break;
    const next = { ...cleanPayload };
    delete next.latitude;
    delete next.longitude;
    cleanPayload = next;
  }

  if (error) throw error;
  return {
    ...(data as Order),
    latitude:
      typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
        ? payload.latitude
        : null,
    longitude:
      typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
        ? payload.longitude
        : null,
  };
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

export interface CompletedOrdersCommissionResult {
  orders: Order[];
  columnsMissing: boolean;
}

/**
 * Fetches completed (`status = 'selesai'`) orders for the Admin Commission page.
 * Queries verified base columns first so it never fails if commission columns
 * have not been migrated yet, then enriches from `commission_rate`/`commission_amount`
 * (or falls back to `komisi_persen`/`komisi_nominal`).
 */
export async function listCompletedOrdersWithCommission(): Promise<CompletedOrdersCommissionResult> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('status', 'selesai')
    .order('created_at', { ascending: false });

  if (error) throw error;

  const baseRows = ((data as Order[]) ?? []).map((row) => ({
    ...row,
    subtotal: Number(row.subtotal ?? 0),
    commission_rate: null as number | null,
    commission_amount: null as number | null,
    commission_status: null as string | null,
  }));

  if (baseRows.length === 0) {
    // Still probe whether the commission columns exist on the table
    const probeEn = await supabase
      .from(TABLE)
      .select('id, commission_rate, commission_amount')
      .limit(1);
    if (!probeEn.error) return { orders: [], columnsMissing: false };
    const probeId = await supabase
      .from(TABLE)
      .select('id, komisi_persen, komisi_nominal')
      .limit(1);
    if (!probeId.error) return { orders: [], columnsMissing: false };
    return { orders: [], columnsMissing: true };
  }

  const enriched = await enrichOrders(baseRows, false);
  const ids = enriched.map((o) => o.id);

  let columnsMissing = true;
  const rateMap = new Map<string, number | null>();
  const amountMap = new Map<string, number | null>();
  const statusMap = new Map<string, string | null>();

  // Try English column names first: commission_rate, commission_amount
  try {
    const enRes = await supabase
      .from(TABLE)
      .select('id, commission_rate, commission_amount')
      .in('id', ids);

    if (!enRes.error && enRes.data) {
      columnsMissing = false;
      for (const r of enRes.data as Array<{
        id: string;
        commission_rate?: unknown;
        commission_amount?: unknown;
      }>) {
        rateMap.set(
          r.id,
          r.commission_rate !== null && r.commission_rate !== undefined
            ? Number(r.commission_rate)
            : null
        );
        amountMap.set(
          r.id,
          r.commission_amount !== null && r.commission_amount !== undefined
            ? Number(r.commission_amount)
            : null
        );
      }
    } else {
      // Fallback to Indonesian column names: komisi_persen, komisi_nominal
      const idRes = await supabase
        .from(TABLE)
        .select('id, komisi_persen, komisi_nominal')
        .in('id', ids);

      if (!idRes.error && idRes.data) {
        columnsMissing = false;
        for (const r of idRes.data as Array<{
          id: string;
          komisi_persen?: unknown;
          komisi_nominal?: unknown;
        }>) {
          rateMap.set(
            r.id,
            r.komisi_persen !== null && r.komisi_persen !== undefined
              ? Number(r.komisi_persen)
              : null
          );
          amountMap.set(
            r.id,
            r.komisi_nominal !== null && r.komisi_nominal !== undefined
              ? Number(r.komisi_nominal)
              : null
          );
        }
      }
    }
  } catch {
    // Keep columnsMissing = true
  }

  // Best-effort read of optional commission status column
  if (!columnsMissing) {
    try {
      const stEn = await supabase
        .from(TABLE)
        .select('id, commission_status')
        .in('id', ids);
      if (!stEn.error && stEn.data) {
        for (const r of stEn.data as Array<{ id: string; commission_status?: string | null }>) {
          statusMap.set(r.id, r.commission_status ?? null);
        }
      } else {
        const stId = await supabase
          .from(TABLE)
          .select('id, komisi_status')
          .in('id', ids);
        if (!stId.error && stId.data) {
          for (const r of stId.data as Array<{ id: string; komisi_status?: string | null }>) {
            statusMap.set(r.id, r.komisi_status ?? null);
          }
        }
      }
    } catch {
      // Optional status column not present
    }
  }

  const finalOrders = enriched.map((order) => ({
    ...order,
    commission_rate: rateMap.get(order.id) ?? null,
    commission_amount: amountMap.get(order.id) ?? null,
    commission_status: statusMap.get(order.id) ?? null,
  }));

  return { orders: finalOrders, columnsMissing };
}
