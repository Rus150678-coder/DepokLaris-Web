import { supabase } from '../lib/supabase';
import type { Store, StoreVerificationStatus } from '../types/database';

const TABLE = 'stores';

const SELECT_FIELDS =
  'id, owner_id, nama_toko, deskripsi, kecamatan, alamat, nomor_wa, logo_url, jam_buka, jam_tutup, bisa_cod, bisa_antar_lokal, status, rating, created_at, verification_status';

export type CreateStorePayload = {
  owner_id: string;
  nama_toko: string;
  deskripsi?: string | null;
  kecamatan: string | null;
  alamat: string | null;
  nomor_wa: string | null;
  logo_url?: string | null;
  jam_buka?: string | null;
  jam_tutup?: string | null;
  bisa_cod: boolean;
  bisa_antar_lokal: boolean;
  status?: string | null;
};

export type UpdateStorePayload = {
  nama_toko?: string;
  deskripsi?: string | null;
  kecamatan?: string | null;
  alamat?: string | null;
  nomor_wa?: string | null;
  logo_url?: string | null;
  jam_buka?: string | null;
  jam_tutup?: string | null;
  bisa_cod?: boolean;
  bisa_antar_lokal?: boolean;
  status?: string | null;
};

export async function listStores(): Promise<Store[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .order('nama_toko', { ascending: true });

  if (error) throw error;
  return (data as Store[]) ?? [];
}

/**
 * Returns stores approved by admin (`verification_status = 'approved'`).
 */
export async function listApprovedStores(): Promise<Store[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('verification_status', 'approved')
    .order('nama_toko', { ascending: true });

  if (error) throw error;
  return (data as Store[]) ?? [];
}

export async function getStoreByOwner(ownerId: string): Promise<Store | null> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('owner_id', ownerId)
    .order('nama_toko', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return (data as Store) ?? null;
}

export async function getStoreById(id: string): Promise<Store | null> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return (data as Store) ?? null;
}

/**
 * Creates a new store without sending `verification_status`
 * so the database default (`pending`) is applied safely.
 */
export async function createStore(payload: CreateStorePayload): Promise<Store> {
  const safePayload = {
    owner_id: payload.owner_id,
    nama_toko: payload.nama_toko,
    deskripsi: payload.deskripsi ?? null,
    kecamatan: payload.kecamatan,
    alamat: payload.alamat,
    nomor_wa: payload.nomor_wa,
    logo_url: payload.logo_url ?? null,
    jam_buka: payload.jam_buka ?? null,
    jam_tutup: payload.jam_tutup ?? null,
    bisa_cod: payload.bisa_cod,
    bisa_antar_lokal: payload.bisa_antar_lokal,
    status: payload.status ?? 'aktif',
  };

  const { data, error } = await supabase
    .from(TABLE)
    .insert(safePayload)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Store;
}

/**
 * Updates store profile fields for seller/admin.
 * Explicitly whitelists fields so `verification_status` and `owner_id`
 * are NEVER sent (respects `guard_store_verification` trigger).
 */
export async function updateStore(id: string, payload: UpdateStorePayload): Promise<Store> {
  const safePayload: UpdateStorePayload = {};
  if ('nama_toko' in payload && payload.nama_toko !== undefined) {
    safePayload.nama_toko = payload.nama_toko;
  }
  if ('deskripsi' in payload) safePayload.deskripsi = payload.deskripsi;
  if ('kecamatan' in payload) safePayload.kecamatan = payload.kecamatan;
  if ('alamat' in payload) safePayload.alamat = payload.alamat;
  if ('nomor_wa' in payload) safePayload.nomor_wa = payload.nomor_wa;
  if ('logo_url' in payload) safePayload.logo_url = payload.logo_url;
  if ('jam_buka' in payload) safePayload.jam_buka = payload.jam_buka;
  if ('jam_tutup' in payload) safePayload.jam_tutup = payload.jam_tutup;
  if ('bisa_cod' in payload && payload.bisa_cod !== undefined) {
    safePayload.bisa_cod = payload.bisa_cod;
  }
  if ('bisa_antar_lokal' in payload && payload.bisa_antar_lokal !== undefined) {
    safePayload.bisa_antar_lokal = payload.bisa_antar_lokal;
  }
  if ('status' in payload) safePayload.status = payload.status;

  const { data, error } = await supabase
    .from(TABLE)
    .update(safePayload)
    .eq('id', id)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Store;
}

export async function setStoreStatus(id: string, status: string): Promise<Store> {
  return updateStore(id, { status });
}

/**
 * Admin-only verification update.
 */
export async function setStoreVerificationStatus(
  id: string,
  verification_status: StoreVerificationStatus
): Promise<Store> {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ verification_status })
    .eq('id', id)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Store;
}

export async function deleteStore(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}
