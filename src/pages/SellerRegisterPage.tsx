import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck, Store } from 'lucide-react';
import { BuyerLayout } from '../components/BuyerLayout';
import { SellerRegistrationWizard } from '../components/SellerRegistrationWizard';
import { useAuth } from '../contexts/AuthContext';

export function SellerRegisterPage() {
  const { user, ownedStore, hasStore } = useAuth();

  return (
    <BuyerLayout>
      <div className="space-y-6 py-2 sm:py-4">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-[#ECFDF5] px-4 py-1.5 text-xs font-bold text-[#065F46]">
            <Store className="h-3.5 w-3.5 text-[#0B8A4B]" aria-hidden="true" />
            <span>Pendaftaran Mitra UMKM DepokLaris</span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#17231C] sm:text-3xl">
            Buka Toko Gratis di DepokLaris
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[#5B6B62]">
            Jangkau ribuan pembeli di 11 kecamatan Kota Depok dengan verifikasi KTP aman dan
            otorisasi OTP WhatsApp resmi.
          </p>
        </div>

        {user && hasStore && ownedStore ? (
          <div className="mx-auto max-w-xl rounded-3xl bg-white p-8 text-center shadow-[0_6px_24px_rgba(11,138,75,0.08)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-[#17231C]">
              Toko Anda Sudah Terdaftar
            </h2>
            <p className="mt-2 text-sm text-[#5B6B62]">
              Akun Anda sudah memiliki toko <strong>{ownedStore.nama_toko}</strong>. Kelola
              produk, pesanan, dan pengaturan toko langsung melalui Konsol Penjual.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/seller"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0B8A4B] px-6 text-sm font-bold text-white hover:bg-[#065F46]"
              >
                <span>Buka Konsol Penjual</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/seller/toko"
                className="inline-flex h-11 items-center justify-center rounded-full border border-[#DDE6E0] bg-white px-6 text-sm font-semibold text-[#17231C] hover:bg-[#ECFDF5]"
              >
                Pengaturan Toko
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-2xl bg-white px-5 py-3 text-xs font-semibold text-[#065F46] shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#0B8A4B]" />
                <span>Verifikasi e-KTP Privat</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#0B8A4B]" />
                <span>Otorisasi OTP WhatsApp</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Store className="h-4 w-4 text-[#0B8A4B]" />
                <span>Pin Lokasi GPS Depok</span>
              </span>
            </div>

            <SellerRegistrationWizard standalone />
          </>
        )}
      </div>
    </BuyerLayout>
  );
}
