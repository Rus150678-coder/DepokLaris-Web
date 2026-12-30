import { supabase } from '../lib/supabase';
import type { Profile, UserRole } from '../types/database';

const TABLE = 'profiles';
const SELECT_FIELDS = 'id, nama, nomor_wa, role, kecamatan, alamat, created_at';

export async function getProfileById(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return (data as Profile) ?? null;
}

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .order('nama', { ascending: true, nullsFirst: false });

  if (error) throw error;
  return (data as Profile[]) ?? [];
}

/**
 * Admin-only role change (respects `guard_profile_role` trigger).
 */
export async function updateProfileRole(id: string, role: UserRole): Promise<Profile> {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ role })
    .eq('id', id)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Profile;
}

export interface ProfileLocation {
  latitude: number | null;
  longitude: number | null;
  alamat_detail: string | null;
  patokan: string | null;
}

export function isUnknownColumnError(err: { code?: string; message?: string }): boolean {
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    msg.includes('does not exist') ||
    msg.includes('could not find')
  );
}

const OPTIONAL_LOCATION_KEYS = ['latitude', 'longitude', 'alamat_detail', 'patokan'] as const;

function stripMissingColumns(
  payload: Record<string, unknown>,
  error: { message?: string },
  keys: readonly string[]
): Record<string, unknown> {
  const msg = (error.message || '').toLowerCase();
  const next = { ...payload };
  let removed = false;
  for (const key of keys) {
    if (msg.includes(key) && key in next) {
      delete next[key];
      removed = true;
    }
  }
  if (!removed) {
    for (const key of keys) {
      if (key in next) delete next[key];
    }
  }
  return next;
}

/**
 * Safely reads optional GPS/address columns from `profiles` without failing
 * if the database migration has not been run yet.
 */
export async function getProfileLocation(id: string): Promise<ProfileLocation | null> {
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .select('latitude, longitude, alamat_detail, patokan')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    const row = data as Partial<ProfileLocation>;
    return {
      latitude: typeof row.latitude === 'number' ? row.latitude : null,
      longitude: typeof row.longitude === 'number' ? row.longitude : null,
      alamat_detail: typeof row.alamat_detail === 'string' ? row.alamat_detail : null,
      patokan: typeof row.patokan === 'string' ? row.patokan : null,
    };
  } catch {
    return null;
  }
}

export type OwnProfileUpdatePayload = {
  nama?: string | null;
  nomor_wa?: string | null;
  kecamatan?: string | null;
  alamat?: string | null;
  alamat_detail?: string | null;
  patokan?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

/**
 * Updates only editable fields on the current user's own profile.
 * Never sends `role` so the `guard_profile_role` trigger is respected.
 * Safely strips optional GPS/address columns if they do not exist yet.
 */
export async function updateOwnProfile(
  id: string,
  payload: OwnProfileUpdatePayload
): Promise<Profile> {
  let safePayload: Record<string, unknown> = {};
  if ('nama' in payload) safePayload.nama = payload.nama;
  if ('nomor_wa' in payload) safePayload.nomor_wa = payload.nomor_wa;
  if ('kecamatan' in payload) safePayload.kecamatan = payload.kecamatan;
  if ('alamat' in payload) safePayload.alamat = payload.alamat;
  if ('alamat_detail' in payload) safePayload.alamat_detail = payload.alamat_detail;
  if ('patokan' in payload) safePayload.patokan = payload.patokan;
  if ('latitude' in payload) safePayload.latitude = payload.latitude;
  if ('longitude' in payload) safePayload.longitude = payload.longitude;

  let data: unknown = null;
  let error: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const res = await supabase
      .from(TABLE)
      .update(safePayload)
      .eq('id', id)
      .select(SELECT_FIELDS)
      .single();

    data = res.data;
    error = res.error;

    if (!error || !isUnknownColumnError(error)) break;
    safePayload = stripMissingColumns(safePayload, error, OPTIONAL_LOCATION_KEYS);
  }

  if (error) throw error;
  return data as Profile;
}

