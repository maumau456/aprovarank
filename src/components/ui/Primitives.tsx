import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ExamStatus, ExtractionStatus } from '../../types/domain.ts';
import { EXTRACTION_STATUS_LABELS, STATUS_LABELS } from '../../types/domain.ts';

export const PageHeader: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-6 border-b border-slate-200">
    <div className="min-w-0">
      <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0B1F3A] text-balance">
        {title}
      </h1>
      {description && (
        <p className="mt-1.5 text-sm text-slate-600 max-w-2xl leading-relaxed">{description}</p>
      )}
    </div>
    {action && <div className="flex items-center gap-3 shrink-0">{action}</div>}
  </div>
);

export const MetricStrip: React.FC<{
  items: Array<{ label: string; value: string | number; hint?: string; tone?: 'default' | 'positive' | 'cobalt' }>;
}> = ({ items }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
    {items.map((item) => (
      <div key={item.label} className="p-5">
        <p className="text-xs font-medium text-slate-500">{item.label}</p>
        <p
          className={`mt-2 font-mono text-2xl sm:text-[26px] font-semibold tabular-nums tracking-tight ${
            item.tone === 'positive'
              ? 'text-[#15803D]'
              : item.tone === 'cobalt'
                ? 'text-[#1D4ED8]'
                : 'text-[#0B1F3A]'
          }`}
        >
          {item.value}
        </p>
        {item.hint && <p className="mt-1 text-xs text-slate-500">{item.hint}</p>}
      </div>
    ))}
  </div>
);

export const StatusText: React.FC<{ status: ExamStatus }> = ({ status }) => {
  const tone =
    status === 'inscricoes_abertas' || status === 'resultado_publicado' || status === 'homologado'
      ? 'text-[#15803D]'
      : status === 'aguardando_resultado' || status === 'suspenso'
        ? 'text-[#B45309]'
        : status === 'cancelado'
          ? 'text-[#B91C1C]'
          : status === 'edital_publicado'
            ? 'text-[#1D4ED8]'
            : 'text-slate-600';

  return <span className={`font-medium ${tone}`}>{STATUS_LABELS[status]}</span>;
};

export const ExtractionStatusText: React.FC<{ status: ExtractionStatus }> = ({ status }) => {
  const tone =
    status === 'approved' || status === 'approved_with_corrections'
      ? 'text-[#15803D]'
      : status === 'pending_review'
        ? 'text-[#B45309]'
        : 'text-[#B91C1C]';

  return <span className={`font-medium ${tone}`}>{EXTRACTION_STATUS_LABELS[status]}</span>;
};

export const ErrorBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({
  message,
  onDismiss,
}) => (
  <div
    role="alert"
    className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50/70 px-4 py-3 text-sm text-red-900"
  >
    <div className="flex items-start gap-2.5">
      <AlertCircle className="h-4 w-4 text-red-700 mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-medium text-red-800 hover:underline shrink-0"
      >
        Fechar
      </button>
    )}
  </div>
);

export const FeedbackBanner: React.FC<{
  kind?: 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}> = ({ kind = 'success', message, onDismiss }) => {
  const styles =
    kind === 'success'
      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
      : 'border-slate-200 bg-slate-100/80 text-slate-800';
  const Icon = kind === 'success' ? CheckCircle2 : Info;
  const iconColor = kind === 'success' ? 'text-[#15803D]' : 'text-[#1D4ED8]';

  return (
    <div
      role="status"
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${styles}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium hover:underline shrink-0"
        >
          Fechar
        </button>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
    <h3 className="font-display text-base font-semibold text-[#0B1F3A]">{title}</h3>
    <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">{description}</p>
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

export const LoadingRows: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
        <div className="space-y-2 flex-1">
          <div className="h-4 bg-slate-200 rounded w-2/5" />
          <div className="h-3 bg-slate-100 rounded w-3/5" />
        </div>
        <div className="h-4 bg-slate-100 rounded w-24 shrink-0" />
      </div>
    ))}
  </div>
);

export const HorizontalBarChart: React.FC<{
  title: string;
  subtitle?: string;
  data: Array<{ label: string; value: number; secondary?: string; color?: string }>;
}> = ({ title, subtitle, data }) => {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-4">
        <h3 className="font-display text-sm font-semibold text-[#0B1F3A]">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {data.length === 0 ? (
        <p className="text-sm text-slate-500 py-4">Sem dados registrados até o momento.</p>
      ) : (
        <div className="space-y-3.5">
          {data.map((row) => {
            const pct = Math.max(4, Math.round((row.value / max) * 100));
            return (
              <div key={row.label}>
                <div className="flex items-baseline justify-between gap-3 text-xs mb-1.5">
                  <span className="font-medium text-slate-700 truncate">{row.label}</span>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    {row.value}
                    {row.secondary ? ` · ${row.secondary}` : ''}
                  </span>
                </div>
                <div className="h-2 w-full rounded bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded transition-transform duration-200 origin-left"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: row.color || '#0B1F3A',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
