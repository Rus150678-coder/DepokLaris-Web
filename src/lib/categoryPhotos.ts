import catSemua from '../assets/images/categories/cat_semua.jpg';
import catKuliner from '../assets/images/categories/cat_kuliner.jpg';
import catFashion from '../assets/images/categories/cat_fashion.jpg';
import catKerajinan from '../assets/images/categories/cat_kerajinan.jpg';
import catSembako from '../assets/images/categories/cat_sembako.jpg';
import catKecantikan from '../assets/images/categories/cat_kecantikan.jpg';
import catElektronik from '../assets/images/categories/cat_elektronik.jpg';
import catPertanian from '../assets/images/categories/cat_pertanian.jpg';
import catJasa from '../assets/images/categories/cat_jasa.jpg';

export const ALL_CATEGORY_PHOTO = catSemua;

const PHOTOS_BY_ID: Record<string, string> = {
  '6e69c040-7f42-48b4-aea4-0ce90469d18b': catKuliner,
  'bd6a1eb4-80fb-4bca-a197-209d1a894e65': catFashion,
  '41bc11d0-f5f4-463a-905c-87139c706916': catKerajinan,
  'ec2e6637-7c73-45d1-9dff-3f17125ec2f9': catSembako,
  '2084330f-e152-4f82-bd80-8a012d7a4d19': catKecantikan,
  '93591a30-cd51-4efd-9eb4-69903c190a5c': catElektronik,
  '909ad56f-55ec-4250-be79-75726a342b0e': catPertanian,
  '1c783072-58a7-4446-b0ea-7fce3f9235eb': catJasa,
};

const PHOTOS_BY_NAME: Record<string, string> = {
  kuliner: catKuliner,
  fashion: catFashion,
  kerajinan: catKerajinan,
  sembako: catSembako,
  kecantikan: catKecantikan,
  elektronik: catElektronik,
  pertanian: catPertanian,
  jasa: catJasa,
};

/**
 * Returns a bundled photographic icon for known store categories.
 */
export function getCategoryPhoto(
  categoryId?: string | null,
  categoryName?: string | null
): string | null {
  if (categoryId && PHOTOS_BY_ID[categoryId]) {
    return PHOTOS_BY_ID[categoryId];
  }
  const normalized = (categoryName ?? '').trim().toLowerCase();
  if (normalized && PHOTOS_BY_NAME[normalized]) {
    return PHOTOS_BY_NAME[normalized];
  }
  return null;
}
