import { supabase } from '../lib/supabase';
import type { OrderItem } from '../types/database';

const TABLE = 'order_items';
const SELECT_FIELDS = 'id, order_id, product_id, nama_produk, varian, harga, jumlah';

export type CreateOrderItemPayload = {
  order_id: string;
  product_id: string | null;
  nama_produk: string;
  varian?: string | null;
  harga: number;
  jumlah: number;
};

export async function listOrderItemsByOrderIds(orderIds: string[]): Promise<OrderItem[]> {
  if (orderIds.length === 0) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .in('order_id', orderIds);

  if (error) throw error;
  return (data as OrderItem[]) ?? [];
}

/**
 * Inserts order_items using the exact live columns:
 * order_id, product_id, nama_produk, varian (default 'Reguler'), harga (integer), jumlah (integer).
 * Does NOT send qty or subtotal.
 */
export async function createOrderItems(items: CreateOrderItemPayload[]): Promise<OrderItem[]> {
  if (items.length === 0) return [];
  const cleanItems = items.map((item) => ({
    order_id: item.order_id,
    product_id: item.product_id ?? null,
    nama_produk: item.nama_produk.trim(),
    varian: typeof item.varian === 'string' && item.varian.trim() ? item.varian.trim() : 'Reguler',
    harga: Math.round(Number(item.harga)),
    jumlah: Math.round(Number(item.jumlah)),
  }));

  const { data, error } = await supabase
    .from(TABLE)
    .insert(cleanItems)
    .select(SELECT_FIELDS);

  if (error) throw error;
  return (data as OrderItem[]) ?? [];
}
