import { supabase } from '../lib/supabase';
import type { Category } from '../types/database';

const TABLE = 'categories';
const SELECT_FIELDS = 'id, nama, emoji, urutan';

export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .order('urutan', { ascending: true, nullsFirst: false })
    .order('nama', { ascending: true });

  if (error) throw error;
  return (data as Category[]) ?? [];
}
