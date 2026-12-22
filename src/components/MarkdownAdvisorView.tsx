import { useState } from 'react';
import { Check, Printer, RotateCcw, SlidersHorizontal, Sparkles, Tag } from 'lucide-react';
import { formatRm, roundMyr } from '../engine/expiryEngine';
import { COPY, POLICY_META } from '../i18n/translations';
import type {
  BatchItem,
  Language,
  MarkdownPolicy,
  MarkdownRecommendation,
} from '../types/inventory';
import { CategoryBadge, formatCountdown, RiskBar, UrgencyBadge } from './Badges';

interface MarkdownAdvisorViewProps {
  lang: Language;
  policy: MarkdownPolicy;
  pendingMarkdownBatches: BatchItem[];
  discountedBatches: BatchItem[];
  recommendationsById: Map<string, MarkdownRecommendation>;
  onChangePolicy: (policy: MarkdownPolicy) => void;
  onApplyMarkdown: (batchId: string, discountPct: number) => void;
  onApplyAll: () => void;
  onOpenSimulator: (batch: BatchItem) => void;
  onOpenPrintModal: (batches: BatchItem[]) => void;
  onMarkSoldOut: (batchId: string) => void;
}

export function MarkdownAdvisorView({
  lang,
  policy,
  pendingMarkdownBatches,
  discountedBatches,
  recommendationsById,
  onChangePolicy,
  onApplyMarkdown,
  onApplyAll,
  onOpenSimulator,
  onOpenPrintModal,
  onMarkSoldOut,
}: MarkdownAdvisorViewProps) {
  const t = COPY[lang];
  const [subTab, setSubTab] = useState<'pending' | 'active'>('pending');

  const totalPendingSalvage = pendingMarkdownBatches.reduce(
    (sum, b) => sum + (recommendationsById.get(b.id)?.avoidedWasteCostRm ?? 0),
    0,
  );

  const list = subTab === 'pending' ? pendingMarkdownBatches : discountedBatches;

  return (
    <div className="animate-fs-view space-y-5">
      {/* Header & Strategy Switcher */}
      <div className="rounded-xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                <Sparkles className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-stone-900">
                {lang === 'zh' ? 'AI 智能降价引擎' : 'AI Markdown Pricing Engine'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              {lang === 'zh'
                ? '结合剩余保质期、实时库存、日均销量与品类价格弹性，自动计算最优马来西亚 5 仙取整特价。'
                : 'Calculates optimal 5-sen rounded MYR markdowns from shelf life, stock, velocity, and category elasticity.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {discountedBatches.length > 0 && (
              <button
                onClick={() => onOpenPrintModal(discountedBatches)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50"
              >
                <Printer className="h-3.5 w-3.5" />
                {t.printLabels} ({discountedBatches.length})
              </button>
            )}
            {pendingMarkdownBatches.length > 0 && (
              <button
                onClick={onApplyAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.batchApplyAll} ({pendingMarkdownBatches.length}) · {formatRm(totalPendingSalvage)}
              </button>
            )}
          </div>
        </div>

        {/* Policy Selector Pills */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(['conservative', 'balanced', 'zero_waste'] as MarkdownPolicy[]).map((p) => {
            const active = policy === p;
            const meta = POLICY_META[p];
            return (
              <button
                key={p}
                onClick={() => onChangePolicy(p)}
                className={`rounded-lg border p-3 text-left transition-all ${
                  active
                    ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600/20'
                    : 'border-stone-200 bg-stone-50/40 hover:border-stone-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-emerald-900' : 'text-stone-800'
                    }`}
                  >
                    {lang === 'zh' ? meta.zh : meta.en}
                  </span>
                  {active && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-700 text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-stone-500">
                  {lang === 'zh' ? meta.descZh : meta.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-tabs: Pending vs Active */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setSubTab('pending')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            subTab === 'pending'
              ? 'bg-stone-900 text-white'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
          }`}
        >
          {lang === 'zh' ? '待采纳建议' : 'Recommended'} ({pendingMarkdownBatches.length})
        </button>
        <button
          onClick={() => setSubTab('active')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            subTab === 'active'
              ? 'bg-stone-900 text-white'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
          }`}
        >
          {lang === 'zh' ? '正在执行特价' : 'Active Discounts'} ({discountedBatches.length})
        </button>
      </div>

      {/* Recommendation Cards */}
      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <Check className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-stone-900">
            {subTab === 'pending'
              ? lang === 'zh'
                ? '太棒了！当前所有临期高风险商品均已处理完毕'
                : 'All clear! Every high-risk batch has been priced.'
              : lang === 'zh'
                ? '当前没有正在执行折扣的批次'
                : 'No batches currently on markdown.'}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {lang === 'zh'
              ? '你可以切换至「零浪费清货」策略以提前触发更早批次的促销。'
              : 'Switch to Zero Waste policy to trigger earlier preventive markdowns.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {list.map((batch) => {
            const rec = recommendationsById.get(batch.id);
            if (!rec) return null;
            const activePrice =
              batch.activeDiscountPct > 0
                ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                : batch.originalPrice;

            return (
              <article
                key={batch.id}
                className="flex flex-col justify-between rounded-xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-stone-300"
              >
                <div>
                  {/* Top meta */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <UrgencyBadge urgency={rec.urgency} lang={lang} />
                      <CategoryBadge category={batch.category} lang={lang} />
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-600">
                        {batch.shelfCode} · {batch.batchCode}
                      </span>
                    </div>
                    <RiskBar score={rec.riskScore} />
                  </div>

                  {/* Title & Price Comparison */}
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-stone-900">
                        {lang === 'zh' ? batch.nameZh : batch.nameEn}
                      </h3>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-stone-500 tabular-nums">
                        <span className="whitespace-nowrap">{formatCountdown(rec.hoursRemaining, lang)}</span>
                        <span>·</span>
                        <span className="whitespace-nowrap">
                          {t.stock} <strong className="text-stone-800">{batch.quantity}</strong>
                        </span>
                        <span>·</span>
                        <span className="whitespace-nowrap">
                          {t.velocity} {batch.dailyVelocity}
                          {t.unitsPerDay}
                        </span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="block text-[11px] text-stone-400 line-through">
                        {formatRm(batch.originalPrice)}
                      </span>
                      {subTab === 'pending' ? (
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            -{rec.recommendedDiscountPct}%
                          </span>
                          <span className="font-display text-base font-bold text-emerald-800">
                            {formatRm(rec.recommendedPrice)}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">
                            -{batch.activeDiscountPct}%
                          </span>
                          <span className="font-display text-base font-bold text-stone-900">
                            {formatRm(activePrice)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* AI Explanation Box */}
                  <div className="mt-3 rounded-lg bg-[#F6F9F7] px-3 py-2.5 text-xs leading-relaxed text-stone-700">
                    <span className="mr-1.5 font-semibold text-emerald-800">AI:</span>
                    {lang === 'zh' ? rec.reasonZh : rec.reasonEn}
                  </div>

                  {/* Mini Impact Metrics */}
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-stone-100 bg-stone-50/50 p-2.5 text-center tabular-nums">
                    <div>
                      <p className="text-[11px] text-stone-500">
                        {lang === 'zh' ? '不降价预计报损' : 'Waste if No Action'}
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-red-600">
                        {rec.baselineWasteUnits} {t.units}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-stone-500">
                        {lang === 'zh' ? '降价后预计售出' : 'Projected Sold'}
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-emerald-700">
                        {rec.recommendedSoldUnits}/{batch.quantity} {t.units}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-stone-500">{t.projectedSalvage}</p>
                      <p className="mt-0.5 text-xs font-bold text-stone-900">
                        {formatRm(rec.avoidedWasteCostRm)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                  <button
                    onClick={() => onOpenSimulator(batch)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {t.simulateBtn}
                  </button>

                  {subTab === 'pending' ? (
                    <div className="flex items-center gap-2">
                      {rec.isBundleSuggested && (
                        <span className="rounded-md bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-900">
                          {lang === 'zh' ? '可标买一送一' : 'B1F1 Ready'}
                        </span>
                      )}
                      <button
                        onClick={() => onApplyMarkdown(batch.id, rec.recommendedDiscountPct)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
                      >
                        <Tag className="h-3.5 w-3.5" />
                        {t.applyMarkdown} (-{rec.recommendedDiscountPct}%)
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onOpenPrintModal([batch])}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {lang === 'zh' ? '标签' : 'Tag'}
                      </button>
                      <button
                        onClick={() => onApplyMarkdown(batch.id, 0)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {lang === 'zh' ? '撤回' : 'Revert'}
                      </button>
                      <button
                        onClick={() => onMarkSoldOut(batch.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {lang === 'zh' ? '已清货售罄' : 'Mark Cleared'}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
