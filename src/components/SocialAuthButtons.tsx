import { Loader2 } from 'lucide-react';

interface SocialAuthButtonsProps {
  loadingProvider: 'google' | 'facebook' | null;
  disabled?: boolean;
  onSelect: (provider: 'google' | 'facebook') => void;
}

export function SocialAuthButtons({
  loadingProvider,
  disabled = false,
  onSelect,
}: SocialAuthButtonsProps) {
  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => onSelect('google')}
        disabled={disabled || Boolean(loadingProvider)}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loadingProvider === 'google' ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0B8A4B]" aria-hidden="true" />
        ) : (
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M21.805 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.045-4.4 3.045-7.45z"
              fill="#4285F4"
            />
            <path
              d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.92.62-2.09.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A9.995 9.995 0 0 0 12 22z"
              fill="#34A853"
            />
            <path
              d="M6.28 13.74A5.99 5.99 0 0 1 5.96 12c0-.6.11-1.19.32-1.74V7.62H2.87A9.995 9.995 0 0 0 2 12c0 1.61.39 3.14 1.07 4.38l3.21-2.64z"
              fill="#FBBC05"
            />
            <path
              d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2a9.995 9.995 0 0 0-9.13 5.62l3.41 2.64C7.09 7.85 9.34 6.05 12 6.05z"
              fill="#EA4335"
            />
          </svg>
        )}
        <span>
          {loadingProvider === 'google' ? 'Mengalihkan ke Google...' : 'Masuk dengan Google'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSelect('facebook')}
        disabled={disabled || Boolean(loadingProvider)}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loadingProvider === 'facebook' ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#1877F2]" aria-hidden="true" />
        ) : (
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="11" fill="#1877F2" />
            <path
              d="M15.12 12.66l.44-2.86h-2.75V7.94c0-.78.38-1.55 1.62-1.55h1.25V3.95s-1.14-.19-2.22-.19c-2.27 0-3.75 1.37-3.75 3.86V9.8H7.18v2.86h2.53v6.92c.51.08 1.03.12 1.56.12s1.05-.04 1.56-.12v-6.92h2.29z"
              fill="#FFFFFF"
            />
          </svg>
        )}
        <span>
          {loadingProvider === 'facebook' ? 'Mengalihkan ke Facebook...' : 'Masuk dengan Facebook'}
        </span>
      </button>
    </div>
  );
}

export function SocialAuthDivider({ label = 'atau dengan email' }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs font-medium text-[#64748B]">
      <span className="h-px flex-1 bg-slate-200" />
      <span>{label}</span>
      <span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}
