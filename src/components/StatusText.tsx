import { CheckCircle2, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import { ORDER_STATUS_LABEL, STORE_VERIFICATION_LABEL } from '../lib/format';
import type { OrderStatus, StoreVerificationStatus } from '../types/database';

export function VerificationStatusText({ status }: { status: StoreVerificationStatus }) {
  const label = STORE_VERIFICATION_LABEL[status] ?? status;
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#065F46]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
      <Clock className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
      {label}
    </span>
  );
}

export function OrderStatusText({ status }: { status: OrderStatus }) {
  const label = ORDER_STATUS_LABEL[status] ?? status;

  switch (status) {
    case 'menunggu':
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
          <Clock className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
          {label}
        </span>
      );
    case 'diproses':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
          <PackageCheck className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
          {label}
        </span>
      );
    case 'dikirim':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700">
          <Truck className="h-3.5 w-3.5 shrink-0 text-purple-600" aria-hidden="true" />
          {label}
        </span>
      );
    case 'selesai':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#065F46]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
          {label}
        </span>
      );
    case 'batal':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
          <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
          {label}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#64748B]">
          {label}
        </span>
      );
  }
}

export function ActiveStatusText({ active }: { active: boolean }) {
  if (active) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#065F46]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0B8A4B]" aria-hidden="true" />
        Aktif
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#64748B]">
      <XCircle className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
      Nonaktif
    </span>
  );
}
