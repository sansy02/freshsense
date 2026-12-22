import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Sparkles,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatRm, roundMyr } from '../engine/expiryEngine';
import { CATEGORY_LABELS, COPY } from '../i18n/translations';
import type {
  ActiveTab,
  ActivityEvent,
  BatchItem,
  CategorySummary,
  Language,
  MarkdownRecommendation,
  TopWastedSkuSummary,
} from '../types/inventory';
import { CategoryBadge, formatCountdown, UrgencyBadge } from './Badges';

interface OverviewViewProps {
  lang: Language;
  kpis: {
    atRiskValueRm: number;
    atRiskBatches: number;
    expiredCount: number;
    criticalCount: number;
    warningCount: number;
    pendingMarkdownCount: number;
    pendingPotentialSalvageRm: number;
    priorityAuditTotal: number;
    priorityAuditDone: number;
    savedMinutesPerShift: number;
    totalWasteCostRm: number;
    totalSalvagedRm: number;
    recoveryRatePct: number;
  };
  sortedActiveBatches: BatchItem[];
  recommendationsById: Map<string, MarkdownRecommendation>;
  categorySummaries: CategorySummary[];
  topWastedSkus: TopWastedSkuSummary[];
  activities: ActivityEvent[];
  onNavigate: (tab: ActiveTab) => void;
  onApplyMarkdown: (batchId: string, discountPct: number) => void;
  onApplyAll: () => void;
  onOpenWasteModal: (batch: BatchItem) => void;
  onOpenSimulator: (batch: BatchItem) => void;
}