export type BuyerProfileCreatePayload = {
  id: string;
  nama: string;
  nomor_wa: string;
  kecamatan: string;
  alamat?: string | null;
  alamat_detail?: string | null;
  patokan?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

/**
 * Inserts a new buyer profile using verified live columns plus optional GPS/address fields.
 * If optional columns are absent, strips and retries gracefully.
 * If a database trigger already created the row (23505), updates only the
 * non-role fields so `guard_profile_role` is never violated.
 */
export async function createBuyerProfile(
  payload: BuyerProfileCreatePayload
): Promise<Profile> {
  const cleanAlamat = payload.alamat?.trim() || null;
  const cleanAlamatDetail = payload.alamat_detail?.trim() || cleanAlamat;
  const cleanPatokan = payload.patokan?.trim() || null;
  const cleanLat = typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
    ? payload.latitude
    : null;
  const cleanLng = typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
    ? payload.longitude
    : null;

  let insertPayload: Record<string, unknown> = {
    id: payload.id,
    nama: payload.nama.trim(),
    nomor_wa: payload.nomor_wa.trim(),
    kecamatan: payload.kecamatan.trim(),
    role: 'pembeli' as UserRole,
  };
  if (cleanAlamat !== null) insertPayload.alamat = cleanAlamat;
  if (cleanAlamatDetail !== null) insertPayload.alamat_detail = cleanAlamatDetail;
  if (cleanPatokan !== null) insertPayload.patokan = cleanPatokan;
  if (cleanLat !== null) insertPayload.latitude = cleanLat;
  if (cleanLng !== null) insertPayload.longitude = cleanLng;

  let data: unknown = null;
  let error: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const res = await supabase
      .from(TABLE)
      .insert(insertPayload)
      .select(SELECT_FIELDS)
      .single();

    data = res.data;
    error = res.error;

    if (!error || !isUnknownColumnError(error)) break;
    insertPayload = stripMissingColumns(insertPayload, error, OPTIONAL_LOCATION_KEYS);
  }

  if (error) {
    if (error.code === '23505') {
      const updateData: OwnProfileUpdatePayload = {
        nama: payload.nama.trim(),
        nomor_wa: payload.nomor_wa.trim(),
        kecamatan: payload.kecamatan.trim(),
      };
      if (cleanAlamat !== null) updateData.alamat = cleanAlamat;
      if (cleanAlamatDetail !== null) updateData.alamat_detail = cleanAlamatDetail;
      if (cleanPatokan !== null) updateData.patokan = cleanPatokan;
      if (cleanLat !== null) updateData.latitude = cleanLat;
      if (cleanLng !== null) updateData.longitude = cleanLng;
      return updateOwnProfile(payload.id, updateData);
    }
    throw error;
  }

  return data as Profile;
}

export interface OAuthProfileInput {
  id: string;
  nama: string | null;
  email: string | null;
  foto_url: string | null;
}

/**
 * Ensures a row exists in `profiles` for an OAuth user after redirect.
 * If a profile row already exists, returns it untouched (never overwrites `role`).
 * Attempts full payload (`id, nama, email, role, foto_url`) and safely falls
 * back to the verified live columns (`id, nama, role`) if optional columns are absent.
 */
export async function ensureProfileForOAuthUser(
  input: OAuthProfileInput
): Promise<Profile | null> {
  const existing = await getProfileById(input.id).catch(() => null);
  if (existing) return existing;

  const cleanNama = input.nama?.trim() || null;

  let payload: Record<string, unknown> = {
    id: input.id,
    nama: cleanNama,
    email: input.email,
    role: 'pembeli' as UserRole,
    foto_url: input.foto_url,
  };

  let data: unknown = null;
  let error: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await supabase
      .from(TABLE)
      .insert(payload)
      .select(SELECT_FIELDS)
      .single();

    data = res.data;
    error = res.error;

    if (!error || !isUnknownColumnError(error)) break;

    const msg = (error.message || '').toLowerCase();
    const nextPayload = { ...payload };
    let removed = false;

    if (msg.includes('foto_url') && 'foto_url' in nextPayload) {
      delete nextPayload.foto_url;
      removed = true;
    }
    if (msg.includes('email') && 'email' in nextPayload) {
      delete nextPayload.email;
      removed = true;
    }
    if (!removed) {
      delete nextPayload.foto_url;
      delete nextPayload.email;
    }

    payload = nextPayload;
  }

  if (error) {
    if (error.code === '23505') {
      return getProfileById(input.id).catch(() => null);
    }
    throw error;
  }

  return (data as Profile) ?? null;
}
