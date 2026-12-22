import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  ScanBarcode,
  Search,
  Tag,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { formatRm, roundMyr } from '../engine/expiryEngine';
import { COPY, ZONE_LABELS } from '../i18n/translations';
import type { BatchItem, Language, MarkdownRecommendation, StoreZone } from '../types/inventory';
import { CategoryBadge, formatCountdown, formatExpiryShortDate, UrgencyBadge } from './Badges';

interface FastAuditViewProps {
  lang: Language;
  sortedActiveBatches: BatchItem[];
  recommendationsById: Map<string, MarkdownRecommendation>;
  priorityAuditTotal: number;
  priorityAuditDone: number;
  savedMinutesPerShift: number;
  onMarkAudited: (batchId: string) => void;
  onApplyMarkdown: (batchId: string, discountPct: number) => void;
  onMarkSoldOut: (batchId: string) => void;
  onOpenWasteModal: (batch: BatchItem) => void;
}

const DEMO_BARCODES = [
  { code: '9556123001018', labelZh: 'Farm Fresh 鲜奶', labelEn: 'Farm Fresh Milk' },
  { code: '9556001102024', labelZh: 'Gardenia 白面包', labelEn: 'Gardenia Bread' },
  { code: '9556091003042', labelZh: 'Marigold 酸奶', labelEn: 'Marigold Yogurt' },
  { code: '9556001105117', labelZh: 'Twiggies 奶油夹心(已过期)', labelEn: 'Expired Cream Roll' },
];

