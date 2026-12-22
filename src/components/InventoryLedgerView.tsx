import { useMemo, useState } from 'react';
import { Check, Minus, MoreHorizontal, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import {
  formatDateShort,
  formatExpiryShort,
  formatRm,
  roundMyr,
} from '../engine/expiryEngine';
import {
  CATEGORY_LABELS,
  ZONE_LABELS,
  type BatchItem,
  type Category,
  type MarkdownRecommendation,
  type StoreZone,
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

interface InventoryLedgerViewProps {
  sortedActiveBatches: BatchItem[];
  recommendationsById: Map<string, MarkdownRecommendation>;
  onUpdateStock: (batchId: string, nextQty: number) => void;
  onSelectBatch: (batch: BatchItem) => void;
  onMarkAudited: (batchId: string) => void;
  onMarkSoldOut: (batchId: string) => void;
  onOpenWasteDialog: (batch: BatchItem) => void;
  onOpenPrintDialog: (batches: BatchItem[]) => void;
}

export function InventoryLedgerView({
  sortedActiveBatches,
  recommendationsById,
  onUpdateStock,
  onSelectBatch,
  onMarkAudited,
  onMarkSoldOut,
  onOpenWasteDialog,
  onOpenPrintDialog,
}: InventoryLedgerViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | Category>('all');
  const [zone, setZone] = useState<'all' | StoreZone>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedActiveBatches.filter((b) => {
      if (category !== 'all' && b.category !== category) return false;
      if (zone !== 'all' && b.zone !== zone) return false;
      if (q) {
        return (
          b.name.toLowerCase().includes(q) ||
          b.brand.toLowerCase().includes(q) ||
          b.barcode.toLowerCase().includes(q) ||
          b.shelfCode.toLowerCase().includes(q) ||
          b.batchCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sortedActiveBatches, category, zone, query]);

  const zoneOptions = [
    { value: 'all', label: 'All zones' },
    ...(['chiller_a1', 'bakery_b1', 'chiller_a2', 'aisle_c1'] as StoreZone[]).map((z) => ({
      value: z,
      label: ZONE_LABELS[z],
    })),
  ];

  return (
    <div className="animate-ui-view space-y-5">
      {/* Page Title */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-950">Inventory</h1>
          <p className="text-xs text-zinc-500">
            All {sortedActiveBatches.length} active batches across chiller, bakery, and dry aisles.
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap text-xs text-zinc-500 tabular-nums">
          {filtered.length} shown
        </span>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex w-fit flex-wrap items-center rounded-lg border border-zinc-200 bg-zinc-100/80 p-0.5">
          {(['all', 'milk', 'bread', 'yogurt', 'packaged'] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search item, lot, barcode..."
              className="pl-8 pr-7"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <SimpleSelect
            value={zone}
            onValueChange={(v) => setZone(v as 'all' | StoreZone)}
            options={zoneOptions}
            ariaLabel="Filter by store zone"
          />
        </div>
      </div>

      {/* Mobile Compact Rows */}
      <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white md:hidden">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-zinc-500">No matching batches.</div>
        ) : (
          filtered.map((batch) => {
            const rec = recommendationsById.get(batch.id);
            if (!rec) return null;
            const activePrice =
              batch.activeDiscountPct > 0
                ? roundMyr(batch.originalPrice * (1 - batch.activeDiscountPct / 100))
                : batch.originalPrice;
            const dotTone =
              rec.urgency === 'expired' || rec.urgency === 'critical'
                ? 'red'
                : rec.urgency === 'warning'
                  ? 'amber'
                  : rec.urgency === 'fresh'
                    ? 'green'
                    : 'zinc';

            return (
              <div key={batch.id} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectBatch(batch)}
                    className="min-w-0 text-left cursor-pointer"
                  >
                    <p className="truncate text-xs font-semibold text-zinc-950">{batch.name}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {CATEGORY_LABELS[batch.category]} · Shelf {batch.shelfCode} · {batch.batchCode}
                    </p>
                  </button>
                  <StatusDot tone={dotTone} label={formatExpiryShort(rec.hoursRemaining)} />
                </div>

                <div className="mt-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-6 w-6"
                      aria-label="Decrease stock"
                      onClick={() => onUpdateStock(batch.id, Math.max(0, batch.quantity - 1))}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-7 text-center text-xs font-medium tabular-nums">
                      {batch.quantity}
                    </span>
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-6 w-6"
                      aria-label="Increase stock"
                      onClick={() => onUpdateStock(batch.id, batch.quantity + 1)}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>

                  <div className="text-xs tabular-nums">
                    {batch.activeDiscountPct > 0 ? (
                      <>
                        <span className="mr-1.5 text-zinc-400 line-through">
                          {formatRm(batch.originalPrice)}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {formatRm(activePrice)} (-{batch.activeDiscountPct}%)
                        </span>
                      </>
                    ) : (
                      <span className="font-medium text-zinc-800">
                        {formatRm(batch.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Data Table */}
      <div className="hidden overflow-hidden rounded-lg border border-zinc-200 bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-medium text-zinc-500">
                <th className="py-2.5 pl-4 pr-3">Product</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Category</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Shelf</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Expiry</th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap">Stock</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Price (MYR)</th>
                <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No matching batches.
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
                  const dotTone =
                    rec.urgency === 'expired' || rec.urgency === 'critical'
                      ? 'red'
                      : rec.urgency === 'warning'
                        ? 'amber'
                        : rec.urgency === 'fresh'
                          ? 'green'
                          : 'zinc';

                  return (
                    <tr key={batch.id} className="group transition-colors hover:bg-zinc-50/80">
                      <td className="py-2.5 pl-4 pr-3">
                        <button
                          type="button"
                          onClick={() => onSelectBatch(batch)}
                          className="text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-zinc-950 group-hover:underline underline-offset-2">
                              {batch.name}
                            </span>
                            {batch.auditedToday && (
                              <Check className="h-3.5 w-3.5 text-emerald-600" aria-label="Checked" />
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                            {batch.batchCode} · {batch.barcode}
                          </p>
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-zinc-600 whitespace-nowrap">
                        {CATEGORY_LABELS[batch.category]}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-zinc-600 whitespace-nowrap">
                        {batch.shelfCode}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <StatusDot tone={dotTone} label={formatExpiryShort(rec.hoursRemaining)} />
                        <p className="mt-0.5 text-[11px] text-zinc-400 tabular-nums">
                          {formatDateShort(batch.expiryIso)}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-6 w-6"
                            aria-label="Decrease stock"
                            onClick={() => onUpdateStock(batch.id, Math.max(0, batch.quantity - 1))}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-7 text-center font-medium text-zinc-900 tabular-nums">
                            {batch.quantity}
                          </span>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-6 w-6"
                            aria-label="Increase stock"
                            onClick={() => onUpdateStock(batch.id, batch.quantity + 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                        {batch.activeDiscountPct > 0 ? (
                          <div>
                            <span className="font-semibold text-emerald-700">
                              {formatRm(activePrice)}
                            </span>
                            <span className="ml-1.5 text-[11px] text-emerald-700">
                              -{batch.activeDiscountPct}%
                            </span>
                            <p className="text-[11px] text-zinc-400 line-through">
                              {formatRm(batch.originalPrice)}
                            </p>
                          </div>
                        ) : (
                          <span className="font-medium text-zinc-800">
                            {formatRm(batch.originalPrice)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                        <RowMenu>
                          <RowMenuTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              aria-label={`Actions for ${batch.name}`}
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </Button>
                          </RowMenuTrigger>
                          <RowMenuContent>
                            <RowMenuItem onSelect={() => onSelectBatch(batch)}>
                              Inspect &amp; price
                            </RowMenuItem>
                            {!batch.auditedToday && rec.urgency !== 'expired' && (
                              <RowMenuItem onSelect={() => onMarkAudited(batch.id)}>
                                <Check className="h-3.5 w-3.5 text-zinc-400" />
                                Mark checked
                              </RowMenuItem>
                            )}
                            {batch.activeDiscountPct > 0 && (
                              <RowMenuItem onSelect={() => onOpenPrintDialog([batch])}>
                                <Printer className="h-3.5 w-3.5 text-zinc-400" />
                                Print tag
                              </RowMenuItem>
                            )}
                            {rec.urgency !== 'expired' && (
                              <RowMenuItem onSelect={() => onMarkSoldOut(batch.id)}>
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
