import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-5 left-5 z-[100] flex w-[min(360px,calc(100vw-2.5rem))] flex-col gap-2.5"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneStyles =
          toast.type === 'success'
            ? {
                icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
                border: 'border-emerald-200/90',
                bg: 'bg-emerald-50/75',
              }
            : toast.type === 'error'
              ? {
                  icon: <AlertCircle className="h-5 w-5 text-rose-600" />,
                  border: 'border-rose-200/90',
                  bg: 'bg-rose-50/75',
                }
              : {
                  icon: <Info className="h-5 w-5 text-sky-600" />,
                  border: 'border-sky-200/90',
                  bg: 'bg-sky-50/75',
                };

        return (
          <div
            key={toast.id}
            className={`glass-panel-strong animate-toast-in pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 ${toneStyles.border}`}
          >
            <div className={`mt-0.5 rounded-xl p-1.5 ${toneStyles.bg}`}>
              {toneStyles.icon}
            </div>
            <div className="min-w-0 flex-1 text-right">
              <p className="text-sm font-semibold text-slate-800">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-5 text-slate-600">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-600"
              aria-label="بستن اعلان"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