export function OverviewView({
  lang,
  kpis,
  sortedActiveBatches,
  recommendationsById,
  categorySummaries,
  topWastedSkus,
  activities,
  onNavigate,
  onApplyMarkdown,
  onApplyAll,
  onOpenWasteModal,
  onOpenSimulator,
}: OverviewViewProps) {
  const t = COPY[lang];
  const topPriority = sortedActiveBatches.slice(0, 7);
  const topWasteSku = topWastedSkus[0];
  const auditPct =
    kpis.priorityAuditTotal > 0
      ? Math.round((kpis.priorityAuditDone / kpis.priorityAuditTotal) * 100)
      : 100;

  return (
    <div className="animate-fs-view space-y-5">
      {/* Proactive Alert Banner */}
      {(kpis.expiredCount > 0 || kpis.pendingMarkdownCount > 0) && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200/90 bg-gradient-to-r from-amber-50 via-[#FFFBF2] to-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900">
                {lang === 'zh'
                  ? `今日临期预警：${kpis.expiredCount > 0 ? `${kpis.expiredCount} 批次已过期需立即下架，` : ''}${kpis.pendingMarkdownCount} 批次建议立即执行 AI 降价`
                  : `Today's Expiry Alert: ${kpis.expiredCount > 0 ? `${kpis.expiredCount} expired to pull now, ` : ''}${kpis.pendingMarkdownCount} batches ready for AI markdown`}
              </p>
              <p className="mt-0.5 text-xs text-stone-600">
                {lang === 'zh'
                  ? `现在采纳全部 AI 降价建议，预计可避免约 ${formatRm(kpis.pendingPotentialSalvageRm)} 过期成本损耗。`
                  : `Applying AI markdowns now avoids ~${formatRm(kpis.pendingPotentialSalvageRm)} in expiry waste cost.`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {kpis.pendingMarkdownCount > 0 && (
              <button
                onClick={onApplyAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 active:scale-[0.99]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.batchApplyAll} ({kpis.pendingMarkdownCount})
              </button>
            )}
            <button
              onClick={() => onNavigate('audit')}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50"
            >
              {t.navAudit}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: At-Risk Inventory */}
        <div className="rounded-xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              {lang === 'zh' ? '3天内临期风险货值' : 'At-Risk Stock (≤3d)'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <Clock className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display tabular-nums text-2xl font-bold text-stone-900">
              {formatRm(kpis.atRiskValueRm)}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span className="inline-flex items-center rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-700 whitespace-nowrap tabular-nums">
              {lang === 'zh'
                ? `紧急 ${kpis.criticalCount + kpis.expiredCount} 批`
                : `${kpis.criticalCount + kpis.expiredCount} urgent`}
            </span>
            <span className="inline-flex items-center rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800 whitespace-nowrap tabular-nums">
              {lang === 'zh'
                ? `2-3天临期 ${kpis.warningCount} 批`
                : `${kpis.warningCount} near (2-3d)`}
            </span>
          </div>
        </div>

        {/* Card 2: Pending AI Markdowns */}
        <div className="rounded-xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              {lang === 'zh' ? '待执行 AI 降价建议' : 'Pending AI Markdowns'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Tag className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display tabular-nums text-2xl font-bold text-stone-900">
              {kpis.pendingMarkdownCount}
            </span>
            <span className="text-xs text-stone-500">{t.batches}</span>
          </div>
          <p className="mt-2 text-xs text-emerald-700 font-medium tabular-nums">
            {lang === 'zh'
              ? `可避免损耗 ${formatRm(kpis.pendingPotentialSalvageRm)}`
              : `Est. ${formatRm(kpis.pendingPotentialSalvageRm)} loss avoided`}
          </p>
        </div>

        {/* Card 3: 14-Day Salvaged Revenue */}
        <div className="rounded-xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              {lang === 'zh' ? '近14天降价挽回营收' : '14d Markdown Recovery'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display tabular-nums text-2xl font-bold text-emerald-800">
              {formatRm(kpis.totalSalvagedRm)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-stone-500 tabular-nums">
            <span>
              {lang === 'zh' ? `综合挽回率 ${kpis.recoveryRatePct}%` : `Recovery rate ${kpis.recoveryRatePct}%`}
            </span>
            <span className="text-stone-400">
              {lang === 'zh' ? `报损 ${formatRm(kpis.totalWasteCostRm)}` : `Waste ${formatRm(kpis.totalWasteCostRm)}`}
            </span>
          </div>
        </div>

        {/* Card 4: Fast Shelf Audit Progress */}
        <div className="rounded-xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              {lang === 'zh' ? '今日优先巡检进度' : 'Daily Priority Audit'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <ClipboardCheck className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display tabular-nums text-2xl font-bold text-stone-900">
              {kpis.priorityAuditDone}/{kpis.priorityAuditTotal}
            </span>
            <span className="text-xs font-semibold text-blue-700 tabular-nums">{auditPct}%</span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-emerald-600 fs-bar-transition"
              style={{ width: `${auditPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-stone-500">
            {lang === 'zh'
              ? `定向巡检每班节省约 ${kpis.savedMinutesPerShift} 分钟`
              : `Saves ~${kpis.savedMinutesPerShift} min/shift vs manual checks`}
          </p>
        </div>
      </div>

      {/* Main 2-Column Operational Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left 7 cols: Priority Expiry Radar */}
        <section className="rounded-xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] xl:col-span-7">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                {lang === 'zh' ? '实时临期雷达 · 优先处理队列' : 'Live Expiry Radar · Priority Queue'}
              </h2>
              <p className="text-xs text-stone-500">
                {lang === 'zh'
                  ? '按 FEFO（先到期先处理）自动排序，可直接一键采纳 AI 折扣'
                  : 'FEFO-sorted by urgency — apply AI markdowns directly'}
              </p>
            </div>
            <button
              onClick={() => onNavigate('markdown')}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              {lang === 'zh' ? '全部降价建议' : 'All Markdowns'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-stone-100">
            {topPriority.map((batch) => {
              const rec = recommendationsById.get(batch.id);
              if (!rec) return null;
              const currentPrice =
                batch.activeDiscountPct > 0
                  ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                  : batch.originalPrice;

              return (
                <div
                  key={batch.id}
                  className="flex flex-col gap-2.5 px-5 py-3.5 transition-colors hover:bg-stone-50/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <UrgencyBadge urgency={rec.urgency} lang={lang} />
                      <CategoryBadge category={batch.category} lang={lang} />
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-600">
                        {batch.shelfCode}
                      </span>
                      <span className="text-xs font-medium text-stone-500 tabular-nums">
                        {formatCountdown(rec.hoursRemaining, lang)}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-sm font-semibold text-stone-900">
                      {lang === 'zh' ? batch.nameZh : batch.nameEn}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-stone-500 tabular-nums">
                      <span className="whitespace-nowrap">
                        {t.stock} <strong className="text-stone-700">{batch.quantity}</strong>
                      </span>
                      <span>·</span>
                      <span className="whitespace-nowrap">
                        {t.velocity} {batch.dailyVelocity}
                        {t.unitsPerDay}
                      </span>
                      <span>·</span>
                      {batch.activeDiscountPct > 0 ? (
                        <span className="whitespace-nowrap">
                          <span className="line-through text-stone-400">
                            {formatRm(batch.originalPrice)}
                          </span>{' '}
                          <strong className="text-emerald-700">
                            {formatRm(currentPrice)} (-{batch.activeDiscountPct}%)
                          </strong>
                        </span>
                      ) : (
                        <span className="whitespace-nowrap">{formatRm(batch.originalPrice)}</span>
                      )}
                    </p>
                  </div>

                  {/* Action column */}
                  <div className="flex shrink-0 items-center gap-2">
                    {rec.urgency === 'expired' ? (
                      <button
                        onClick={() => onOpenWasteModal(batch)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {lang === 'zh' ? '立即下架报损' : 'Pull & Log Waste'}
                      </button>
                    ) : rec.needsMarkdown && batch.activeDiscountPct < rec.recommendedDiscountPct ? (
                      <>
                        <button
                          onClick={() => onOpenSimulator(batch)}
                          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50"
                        >
                          {t.simulateBtn}
                        </button>
                        <button
                          onClick={() => onApplyMarkdown(batch.id, rec.recommendedDiscountPct)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 tabular-nums"
                        >
                          -{rec.recommendedDiscountPct}% → {formatRm(rec.recommendedPrice)}
                        </button>
                      </>
                    ) : batch.activeDiscountPct > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {lang === 'zh' ? `已执行 -${batch.activeDiscountPct}%` : `Active -${batch.activeDiscountPct}%`}
                      </span>
                    ) : (
                      <span className="text-xs text-stone-400">
                        {lang === 'zh' ? '销售正常' : 'On track'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5 cols: Category Health + Owner Waste Insight + Activity */}
        <div className="space-y-5 xl:col-span-5">
          {/* Category Breakdown */}
          <section className="rounded-xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-stone-900">
                {lang === 'zh' ? '四大生鲜与包装品类风险分布' : 'Category Expiry Exposure'}
              </h2>
              <button
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
              >
                {lang === 'zh' ? '查看台账' : 'Ledger'}
              </button>
            </div>
            <div className="mt-4 space-y-3.5">
              {categorySummaries.map((cat) => {
                const riskPct =
                  cat.totalUnits > 0 ? Math.round((cat.atRiskUnits / cat.totalUnits) * 100) : 0;
                return (
                  <div key={cat.category}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-800">
                        {CATEGORY_LABELS[cat.category][lang]}
                      </span>
                      <span className="tabular-nums text-stone-500">
                        {lang === 'zh'
                          ? `临期 ${cat.atRiskUnits}/${cat.totalUnits} 件 · ${formatRm(cat.atRiskValueRm)}`
                          : `${cat.atRiskUnits}/${cat.totalUnits} at-risk · ${formatRm(cat.atRiskValueRm)}`}
                      </span>
                    </div>
                    <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                      <div
                        className={`h-full fs-bar-transition ${
                          riskPct >= 45 ? 'bg-red-500' : riskPct >= 20 ? 'bg-amber-500' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, riskPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Store Owner AI Insight Card */}
          {topWasteSku && (
            <section className="rounded-xl border border-emerald-200/80 bg-[#F2F8F4] p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <TrendingDown className="h-4 w-4" />
                  {lang === 'zh' ? '店主 AI 降损洞察' : 'Owner AI Waste Insight'}
                </span>
                <button
                  onClick={() => onNavigate('analytics')}
                  className="text-xs font-medium text-emerald-700 underline-offset-2 hover:underline"
                >
                  {lang === 'zh' ? '损耗报告' : 'Full Report'}
                </button>
              </div>
              <p className="mt-2.5 text-sm font-semibold text-stone-900">
                {lang === 'zh'
                  ? `最高损耗单品：${topWasteSku.nameZh}`
                  : `Top Waste Driver: ${topWasteSku.nameEn}`}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                {lang === 'zh'
                  ? `近14天累计报损 ${topWasteSku.totalUnitsWasted} 件（成本 ${formatRm(topWasteSku.totalCostLossRm)}）。${topWasteSku.suggestionZh}`
                  : `${topWasteSku.totalUnitsWasted} pcs wasted (${formatRm(topWasteSku.totalCostLossRm)} cost) in 14d. ${topWasteSku.suggestionEn}`}
              </p>
            </section>
          )}

          {/* Recent Store Activity */}
          <section className="rounded-xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <h2 className="text-sm font-semibold text-stone-900">
              {lang === 'zh' ? '门店实时操作记录' : 'Live Store Activity'}
            </h2>
            <ul className="mt-3 space-y-2.5">
              {activities.slice(0, 5).map((ev) => {
                const timeStr = new Date(ev.timestampIso).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const dotTone =
                  ev.type === 'waste'
                    ? 'bg-red-500'
                    : ev.type === 'markdown' || ev.type === 'sold_out'
                      ? 'bg-emerald-600'
                      : 'bg-blue-500';

                return (
                  <li key={ev.id} className="flex items-start gap-2.5 text-xs">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dotTone}`} />
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug text-stone-700">
                        {lang === 'zh' ? ev.summaryZh : ev.summaryEn}
                      </p>
                    </div>
                    <span className="shrink-0 tabular-nums text-[11px] text-stone-400">
                      {timeStr}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
