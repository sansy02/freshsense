import { useMemo, useState } from 'react';
import { Minus, Plus, Printer, Search, SlidersHorizontal, Tag, Trash2, X } from 'lucide-react';
import { formatRm, roundMyr } from '../engine/expiryEngine';
import { CATEGORY_SHORT, COPY, URGENCY_LABELS } from '../i18n/translations';
import type {
  BatchItem,
  Category,
  Language,
  MarkdownRecommendation,
  UrgencyLevel,
} from '../types/inventory';
import {
  CategoryBadge,
  formatCountdown,
  formatExpiryShortDate,
  RiskBar,
  UrgencyBadge,
} from './Badges';

interface InventoryLedgerViewProps {
  lang: Language;
  sortedActiveBatches: BatchItem[];
  recommendationsById: Map<string, MarkdownRecommendation>;
  globalSearch: string;
  onChangeGlobalSearch: (value: string) => void;
  onUpdateStock: (batchId: string, nextQty: number) => void;
  onApplyMarkdown: (batchId: string, discountPct: number) => void;
  onOpenSimulator: (batch: BatchItem) => void;
  onOpenWasteModal: (batch: BatchItem) => void;
  onOpenPrintModal: (batches: BatchItem[]) => void;
}

export function InventoryLedgerView({
  lang,
  sortedActiveBatches,
  recommendationsById,
  globalSearch,
  onChangeGlobalSearch,
  onUpdateStock,
  onApplyMarkdown,
  onOpenSimulator,
  onOpenWasteModal,
  onOpenPrintModal,
}: InventoryLedgerViewProps) {
  const t = COPY[lang];
  const [categoryFilter, setCategoryFilter] = useState<'all' | Category>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [discountOnly, setDiscountOnly] = useState(false);

  const effectiveQuery = globalSearch.trim().toLowerCase();

  const filtered = useMemo(() => {
    return sortedActiveBatches.filter((b) => {
      const rec = recommendationsById.get(b.id);
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (urgencyFilter !== 'all' && rec?.urgency !== urgencyFilter) return false;
      if (discountOnly && b.activeDiscountPct <= 0) return false;
      if (effectiveQuery) {
        return (
          b.nameZh.toLowerCase().includes(effectiveQuery) ||
          b.nameEn.toLowerCase().includes(effectiveQuery) ||
          b.brand.toLowerCase().includes(effectiveQuery) ||
          b.barcode.toLowerCase().includes(effectiveQuery) ||
          b.sku.toLowerCase().includes(effectiveQuery) ||
          b.shelfCode.toLowerCase().includes(effectiveQuery) ||
          b.batchCode.toLowerCase().includes(effectiveQuery)
        );
      }
      return true;
    });
  }, [
    sortedActiveBatches,
    recommendationsById,
    categoryFilter,
    urgencyFilter,
    discountOnly,
    effectiveQuery,
  ]);

  return (
    <div className="animate-fs-view space-y-4">
      {/* Unified Filter Toolbar (Mobile search only — desktop uses sticky top search bar) */}
      <div className="rounded-xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Mobile Search Input */}
          <div className="relative sm:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => onChangeGlobalSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-lg border border-stone-200 bg-stone-50/50 py-2 pr-8 pl-9 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
            {globalSearch && (
              <button
                onClick={() => onChangeGlobalSearch('')}
                aria-label={lang === 'zh' ? '清除搜索' : 'Clear search'}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-stone-400 hover:text-stone-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Desktop Heading + Active Search Chip */}
          <div className="hidden sm:flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-stone-900">
              {lang === 'zh' ? '全量批次库存台账 (FEFO)' : 'Full Inventory Batch Ledger (FEFO)'}
            </h2>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600 tabular-nums">
              {filtered.length} {t.batches}
            </span>
            {globalSearch.trim() && (
              <button
                onClick={() => onChangeGlobalSearch('')}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
              >
                <span>“{globalSearch.trim()}”</span>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t.allCategories}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | Category)}
              className="rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs font-medium text-stone-700 focus:border-emerald-600 focus:outline-none"
            >
              <option value="all">{t.allCategories}</option>
              {(['milk', 'bread', 'yogurt', 'packaged'] as Category[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_SHORT[c][lang]}
                </option>
              ))}
            </select>

            <select
              aria-label={t.allUrgency}
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as 'all' | UrgencyLevel)}
              className="rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs font-medium text-stone-700 focus:border-emerald-600 focus:outline-none"
            >
              <option value="all">{t.allUrgency}</option>
              {(['expired', 'critical', 'warning', 'watch', 'fresh'] as UrgencyLevel[]).map((u) => (
                <option key={u} value={u}>
                  {URGENCY_LABELS[u][lang]}
                </option>
              ))}
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50/50 px-2.5 py-2 text-xs font-medium text-stone-700 select-none">
              <input
                type="checkbox"
                checked={discountOnly}
                onChange={(e) => setDiscountOnly(e.target.checked)}
                className="h-3.5 w-3.5 accent-emerald-700"
              />
              {lang === 'zh' ? '仅已降价' : 'Discounted'}
            </label>
          </div>
        </div>
      </div>

      {/* Mobile Card List (Zero horizontal clipping on narrow screens) */}
      <div className="space-y-3 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-xs text-stone-400">
            {t.noResults}
          </div>
        ) : (
          filtered.map((batch) => {
            const rec = recommendationsById.get(batch.id);
            if (!rec) return null;
            const activePrice =
              batch.activeDiscountPct > 0
                ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                : batch.originalPrice;

            return (
              <div
                key={batch.id}
                className="rounded-xl border border-stone-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <UrgencyBadge urgency={rec.urgency} lang={lang} />
                    <CategoryBadge category={batch.category} lang={lang} />
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap text-stone-700">
                      {batch.shelfCode}
                    </span>
                  </div>
                  <RiskBar score={rec.riskScore} />
                </div>

                <p className="mt-2 text-sm font-bold text-stone-900">
                  {lang === 'zh' ? batch.nameZh : batch.nameEn}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500 tabular-nums">
                  {batch.batchCode} · {formatExpiryShortDate(batch.expiryIso)} (
                  {formatCountdown(rec.hoursRemaining, lang)})
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onUpdateStock(batch.id, Math.max(0, batch.quantity - 1))}
                      aria-label={lang === 'zh' ? '减少库存' : 'Decrease stock'}
                      className="flex h-7 w-7 items-center justify-center rounded border border-stone-200 bg-white text-stone-600"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-xs font-bold text-stone-900 tabular-nums">
                      {batch.quantity}
                    </span>
                    <button
                      onClick={() => onUpdateStock(batch.id, batch.quantity + 1)}
                      aria-label={lang === 'zh' ? '增加库存' : 'Increase stock'}
                      className="flex h-7 w-7 items-center justify-center rounded border border-stone-200 bg-white text-stone-600"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="text-right tabular-nums text-xs">
                    {batch.activeDiscountPct > 0 ? (
                      <>
                        <span className="mr-1 text-[11px] text-stone-400 line-through">
                          {formatRm(batch.originalPrice)}
                        </span>
                        <strong className="text-emerald-700">
                          {formatRm(activePrice)} (-{batch.activeDiscountPct}%)
                        </strong>
                      </>
                    ) : (
                      <strong className="text-stone-900">{formatRm(batch.originalPrice)}</strong>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5">
                  {rec.urgency !== 'expired' &&
                    rec.needsMarkdown &&
                    batch.activeDiscountPct < rec.recommendedDiscountPct && (
                      <button
                        onClick={() => onApplyMarkdown(batch.id, rec.recommendedDiscountPct)}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                      >
                        <Tag className="h-3 w-3" />
                        -{rec.recommendedDiscountPct}%
                      </button>
                    )}
                  {rec.urgency !== 'expired' && (
                    <button
                      onClick={() => onOpenSimulator(batch)}
                      aria-label={t.simulateBtn}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-200 px-2.5 py-1.5 text-[11px] font-medium text-stone-700"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      {t.simulateBtn}
                    </button>
                  )}
                  {batch.activeDiscountPct > 0 && (
                    <button
                      onClick={() => onOpenPrintModal([batch])}
                      aria-label={t.printLabels}
                      className="rounded-md border border-stone-200 p-1.5 text-stone-600"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => onOpenWasteModal(batch)}
                    aria-label={t.logWaste}
                    className="rounded-md border border-rose-200 bg-rose-50/60 p-1.5 text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop FEFO Batch Table */}
      <div className="hidden overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-semibold text-stone-500">
                <th className="px-4 py-3">{lang === 'zh' ? '商品 / 批次 / 货位' : 'Product / Lot / Shelf'}</th>
                <th className="px-3 py-3">{lang === 'zh' ? '品类' : 'Category'}</th>
                <th className="px-3 py-3">{lang === 'zh' ? '保质期倒计时' : 'Expiry (FEFO)'}</th>
                <th className="px-3 py-3">{lang === 'zh' ? '风险' : 'Risk'}</th>
                <th className="px-3 py-3 text-center">{lang === 'zh' ? '实时库存' : 'Stock'}</th>
                <th className="px-3 py-3 text-right">{lang === 'zh' ? '零售价 (RM)' : 'Price (RM)'}</th>
                <th className="px-4 py-3 text-right">{lang === 'zh' ? '快捷操作' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-stone-400">
                    {t.noResults}
                  </td>
                </tr>
              ) : (
                filtered.map((batch) => {
                  const rec = recommendationsById.get(batch.id);
                  if (!rec) return null;
                  const activePrice =
                    batch.activeDiscountPct > 0
                      ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                      : batch.originalPrice;

                  return (
                    <tr key={batch.id} className="transition-colors hover:bg-stone-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900">
                          {lang === 'zh' ? batch.nameZh : batch.nameEn}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-stone-500">
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono whitespace-nowrap text-stone-700">
                            {batch.shelfCode}
                          </span>
                          <span className="font-mono whitespace-nowrap">{batch.batchCode}</span>
                          <span>·</span>
                          <span className="font-mono whitespace-nowrap text-stone-400">
                            {batch.barcode}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <CategoryBadge category={batch.category} lang={lang} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <UrgencyBadge urgency={rec.urgency} lang={lang} />
                        <p className="mt-1 text-[11px] text-stone-500 tabular-nums">
                          {formatExpiryShortDate(batch.expiryIso)} ·{' '}
                          {formatCountdown(rec.hoursRemaining, lang)}
                        </p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <RiskBar score={rec.riskScore} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => onUpdateStock(batch.id, Math.max(0, batch.quantity - 1))}
                            aria-label={lang === 'zh' ? '减少库存' : 'Decrease stock'}
                            className="flex h-6 w-6 items-center justify-center rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-8 text-center font-bold text-stone-900 tabular-nums">
                            {batch.quantity}
                          </span>
                          <button
                            onClick={() => onUpdateStock(batch.id, batch.quantity + 1)}
                            aria-label={lang === 'zh' ? '增加库存' : 'Increase stock'}
                            className="flex h-6 w-6 items-center justify-center rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        {batch.activeDiscountPct > 0 ? (
                          <div>
                            <span className="block text-[11px] text-stone-400 line-through">
                              {formatRm(batch.originalPrice)}
                            </span>
                            <span className="font-bold text-emerald-700">
                              {formatRm(activePrice)} (-{batch.activeDiscountPct}%)
                            </span>
                          </div>
                        ) : (
                          <span className="font-semibold text-stone-800">
                            {formatRm(batch.originalPrice)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {rec.urgency !== 'expired' &&
                            rec.needsMarkdown &&
                            batch.activeDiscountPct < rec.recommendedDiscountPct && (
                              <button
                                onClick={() => onApplyMarkdown(batch.id, rec.recommendedDiscountPct)}
                                title={t.applyMarkdown}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                              >
                                <Tag className="h-3 w-3" />
                                -{rec.recommendedDiscountPct}%
                              </button>
                            )}
                          {rec.urgency !== 'expired' && (
                            <button
                              onClick={() => onOpenSimulator(batch)}
                              title={t.simulateBtn}
                              aria-label={t.simulateBtn}
                              className="rounded-md border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {batch.activeDiscountPct > 0 && (
                            <button
                              onClick={() => onOpenPrintModal([batch])}
                              title={t.printLabels}
                              aria-label={t.printLabels}
                              className="rounded-md border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onOpenWasteModal(batch)}
                            title={t.logWaste}
                            aria-label={t.logWaste}
                            className="rounded-md border border-rose-200 bg-rose-50/60 p-1.5 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
