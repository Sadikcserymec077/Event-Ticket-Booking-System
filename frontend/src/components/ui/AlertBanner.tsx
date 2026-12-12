import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface AlertBannerProps {
  variant: 'error' | 'success';
  message: string;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Shared accessible feedback banner supporting error (`role="alert"`) and
 * confirmation (`role="status"`) announcements with optional dismissal.
 */
export function AlertBanner({
  variant,
  message,
  onDismiss,
  className = '',
}: AlertBannerProps) {
  const isError = variant === 'error';

  const toneClasses = isError
    ? 'border-red-200 bg-red-50 text-red-700'
    : 'border-emerald-200 bg-emerald-50 text-emerald-800 font-medium';

  const Icon = isError ? AlertCircle : CheckCircle2;
  const iconColor = isError ? 'text-red-600' : 'text-emerald-600';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${toneClasses} ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
        <span>{message}</span>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-offset-1"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