export function FastAuditView({
  lang,
  sortedActiveBatches,
  recommendationsById,
  priorityAuditTotal,
  priorityAuditDone,
  savedMinutesPerShift,
  onMarkAudited,
  onApplyMarkdown,
  onMarkSoldOut,
  onOpenWasteModal,
}: FastAuditViewProps) {
  const t = COPY[lang];
  const [scanInput, setScanInput] = useState('');
  const [selectedZone, setSelectedZone] = useState<'all' | StoreZone>('all');
  const [onlyPriority, setOnlyPriority] = useState(true);

  const progressPct =
    priorityAuditTotal > 0 ? Math.round((priorityAuditDone / priorityAuditTotal) * 100) : 100;

  const filteredBatches = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    return sortedActiveBatches.filter((batch) => {
      const rec = recommendationsById.get(batch.id);
      if (selectedZone !== 'all' && batch.zone !== selectedZone) return false;
      if (q) {
        return (
          batch.barcode.toLowerCase().includes(q) ||
          batch.sku.toLowerCase().includes(q) ||
          batch.nameZh.toLowerCase().includes(q) ||
          batch.nameEn.toLowerCase().includes(q) ||
          batch.shelfCode.toLowerCase().includes(q) ||
          batch.batchCode.toLowerCase().includes(q)
        );
      }
      if (onlyPriority) {
        return rec ? rec.urgency !== 'fresh' : false;
      }
      return true;
    });
  }, [sortedActiveBatches, recommendationsById, selectedZone, onlyPriority, scanInput]);

  // Group by Store Zone for physical walking route efficiency
  const groupedByZone = useMemo(() => {
    const order: StoreZone[] = ['chiller_a1', 'bakery_b1', 'chiller_a2', 'aisle_c1'];
    return order
      .map((zone) => ({
        zone,
        items: filteredBatches.filter((b) => b.zone === zone),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredBatches]);

  return (
    <div className="animate-fs-view space-y-5">
      {/* Top Fast Audit Command Card */}
      <div className="rounded-xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <ScanBarcode className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-stone-900">
                {lang === 'zh' ? '极速货架巡检 · 扫码盘点模式' : 'Fast Shelf Audit · Barcode Mode'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              {lang === 'zh'
                ? '按门店走动动线（冷柜 A1 → 烘焙 B1 → 酸奶 A2 → 货架 C1）仅推送需检查批次，告别逐瓶翻找。'
                : 'Grouped by store walking route — only inspect batches nearing expiry instead of checking every unit.'}
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-lg border border-emerald-100 bg-emerald-50/60 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-emerald-700" />
              <div className="text-xs">
                <p className="font-semibold text-emerald-950 tabular-nums">
                  {lang === 'zh'
                    ? `今日进度 ${priorityAuditDone}/${priorityAuditTotal} (${progressPct}%)`
                    : `Today ${priorityAuditDone}/${priorityAuditTotal} (${progressPct}%)`}
                </p>
                <p className="text-[11px] text-emerald-800/80">
                  {lang === 'zh'
                    ? `预计节省人工盘点 ~${savedMinutesPerShift} 分钟`
                    : `Saves ~${savedMinutesPerShift} mins vs full-shelf check`}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-stone-100">
          <div
            className="h-full rounded-full bg-emerald-600 fs-bar-transition"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Barcode Scanner Input + Quick Demo Scan */}
        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder={
                lang === 'zh'
                  ? '扫码枪扫入条码（955...）或输入货位 / 商品名秒查批次...'
                  : 'Scan barcode (955...) or type shelf code / product name...'
              }
              className="w-full rounded-lg border border-stone-300 bg-stone-50/40 py-2.5 pr-9 pl-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
            {scanInput && (
              <button
                onClick={() => setScanInput('')}
                aria-label="Clear scan"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-stone-500">
              {lang === 'zh' ? '模拟扫码：' : 'Demo scan:'}
            </span>
            {DEMO_BARCODES.map((demo) => (
              <button
                key={demo.code}
                onClick={() => setScanInput(demo.code)}
                className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900"
              >
                {lang === 'zh' ? demo.labelZh : demo.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Zone Route Filter & Priority Toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setSelectedZone('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedZone === 'all'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {lang === 'zh' ? '全部货区' : 'All Zones'}
            </button>
            {(['chiller_a1', 'bakery_b1', 'chiller_a2', 'aisle_c1'] as StoreZone[]).map((z) => (
              <button
                key={z}
                onClick={() => setSelectedZone(z)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedZone === z
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
                }`}
              >
                {ZONE_LABELS[z][lang]}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700 select-none">
            <input
              type="checkbox"
              checked={onlyPriority}
              onChange={(e) => setOnlyPriority(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-stone-300 accent-emerald-700"
            />
            {onlyPriority ? t.onlyNeedCheck : t.showAllBatches}
          </label>
        </div>
      </div>

      {/* Grouped Shelf Inspection Lists */}
      {groupedByZone.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
          {t.noResults}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByZone.map(({ zone, items }) => (
            <section
              key={zone}
              className="overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/70 px-5 py-2.5">
                <h3 className="text-xs font-bold tracking-wide text-stone-800">
                  {ZONE_LABELS[zone][lang]}
                </h3>
                <span className="text-xs text-stone-500 tabular-nums">
                  {items.length} {t.batches}
                </span>
              </div>

              <div className="divide-y divide-stone-100">
                {items.map((batch) => {
                  const rec = recommendationsById.get(batch.id);
                  if (!rec) return null;
                  const activePrice =
                    batch.activeDiscountPct > 0
                      ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                      : batch.originalPrice;

                  return (
                    <div
                      key={batch.id}
                      className={`flex flex-col gap-3 px-5 py-3.5 transition-colors lg:flex-row lg:items-center lg:justify-between ${
                        batch.auditedToday ? 'bg-emerald-50/20' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                            {batch.shelfCode}
                          </span>
                          <UrgencyBadge urgency={rec.urgency} lang={lang} />
                          <CategoryBadge category={batch.category} lang={lang} />
                          <span className="font-mono text-[11px] text-stone-400">
                            {batch.barcode}
                          </span>
                          {batch.auditedToday && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              {lang === 'zh' ? '今日已检' : 'Checked'}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <p className="text-sm font-bold text-stone-900">
                            {lang === 'zh' ? batch.nameZh : batch.nameEn}
                          </p>
                          <span className="text-xs text-stone-500 tabular-nums">
                            {lang === 'zh' ? '批次' : 'Lot'} {batch.batchCode} ·{' '}
                            {lang === 'zh' ? '保质期' : 'Exp'}{' '}
                            <strong className="text-stone-700">
                              {formatExpiryShortDate(batch.expiryIso)}
                            </strong>{' '}
                            ({formatCountdown(rec.hoursRemaining, lang)})
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-stone-600 tabular-nums">
                          <span>
                            {t.stock}: <strong className="text-stone-900">{batch.quantity}</strong>
                          </span>
                          <span>
                            {batch.activeDiscountPct > 0 ? (
                              <>
                                <span className="line-through text-stone-400">
                                  {formatRm(batch.originalPrice)}
                                </span>{' '}
                                <strong className="text-emerald-700">
                                  {formatRm(activePrice)} (-{batch.activeDiscountPct}%)
                                </strong>
                              </>
                            ) : (
                              formatRm(batch.originalPrice)
                            )}
                          </span>
                        </div>
                      </div>

                      {/* 1-Tap Staff Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {rec.urgency !== 'expired' && !batch.auditedToday && (
                          <button
                            onClick={() => onMarkAudited(batch.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5 text-emerald-700" />
                            {t.markVerified}
                          </button>
                        )}

                        {rec.urgency !== 'expired' &&
                          rec.needsMarkdown &&
                          batch.activeDiscountPct < rec.recommendedDiscountPct && (
                            <button
                              onClick={() => onApplyMarkdown(batch.id, rec.recommendedDiscountPct)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 tabular-nums"
                            >
                              <Tag className="h-3.5 w-3.5" />
                              -{rec.recommendedDiscountPct}% ({formatRm(rec.recommendedPrice)})
                            </button>
                          )}

                        {rec.urgency !== 'expired' && (
                          <button
                            onClick={() => onMarkSoldOut(batch.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            {t.markSoldOut}
                          </button>
                        )}

                        <button
                          onClick={() => onOpenWasteModal(batch)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            rec.urgency === 'expired'
                              ? 'bg-rose-600 text-white hover:bg-rose-700'
                              : 'border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t.logWaste}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
