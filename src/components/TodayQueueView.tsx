import { useMemo, useState } from 'react';
import {
  Check,
  MoreHorizontal,
  Printer,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDateShort,
  formatExpiryShort,
  formatRm,
  roundMyr,
} from '../engine/expiryEngine';
import {
  POLICY_LABELS,
  type BatchItem,
  type MarkdownPolicy,
  type MarkdownRecommendation,
} from '../types/inventory';
import {
  Button,
  RowMenu,
  RowMenuContent,
  RowMenuItem,
  RowMenuSeparator,
  RowMenuTrigger,
  SimpleSelect,
  StatusDot,
  TextInput,
} from './ui/primitives';

type QueueFilter = 'all' | 'expired' | 'pending' | 'active';

interface TodayQueueViewProps {
  actionQueueBatches: BatchItem[];
  pendingMarkdownBatches: BatchItem[];
  discountedBatches: BatchItem[];
  recommendationsById: Map<string, MarkdownRecommendation>;
  policy: MarkdownPolicy;
  kpis: {
    atRiskValueRm: number;
    atRiskBatches: number;
    expiredCount: number;
    pendingMarkdownCount: number;
    pendingPotentialSalvageRm: number;
    priorityAuditTotal: number;
    priorityAuditDone: number;
  };
  onChangePolicy: (policy: MarkdownPolicy) => void;
  onApplyMarkdown: (batchId: string, discountPct: number) => void;
  onApplyAll: () => void;
  onMarkAudited: (batchId: string) => void;
  onMarkSoldOut: (batchId: string) => void;
  onSelectBatch: (batch: BatchItem) => void;
  onOpenWasteDialog: (batch: BatchItem) => void;
  onOpenPrintDialog: (batches: BatchItem[]) => void;
}

const DEMO_SCANS = [
  { barcode: '9556123001018', label: 'Farm Fresh Milk 1L' },
  { barcode: '9556001102024', label: 'Gardenia White Bread' },
  { barcode: '9556091003042', label: 'Marigold Strawberry Yogurt' },
  { barcode: '9556001105117', label: 'Twiggies Cream Roll (Expired)' },
];

