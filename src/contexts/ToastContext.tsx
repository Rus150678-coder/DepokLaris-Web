import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  variant: ToastVariant;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (variant: ToastVariant, title: string, description?: string) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_CLASSES: Record<ToastVariant, string> = {
  success: 'border-emerald-200 bg-white text-[#1E293B] shadow-[0_10px_30px_rgba(11,138,75,0.16)]',
  error: 'border-red-200 bg-white text-[#1E293B] shadow-[0_10px_30px_rgba(220,38,38,0.15)]',
  warning: 'border-amber-200 bg-white text-[#1E293B] shadow-[0_10px_30px_rgba(245,158,11,0.16)]',
  info: 'border-slate-200 bg-white text-[#1E293B] shadow-[0_10px_30px_rgba(15,23,42,0.12)]',
};

const ICON_BG_CLASSES: Record<ToastVariant, string> = {
  success: 'bg-[#ECFDF5] text-[#0B8A4B]',
  error: 'bg-red-50 text-red-600',
  warning: 'bg-amber-50 text-[#F59E0B]',
  info: 'bg-slate-100 text-slate-600',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      const id = Date.now() + Math.floor(Math.random() * 10000);
      setToasts((prev) => [...prev.slice(-4), { id, variant, title, description }]);
      window.setTimeout(() => {
        dismiss(id);
      }, variant === 'error' || variant === 'warning' ? 5500 : 3800);
    },
    [dismiss]
  );

  const success = useCallback(
    (title: string, description?: string) => showToast('success', title, description),
    [showToast]
  );
  const error = useCallback(
    (title: string, description?: string) => showToast('error', title, description),
    [showToast]
  );
  const warning = useCallback(
    (title: string, description?: string) => showToast('warning', title, description),
    [showToast]
  );
  const info = useCallback(
    (title: string, description?: string) => showToast('info', title, description),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, success, error, warning, info }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:top-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 transition-all duration-200 ${VARIANT_CLASSES[toast.variant]}`}
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${ICON_BG_CLASSES[toast.variant]}`}
            >
              {toast.variant === 'success' && (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              {toast.variant === 'error' && (
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
              )}
              {toast.variant === 'warning' && (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              )}
              {toast.variant === 'info' && (
                <Info className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#1E293B]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="rounded-lg p-1 text-slate-400 transition-colors duration-200 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast harus digunakan di dalam ToastProvider');
  return ctx;
}
