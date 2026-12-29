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

export type OwnProfileUpdatePayload = {
  nama?: string | null;
  nomor_wa?: string | null;
  kecamatan?: string | null;
  alamat?: string | null;
};

/**
 * Updates only editable fields on the current user's own profile.
 * Never sends `role` so the `guard_profile_role` trigger is respected.
 */
export async function updateOwnProfile(
  id: string,
  payload: OwnProfileUpdatePayload
): Promise<Profile> {
  const safePayload: OwnProfileUpdatePayload = {};
  if ('nama' in payload) safePayload.nama = payload.nama;
  if ('nomor_wa' in payload) safePayload.nomor_wa = payload.nomor_wa;
  if ('kecamatan' in payload) safePayload.kecamatan = payload.kecamatan;
  if ('alamat' in payload) safePayload.alamat = payload.alamat;

  const { data, error } = await supabase
    .from(TABLE)
    .update(safePayload)
    .eq('id', id)
    .select(SELECT_FIELDS)
    .single();

  if (error) throw error;
  return data as Profile;
}

export type BuyerProfileCreatePayload = {
  id: string;
  nama: string;
  nomor_wa: string;
  kecamatan: string;
};

/**
 * Inserts a new buyer profile using the verified live columns
 * (`id`, `nama`, `nomor_wa`, `kecamatan`, `role`).
 * If a database trigger already created the row (23505), updates only the
 * non-role fields so `guard_profile_role` is never violated.
 */
export async function createBuyerProfile(
  payload: BuyerProfileCreatePayload
): Promise<Profile> {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      id: payload.id,
      nama: payload.nama.trim(),
      nomor_wa: payload.nomor_wa.trim(),
      kecamatan: payload.kecamatan.trim(),
      role: 'pembeli' as UserRole,
    })
    .select(SELECT_FIELDS)
    .single();

  if (error) {
    if (error.code === '23505') {
      return updateOwnProfile(payload.id, {
        nama: payload.nama.trim(),
        nomor_wa: payload.nomor_wa.trim(),
        kecamatan: payload.kecamatan.trim(),
      });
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

function isUnknownColumnError(err: { code?: string; message?: string }): boolean {
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    msg.includes('does not exist') ||
    msg.includes('could not find')
  );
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
