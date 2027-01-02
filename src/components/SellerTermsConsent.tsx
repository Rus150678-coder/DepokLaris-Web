import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileCheck2,
  Scale,
  ShieldCheck,
  Store,
} from 'lucide-react';

export const SELLER_TOS_VERSION = '1.1';

export const SELLER_TERMS_SECTIONS: Array<{ title: string; points: string[] }> = [
  {
    title: '1. Ketentuan Umum & Kelayakan Penjual',
    points: [
      'Calon penjual merupakan Warga Negara Indonesia (minimal berusia 17 tahun) atau pelaku UMKM yang berdomisili dan/atau menjalankan usaha di wilayah Kota Depok.',
      'Penjual wajib memberikan informasi identitas dan usaha yang benar, valid, dan dapat dipertanggungjawabkan meliputi nama lengkap sesuai KTP, NIK 16 digit, foto e-KTP asli, nama toko, alamat lengkap, titik lokasi GPS di Kota Depok, serta nomor WhatsApp aktif.',
      'Setiap akun bertanggung jawab penuh atas seluruh aktivitas transaksi dan informasi yang ditampilkan melalui toko di DepokLaris.',
    ],
  },
  {
    title: '2. Verifikasi KTP, OTP WhatsApp & Pengelolaan Toko',
    points: [
      'Calon penjual wajib melewati otorisasi OTP melalui nomor WhatsApp aktif untuk memastikan kepemilikan nomor penerima pesanan dan notifikasi operasional.',
      'Foto e-KTP wajib jelas, tidak buram, tidak terpotong, dan hanya digunakan oleh Admin DepokLaris secara rahasia untuk proses verifikasi keabsahan toko (sesuai UU PDP).',
      'Setiap toko baru akan melalui proses peninjauan dan verifikasi oleh Admin DepokLaris sebelum produk ditampilkan kepada pembeli.',
      'DepokLaris berhak menolak verifikasi, menangguhkan, atau menonaktifkan toko apabila ditemukan ketidaksesuaian data maupun pelanggaran ketentuan.',
    ],
  },
  {
    title: '3. Produk yang Diizinkan & Dilarang',
    points: [
      'Produk yang dijual harus asli, halal/layak konsumsi atau layak pakai, sesuai deskripsi, foto, varian, stok, dan harga yang dicantumkan.',
      'Dilarang keras menjual barang terlarang/ilegal menurut hukum Indonesia (narkotika, obat keras tanpa resep, senjata, barang palsu/bajakan, konten dewasa, produk tanpa izin edar resmi bila diwajibkan, serta makanan/minuman kedaluwarsa).',
      'DepokLaris berhak menurunkan atau menghapus produk yang melanggar aturan tanpa pemberitahuan sebelumnya.',
    ],
  },
  {
    title: '4. Harga, Transaksi & Komisi Platform',
    points: [
      'Seluruh harga produk ditampilkan secara transparan dalam mata uang Rupiah (Rp) tanpa biaya tersembunyi.',
      'Metode pembayaran yang didukung (COD atau Transfer) mengikuti pengaturan toko yang dipilih penjual.',
      'Atas setiap pesanan yang berstatus Selesai, dikenakan komisi layanan platform sebesar 5% dari subtotal produk (tidak termasuk ongkos kirim), atau sesuai tarif komisi yang ditetapkan oleh Admin DepokLaris.',
    ],
  },
  {
    title: '5. Pemrosesan Pesanan & Pengiriman Lokal',
    points: [
      'Penjual wajib memeriksa pesanan masuk secara berkala dan memproses pesanan tepat waktu sesuai jam operasional toko.',
      'Penjual bertanggung jawab atas kualitas pengemasan agar produk tiba dalam kondisi baik kepada pembeli di area Kota Depok.',
      'Jika stok produk habis, penjual wajib segera menginformasikan pembeli melalui WhatsApp dan memperbarui stok pada katalog toko.',
    ],
  },
  {
    title: '6. Pembatalan, Pengembalian & Sengketa',
    points: [
      'Penjual wajib melayani keluhan pembeli secara sopan dan profesional untuk pesanan yang rusak, kurang, atau tidak sesuai deskripsi.',
      'Apabila terjadi perbedaan pendapat antara penjual dan pembeli, penyelesaian dilakukan secara musyawarah dengan mediasi Admin DepokLaris jika diperlukan.',
      'Pesanan yang dibatalkan sebelum selesai tidak dikenakan potongan komisi platform.',
    ],
  },
  {
    title: '7. Perlindungan Data Pembeli & Privasi',
    points: [
      'Data pribadi pembeli (nama, nomor WhatsApp, alamat lengkap, dan titik koordinat GPS) hanya boleh digunakan untuk keperluan pemrosesan dan pengiriman pesanan.',
      'Penjual dilarang keras menyalahgunakan, memperjualbelikan, atau menyebarluaskan data pembeli kepada pihak lain sesuai Undang-Undang Perlindungan Data Pribadi (UU PDP).',
    ],
  },
  {
    title: '8. Kepatuhan Hukum & Sanksi',
    points: [
      'Penjual wajib mematuhi seluruh peraturan perundang-undangan yang berlaku di Republik Indonesia, termasuk UU ITE dan UU Perlindungan Konsumen.',
      'Pelanggaran terhadap Syarat & Ketentuan ini dapat dikenakan sanksi berupa peringatan tertulis, penghapusan produk, penonaktifan toko sementara, hingga penutupan akun permanen.',
      'DepokLaris dapat memperbarui Syarat & Ketentuan ini sewaktu-waktu demi keamanan dan kenyamanan bersama seluruh pengguna.',
    ],
  },
];

