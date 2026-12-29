import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: ReactNode;
  emoji?: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, emoji, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-16 text-center shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
      {emoji ? (
        <div
          className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[#ECFDF5] text-4xl select-none"
          aria-hidden="true"
        >
          {emoji}
        </div>
      ) : (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B8A4B]">
          {icon ?? <Inbox className="h-7 w-7 stroke-[1.6]" aria-hidden="true" />}
        </div>
      )}
      <h3 className="text-lg font-bold text-[#1E293B]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#64748B]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
