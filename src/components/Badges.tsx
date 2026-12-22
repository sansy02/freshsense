import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Milk, Package, Sparkles, Wheat } from 'lucide-react';
import { CATEGORY_SHORT, URGENCY_LABELS } from '../i18n/translations';
import type { Category, Language, UrgencyLevel } from '../types/inventory';

export function UrgencyBadge({ urgency, lang }: { urgency: UrgencyLevel; lang: Language }) {
  const styles: Record<UrgencyLevel, string> = {
    expired: 'bg-rose-950 text-white border-rose-950',
    critical: 'bg-red-50 text-red-700 border-red-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    watch: 'bg-blue-50 text-blue-700 border-blue-200',
    fresh: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  const Icon =
    urgency === 'expired'
      ? AlertOctagon
      : urgency === 'critical' || urgency === 'warning'
        ? AlertTriangle
        : urgency === 'watch'
          ? Clock
          : CheckCircle2;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[urgency]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {URGENCY_LABELS[urgency][lang]}
    </span>
  );
}

export function CategoryBadge({ category, lang }: { category: Category; lang: Language }) {
  const styles: Record<Category, string> = {
    milk: 'bg-sky-50 text-sky-700 border-sky-200/70',
    bread: 'bg-orange-50 text-orange-700 border-orange-200/70',
    yogurt: 'bg-violet-50 text-violet-700 border-violet-200/70',
    packaged: 'bg-stone-100 text-stone-700 border-stone-200',
  };

  const Icon =
    category === 'milk'
      ? Milk
      : category === 'bread'
        ? Wheat
        : category === 'yogurt'
          ? Sparkles
          : Package;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[category]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {CATEGORY_SHORT[category][lang]}
    </span>
  );
}

export function formatCountdown(hoursRemaining: number, lang: Language): string {
  if (hoursRemaining <= 0) {
    const overdue = Math.max(1, Math.round(Math.abs(hoursRemaining)));
    return lang === 'zh' ? `已过期 ${overdue} 小时` : `Expired ${overdue}h ago`;
  }
  if (hoursRemaining < 24) {
    const h = Math.max(1, Math.round(hoursRemaining));
    return lang === 'zh' ? `剩 ${h} 小时` : `${h}h left`;
  }
  const days = Math.floor(hoursRemaining / 24);
  const remH = Math.round(hoursRemaining % 24);
  if (days <= 3 && remH > 0) {
    return lang === 'zh' ? `剩 ${days} 天 ${remH} 时` : `${days}d ${remH}h left`;
  }
  return lang === 'zh' ? `剩 ${days} 天` : `${days}d left`;
}

export function formatExpiryShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function RiskBar({ score }: { score: number }) {
  const tone =
    score >= 75
      ? 'bg-red-500'
      : score >= 45
        ? 'bg-amber-500'
        : score >= 20
          ? 'bg-blue-500'
          : 'bg-emerald-500';

  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-stone-200/80">
        <div
          className={`h-full rounded-full fs-bar-transition ${tone}`}
          style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
        />
      </div>
      <span className="tabular-nums text-xs font-semibold text-stone-600">{score}</span>
    </div>
  );
}