interface SellerTermsConsentProps {
  onAccept: () => void;
  submitting?: boolean;
}

export function SellerTermsConsent({ onAccept, submitting = false }: SellerTermsConsentProps) {
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeDataAndGoods, setAgreeDataAndGoods] = useState(false);
  const [agreeCommissionAndPrivacy, setAgreeCommissionAndPrivacy] = useState(false);

  const allChecked = agreeTerms && agreeDataAndGoods && agreeCommissionAndPrivacy;

  return (
    <div className="max-w-3xl space-y-5">
      {/* Intro card */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.06)]">
        <div className="bg-gradient-to-r from-[#065F46] to-[#0B8A4B] px-6 py-5 text-white">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
              <FileCheck2 className="h-6 w-6 text-[#F59E0B]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
                Langkah 1 dari 4 · Persetujuan Mitra
              </p>
              <h2 className="mt-0.5 text-xl font-extrabold leading-snug">
                Syarat &amp; Ketentuan Menjadi Penjual DepokLaris
              </h2>
              <p className="mt-1 text-xs text-emerald-50/90 sm:text-sm">
                Baca dan setujui ketentuan umum mitra penjual berikut sebelum mendaftarkan toko
                UMKM Anda.
              </p>
            </div>
          </div>
        </div>

        {/* Highlights strip */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-[#ECFDF5]/60 px-6 py-3.5 text-xs text-[#065F46] sm:grid-cols-3">
          <div className="flex items-center gap-2 font-semibold">
            <Store className="h-4 w-4 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
            <span>Khusus UMKM Kota Depok</span>
          </div>
          <div className="flex items-center gap-2 font-semibold">
            <Scale className="h-4 w-4 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
            <span>Komisi 5% pesanan selesai</span>
          </div>
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
            <span>Lindungi data &amp; pembeli</span>
          </div>
        </div>

        {/* Scrollable terms body */}
        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span className="font-semibold text-[#1E293B]">Ringkasan Perjanjian Mitra Penjual</span>
            <span>Versi {SELLER_TOS_VERSION}</span>
          </div>

          <div
            tabIndex={0}
            aria-label="Isi Syarat dan Ketentuan Menjadi Penjual DepokLaris"
            className="max-h-[380px] space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 text-sm leading-relaxed text-[#1E293B] focus:border-[#0B8A4B] focus:outline-none focus:ring-2 focus:ring-[#0B8A4B]/20"
          >
            {SELLER_TERMS_SECTIONS.map((section) => (
              <section key={section.title} className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#065F46]">{section.title}</h3>
                <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#475569] sm:text-[13px]">
                  {section.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Required checkboxes */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
              Pernyataan Persetujuan (Wajib Dicentang Semua)
            </p>

            <label className="flex cursor-pointer items-start gap-3 text-sm text-[#1E293B]">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0B8A4B]"
              />
              <span className="leading-snug">
                Saya telah membaca, memahami, dan menyetujui seluruh{' '}
                <strong>Syarat &amp; Ketentuan Menjadi Penjual DepokLaris</strong>.
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 text-sm text-[#1E293B]">
              <input
                type="checkbox"
                checked={agreeDataAndGoods}
                onChange={(e) => setAgreeDataAndGoods(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0B8A4B]"
              />
              <span className="leading-snug">
                Saya menyatakan data pemilik, NIK, <strong>foto e-KTP asli</strong>, nomor WhatsApp
                aktif (via OTP), dan titik lokasi toko di Kota Depok adalah valid serta hanya
                menjual produk yang sah dan layak jual.
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 text-sm text-[#1E293B]">
              <input
                type="checkbox"
                checked={agreeCommissionAndPrivacy}
                onChange={(e) => setAgreeCommissionAndPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0B8A4B]"
              />
              <span className="leading-snug">
                Saya menyetujui ketentuan <strong>komisi platform 5%</strong> dari subtotal produk
                pada pesanan berstatus selesai serta wajib menjaga kerahasiaan data pembeli.
              </span>
            </label>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <Link
              to="/"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-[#64748B] transition-colors hover:bg-slate-50 hover:text-[#1E293B]"
            >
              Batal &amp; Kembali
            </Link>

            <button
              type="button"
              onClick={onAccept}
              disabled={!allChecked || submitting}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0B8A4B] px-6 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Memproses...' : 'Setuju & Lanjutkan Buka Toko'}</span>
            </button>
          </div>

          <p className="text-center text-[11px] text-[#64748B]">
            Dengan menekan tombol setuju, Anda memberikan persetujuan elektronik yang sah sebagai
            calon mitra penjual DepokLaris.
          </p>
        </div>
      </div>
    </div>
  );
}
