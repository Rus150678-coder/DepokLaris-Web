import p01NasiLiwet from '../assets/images/products/p01_nasi_liwet.jpg';
import p02RisolMayo from '../assets/images/products/p02_risol_mayo.jpg';
import p03PudingBelimbing from '../assets/images/products/p03_puding_belimbing.jpg';
import p04KemejaBatik from '../assets/images/products/p04_kemeja_batik.jpg';
import p05KainBatik from '../assets/images/products/p05_kain_batik.jpg';
import p06TotebagBatik from '../assets/images/products/p06_totebag_batik.jpg';
import p07KopiSusu from '../assets/images/products/p07_kopi_susu.jpg';
import p08BijiKopi from '../assets/images/products/p08_biji_kopi.jpg';
import p09MatchaLatte from '../assets/images/products/p09_matcha_latte.jpg';
import p10BerasPandan from '../assets/images/products/p10_beras_pandan.jpg';
import p11MinyakGoreng from '../assets/images/products/p11_minyak_goreng.jpg';
import p12TelurOmega from '../assets/images/products/p12_telur_omega.jpg';
import p13TasRajut from '../assets/images/products/p13_tas_rajut.jpg';
import p14DompetRajut from '../assets/images/products/p14_dompet_rajut.jpg';
import p15SayurSalad from '../assets/images/products/p15_sayur_salad.jpg';
import p16Pakcoy from '../assets/images/products/p16_pakcoy.jpg';
import p17AbMix from '../assets/images/products/p17_ab_mix.jpg';
import p18SambalCumi from '../assets/images/products/p18_sambal_cumi.jpg';
import p19SambalTeri from '../assets/images/products/p19_sambal_teri.jpg';
import p20SabunKelor from '../assets/images/products/p20_sabun_kelor.jpg';
import p21SerumAloe from '../assets/images/products/p21_serum_aloe.jpg';
import p22LulurKopi from '../assets/images/products/p22_lulur_kopi.jpg';
import p23Charger33w from '../assets/images/products/p23_charger_33w.jpg';
import p24TwsEarbuds from '../assets/images/products/p24_tws_earbuds.jpg';
import p25GantiLcd from '../assets/images/products/p25_ganti_lcd.jpg';
import p26HijabVoal from '../assets/images/products/p26_hijab_voal.jpg';
import p27GamisRayon from '../assets/images/products/p27_gamis_rayon.jpg';
import p28HampersBambu from '../assets/images/products/p28_hampers_bambu.jpg';
import p29TudungSaji from '../assets/images/products/p29_tudung_saji.jpg';
import p30CuciAc from '../assets/images/products/p30_cuci_ac.jpg';

const PHOTOS_BY_ID: Record<string, string> = {
  '33333333-3333-4333-8333-000000000001': p01NasiLiwet,
  '33333333-3333-4333-8333-000000000002': p02RisolMayo,
  '33333333-3333-4333-8333-000000000003': p03PudingBelimbing,
  '33333333-3333-4333-8333-000000000004': p04KemejaBatik,
  '33333333-3333-4333-8333-000000000005': p05KainBatik,
  '33333333-3333-4333-8333-000000000006': p06TotebagBatik,
  '33333333-3333-4333-8333-000000000007': p07KopiSusu,
  '33333333-3333-4333-8333-000000000008': p08BijiKopi,
  '33333333-3333-4333-8333-000000000009': p09MatchaLatte,
  '33333333-3333-4333-8333-000000000010': p10BerasPandan,
  '33333333-3333-4333-8333-000000000011': p11MinyakGoreng,
  '33333333-3333-4333-8333-000000000012': p12TelurOmega,
  '33333333-3333-4333-8333-000000000013': p13TasRajut,
  '33333333-3333-4333-8333-000000000014': p14DompetRajut,
  '33333333-3333-4333-8333-000000000015': p15SayurSalad,
  '33333333-3333-4333-8333-000000000016': p16Pakcoy,
  '33333333-3333-4333-8333-000000000017': p17AbMix,
  '33333333-3333-4333-8333-000000000018': p18SambalCumi,
  '33333333-3333-4333-8333-000000000019': p19SambalTeri,
  '33333333-3333-4333-8333-000000000020': p20SabunKelor,
  '33333333-3333-4333-8333-000000000021': p21SerumAloe,
  '33333333-3333-4333-8333-000000000022': p22LulurKopi,
  '33333333-3333-4333-8333-000000000023': p23Charger33w,
  '33333333-3333-4333-8333-000000000024': p24TwsEarbuds,
  '33333333-3333-4333-8333-000000000025': p25GantiLcd,
  '33333333-3333-4333-8333-000000000026': p26HijabVoal,
  '33333333-3333-4333-8333-000000000027': p27GamisRayon,
  '33333333-3333-4333-8333-000000000028': p28HampersBambu,
  '33333333-3333-4333-8333-000000000029': p29TudungSaji,
  '33333333-3333-4333-8333-000000000030': p30CuciAc,
};

const PHOTOS_BY_NAME: Record<string, string> = {
  'test sellerc01': p01NasiLiwet,
  'risol mayo smoked beef (isi 6)': p02RisolMayo,
  'puding belimbing depok cup (4 pcs)': p03PudingBelimbing,
  'kemeja batik motif belimbing': p04KemejaBatik,
  'kain batik tulis gong si bolong': p05KainBatik,
  'totebag kanvas aksen batik': p06TotebagBatik,
  'kopi susu gula aren 1 liter': p07KopiSusu,
  'biji kopi arabika gayo 250gr': p08BijiKopi,
  'matcha latte botol 500ml': p09MatchaLatte,
  'beras pandan wangi pulen 5kg': p10BerasPandan,
  'minyak goreng kemasan 2 liter': p11MinyakGoreng,
  'telur ayam kampung omega (10 btr)': p12TelurOmega,
  'tas selempang rajut katun': p13TasRajut,
  'dompet koin & kartu rajut': p14DompetRajut,
  'paket sayur salad hidroponik 500gr': p15SayurSalad,
  'pakcoy hidroponik segar (2 pack)': p16Pakcoy,
  'bibit & nutrisi ab mix pemula': p17AbMix,
  'sambal cumi asin pedas 200gr': p18SambalCumi,
  'sambal bawang teri medan 200gr': p19SambalTeri,
  'sabun madu & daun kelor 100gr': p20SabunKelor,
  'serum aloe & centella 20ml': p21SerumAloe,
  'lulur kopi organik 150gr': p22LulurKopi,
  'charger fast charging 33w type-c': p23Charger33w,
  'tws wireless earbuds bass pro': p24TwsEarbuds,
  'jasa ganti lcd hp (antar jemput)': p25GantiLcd,
  'hijab voal laser cut premium': p26HijabVoal,
  'gamis katun rayon busui friendly': p27GamisRayon,
  'keranjang hampers bambu estetik': p28HampersBambu,
  'tudung saji bambu mini tradisional': p29TudungSaji,
  'jasa cuci ac split 0.5 - 2 pk': p30CuciAc,
};

/**
 * Returns the bundled studio product photo for known seed/example products
 * when the database row does not yet have an uploaded `foto_url`/`image_url`.
 */
export function getCatalogProductPhoto(
  productId?: string | null,
  productName?: string | null
): string | null {
  if (productId && PHOTOS_BY_ID[productId]) {
    return PHOTOS_BY_ID[productId];
  }
  const normalized = (productName ?? '').trim().toLowerCase();
  if (normalized && PHOTOS_BY_NAME[normalized]) {
    return PHOTOS_BY_NAME[normalized];
  }
  return null;
}