export function TodayQueueView({
  actionQueueBatches,
  pendingMarkdownBatches,
  discountedBatches,
  recommendationsById,
  policy,
  kpis,
  onChangePolicy,
  onApplyMarkdown,
  onApplyAll,
  onMarkAudited,
  onMarkSoldOut,
  onSelectBatch,
  onOpenWasteDialog,
  onOpenPrintDialog,
}: TodayQueueViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<QueueFilter>('all');

  const auditPct =
    kpis.priorityAuditTotal > 0
      ? Math.round((kpis.priorityAuditDone / kpis.priorityAuditTotal) * 100)
      : 100;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return actionQueueBatches.filter((batch) => {
      const rec = recommendationsById.get(batch.id);
      if (!rec) return false;

      if (filter === 'expired' && rec.urgency !== 'expired') return false;
      if (
        filter === 'pending' &&
        !(rec.needsMarkdown && batch.activeDiscountPct < rec.recommendedDiscountPct)
      ) {
        return false;
      }
      if (filter === 'active' && batch.activeDiscountPct <= 0) return false;

      if (q) {
        return (
          batch.name.toLowerCase().includes(q) ||
          batch.brand.toLowerCase().includes(q) ||
          batch.barcode.toLowerCase().includes(q) ||
          batch.shelfCode.toLowerCase().includes(q) ||
          batch.batchCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [actionQueueBatches, recommendationsById, filter, query]);

  const filterCounts = useMemo(() => {
    return {
      all: actionQueueBatches.length,
      expired: kpis.expiredCount,
      pending: pendingMarkdownBatches.length,
      active: discountedBatches.length,
    };
  }, [actionQueueBatches.length, kpis.expiredCount, pendingMarkdownBatches.length, discountedBatches.length]);

  const policyOptions = (['conservative', 'balanced', 'zero_waste'] as MarkdownPolicy[]).map((p) => ({
    value: p,
    label: POLICY_LABELS[p].label,
    hint: POLICY_LABELS[p].hint,
  }));

  return (
    <div className="animate-ui-view space-y-5">
      {/* Page Title */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-950">Today&apos;s Queue</h1>
          <p className="text-xs text-zinc-500">
            Expiring batches sorted by shelf life. Apply discounts early or pull expired stock.
          </p>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-0">
          {discountedBatches.length > 0 && (
            <Button variant="outline" onClick={() => onOpenPrintDialog(discountedBatches)}>
              <Printer className="h-3.5 w-3.5" />
              Print Tags ({discountedBatches.length})
            </Button>
          )}
          {pendingMarkdownBatches.length > 0 && (
            <Button variant="primary" onClick={onApplyAll}>
              Apply All Discounts ({pendingMarkdownBatches.length})
            </Button>
          )}
        </div>
      </div>

      {/* Calm 3-Metric Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3.5">
          <p className="text-xs text-zinc-500">At-risk stock (≤3d)</p>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-semibold text-zinc-950">
              {formatRm(kpis.atRiskValueRm)}
            </span>
            <span className="text-xs text-zinc-500">{kpis.atRiskBatches} batches</span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <p className="text-xs text-zinc-500">Pending markdowns</p>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-semibold text-zinc-950">
              {kpis.pendingMarkdownCount}
            </span>
            <span className="text-xs text-emerald-700">
              est. {formatRm(kpis.pendingPotentialSalvageRm)} cost avoided
            </span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Shift shelf check</span>
            <span className="font-medium text-zinc-700 tabular-nums">{auditPct}%</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-semibold text-zinc-950">
              {kpis.priorityAuditDone} / {kpis.priorityAuditTotal}
            </span>
            <span className="text-xs text-zinc-500">verified</span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-zinc-900 transition-[width] duration-200"
              style={{ width: `${auditPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Single Unified Control Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Segmented Filter Tabs */}
        <div className="inline-flex max-w-full items-center overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100/80 p-0.5">
          {(
            [
              ['all', 'All'],
              ['expired', 'Expired'],
              ['pending', 'Pending'],
              ['active', 'Discounted'],
            ] as [QueueFilter, string][]
          ).map(([id, label]) => {
            const active = filter === id;
            return (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <span>{label}</span>
                <span className="tabular-nums text-[11px] text-zinc-400">{filterCounts[id]}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Scan Demo + Policy Select */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Scan barcode or search..."
              className="pl-8 pr-7"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                aria-label="Clear filter"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <RowMenu>
            <RowMenuTrigger asChild>
              <Button variant="outline">
                <ScanBarcode className="h-3.5 w-3.5 text-zinc-500" />
                Scan Demo
              </Button>
            </RowMenuTrigger>
            <RowMenuContent>
              {DEMO_SCANS.map((item) => (
                <RowMenuItem key={item.barcode} onSelect={() => setQuery(item.barcode)}>
                  <span className="truncate">{item.label}</span>
                </RowMenuItem>
              ))}
            </RowMenuContent>
          </RowMenu>

          <SimpleSelect
            value={policy}
            onValueChange={(v) => onChangePolicy(v as MarkdownPolicy)}
            options={policyOptions}
            ariaLabel="Markdown pricing rule"
          />
        </div>
      </div>

      {/* Main Clean Action List (Mobile Cards + Desktop Table) */}
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-900">No items in this view</p>
            <p className="mt-1 text-xs text-zinc-500">
              Try clearing your filter or switch to another tab.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Compact Card Rows */}
            <div className="divide-y divide-zinc-200 md:hidden">
              {filtered.map((batch) => {
                const rec = recommendationsById.get(batch.id);
                if (!rec) return null;

                const currentPrice =
                  batch.activeDiscountPct > 0
                    ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                    : batch.originalPrice;

                const needsDiscount =
                  rec.urgency !== 'expired' &&
                  rec.needsMarkdown &&
                  batch.activeDiscountPct < rec.recommendedDiscountPct;

                const dotTone =
                  rec.urgency === 'expired' || rec.urgency === 'critical'
                    ? 'red'
                    : rec.urgency === 'warning'
                      ? 'amber'
                      : 'zinc';

                return (
                  <div key={batch.id} className="space-y-2.5 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectBatch(batch)}
                        className="min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-zinc-950">
                            {batch.name}
                          </span>
                          {batch.auditedToday && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                          Shelf {batch.shelfCode} · Lot {batch.batchCode} · {batch.quantity} pcs
                        </p>
                      </button>
                      <StatusDot tone={dotTone} label={formatExpiryShort(rec.hoursRemaining)} />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="text-xs tabular-nums">
                        {batch.activeDiscountPct > 0 ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-emerald-700">
                              {formatRm(currentPrice)}
                            </span>
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              -{batch.activeDiscountPct}%
                            </span>
                            <span className="text-[11px] text-zinc-400 line-through">
                              {formatRm(batch.originalPrice)}
                            </span>
                          </div>
                        ) : needsDiscount ? (
                          <div className="flex items-center gap-1">
                            <span className="text-zinc-400 line-through">
                              {formatRm(batch.originalPrice)}
                            </span>
                            <span className="text-zinc-300">→</span>
                            <span className="font-semibold text-zinc-950">
                              {formatRm(rec.recommendedPrice)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-medium text-zinc-700">
                            {formatRm(batch.originalPrice)}
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {rec.urgency === 'expired' ? (
                          <Button
                            size="sm"
                            variant="destructiveOutline"
                            onClick={() => onOpenWasteDialog(batch)}
                          >
                            Remove
                          </Button>
                        ) : needsDiscount ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => onApplyMarkdown(batch.id, rec.recommendedDiscountPct)}
                          >
                            Apply -{rec.recommendedDiscountPct}%
                          </Button>
                        ) : batch.activeDiscountPct > 0 ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onMarkSoldOut(batch.id)}
                          >
                            Mark Sold
                          </Button>
                        ) : !batch.auditedToday ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onMarkAudited(batch.id)}
                          >
                            Check
                          </Button>
                        ) : (
                          <span className="px-1.5 text-[11px] text-zinc-400">Checked</span>
                        )}

                        <RowMenu>
                          <RowMenuTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`More actions for ${batch.name}`}
                              className="h-7 w-7"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </Button>
                          </RowMenuTrigger>
                          <RowMenuContent>
                            <RowMenuItem onSelect={() => onSelectBatch(batch)}>
                              <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
                              Inspect &amp; adjust price
                            </RowMenuItem>
                            {!batch.auditedToday && rec.urgency !== 'expired' && (
                              <RowMenuItem onSelect={() => onMarkAudited(batch.id)}>
                                <Check className="h-3.5 w-3.5 text-zinc-400" />
                                Mark verified
                              </RowMenuItem>
                            )}
                            {batch.activeDiscountPct > 0 && (
                              <RowMenuItem onSelect={() => onOpenPrintDialog([batch])}>
                                <Printer className="h-3.5 w-3.5 text-zinc-400" />
                                Print price tag
                              </RowMenuItem>
                            )}
                            {rec.urgency !== 'expired' && (
                              <RowMenuItem onSelect={() => onMarkSoldOut(batch.id)}>
                                <Tag className="h-3.5 w-3.5 text-zinc-400" />
                                Mark sold out
                              </RowMenuItem>
                            )}
                            <RowMenuSeparator />
                            <RowMenuItem danger onSelect={() => onOpenWasteDialog(batch)}>
                              <Trash2 className="h-3.5 w-3.5" />
                              Log waste
                            </RowMenuItem>
                          </RowMenuContent>
                        </RowMenu>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop 5-Column Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-medium text-zinc-500">
                    <th className="py-2.5 pl-4 pr-3">Product</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Expires</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Stock</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">Price (MYR)</th>
                    <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filtered.map((batch) => {
                    const rec = recommendationsById.get(batch.id);
                    if (!rec) return null;

                    const currentPrice =
                      batch.activeDiscountPct > 0
                        ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                        : batch.originalPrice;

                    const needsDiscount =
                      rec.urgency !== 'expired' &&
                      rec.needsMarkdown &&
                      batch.activeDiscountPct < rec.recommendedDiscountPct;

                    const dotTone =
                      rec.urgency === 'expired' || rec.urgency === 'critical'
                        ? 'red'
                        : rec.urgency === 'warning'
                          ? 'amber'
                          : 'zinc';

                    return (
                      <tr
                        key={batch.id}
                        className="group transition-colors hover:bg-zinc-50/80"
                      >
                        <td className="py-3 pl-4 pr-3">
                          <button
                            type="button"
                            onClick={() => onSelectBatch(batch)}
                            className="block max-w-full text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-zinc-950 group-hover:underline underline-offset-2">
                                {batch.name}
                              </span>
                              {batch.auditedToday && (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                  aria-label="Checked today"
                                />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-zinc-500">
                              Shelf {batch.shelfCode} · Lot {batch.batchCode}
                            </p>
                          </button>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          <StatusDot
                            tone={dotTone}
                            label={formatExpiryShort(rec.hoursRemaining)}
                          />
                          <p className="mt-0.5 text-[11px] text-zinc-400 tabular-nums">
                            {formatDateShort(batch.expiryIso)}
                          </p>
                        </td>

                        <td className="px-3 py-3 text-right font-medium text-zinc-800 whitespace-nowrap tabular-nums">
                          {batch.quantity}
                        </td>

                        <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                          {batch.activeDiscountPct > 0 ? (
                            <div>
                              <span className="font-semibold text-emerald-700">
                                {formatRm(currentPrice)}
                              </span>
                              <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                -{batch.activeDiscountPct}%
                              </span>
                              <p className="mt-0.5 text-[11px] text-zinc-400 line-through">
                                {formatRm(batch.originalPrice)}
                              </p>
                            </div>
                          ) : needsDiscount ? (
                            <div>
                              <span className="text-zinc-400 line-through">
                                {formatRm(batch.originalPrice)}
                              </span>
                              <span className="mx-1 text-zinc-300">→</span>
                              <span className="font-semibold text-zinc-950">
                                {formatRm(rec.recommendedPrice)}
                              </span>
                              <p className="mt-0.5 text-[11px] text-zinc-500">
                                Suggest -{rec.recommendedDiscountPct}%
                                {rec.isBundleSuggested ? ' · B1F1' : ''}
                              </p>
                            </div>
                          ) : (
                            <span className="font-medium text-zinc-700">
                              {formatRm(batch.originalPrice)}
                            </span>
                          )}
                        </td>

                        <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {rec.urgency === 'expired' ? (
                              <Button
                                size="sm"
                                variant="destructiveOutline"
                                onClick={() => onOpenWasteDialog(batch)}
                              >
                                Remove
                              </Button>
                            ) : needsDiscount ? (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => onApplyMarkdown(batch.id, rec.recommendedDiscountPct)}
                              >
                                Apply -{rec.recommendedDiscountPct}%
                              </Button>
                            ) : batch.activeDiscountPct > 0 ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onMarkSoldOut(batch.id)}
                              >
                                Mark Sold
                              </Button>
                            ) : !batch.auditedToday ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onMarkAudited(batch.id)}
                              >
                                Check
                              </Button>
                            ) : (
                              <span className="px-2 text-[11px] text-zinc-400">Checked</span>
                            )}

                            <RowMenu>
                              <RowMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  aria-label={`More actions for ${batch.name}`}
                                  className="h-7 w-7"
                                >
                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                </Button>
                              </RowMenuTrigger>
                              <RowMenuContent>
                                <RowMenuItem onSelect={() => onSelectBatch(batch)}>
                                  <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
                                  Inspect &amp; adjust price
                                </RowMenuItem>
                                {!batch.auditedToday && rec.urgency !== 'expired' && (
                                  <RowMenuItem onSelect={() => onMarkAudited(batch.id)}>
                                    <Check className="h-3.5 w-3.5 text-zinc-400" />
                                    Mark verified
                                  </RowMenuItem>
                                )}
                                {batch.activeDiscountPct > 0 && (
                                  <RowMenuItem onSelect={() => onOpenPrintDialog([batch])}>
                                    <Printer className="h-3.5 w-3.5 text-zinc-400" />
                                    Print price tag
                                  </RowMenuItem>
                                )}
                                {rec.urgency !== 'expired' && (
                                  <RowMenuItem onSelect={() => onMarkSoldOut(batch.id)}>
                                    <Tag className="h-3.5 w-3.5 text-zinc-400" />
                                    Mark sold out
                                  </RowMenuItem>
                                )}
                                <RowMenuSeparator />
                                <RowMenuItem danger onSelect={() => onOpenWasteDialog(batch)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Log waste
                                </RowMenuItem>
                              </RowMenuContent>
                            </RowMenu>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
