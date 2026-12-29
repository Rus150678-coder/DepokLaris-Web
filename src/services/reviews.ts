import { supabase } from '../lib/supabase';
import type { Review } from '../types/database';

const TABLE = 'reviews';
const SELECT_FIELDS = 'id, product_id, buyer_id, order_id, bintang, komentar, created_at';

export async function listReviewsByProduct(productId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_FIELDS)
    .eq('product_id', productId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data as Review[]) ?? [];
}
