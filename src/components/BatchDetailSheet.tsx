import { useEffect, useState } from 'react';
import { Check, Minus, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import {
  formatDateShort,
  formatExpiryShort,
  formatRm,
  simulateMarkdown,
} from '../engine/expiryEngine';
import {
  ZONE_LABELS,
  type BatchItem,
  type MarkdownRecommendation,
} from '../types/inventory';
import { Button, RangeSlider, SlideSheet, StatusDot } from './ui/primitives';

interface BatchDetailSheetProps {
  batch: BatchItem | null;
  rec: MarkdownRecommendation | null;
  onClose: () => void;
  onApplyMarkdown: (batchId: string, discountPct: number) => void;
  onUpdateStock: (batchId: string, nextQty: number) => void;
  onMarkAudited: (batchId: string) => void;
  onMarkSoldOut: (batchId: string) => void;
  onOpenWasteDialog: (batch: BatchItem) => void;
  onOpenPrintDialog: (batches: BatchItem[]) => void;
}

export function BatchDetailSheet({
  batch,
  rec,
  onClose,
  onApplyMarkdown,
  onUpdateStock,
  onMarkAudited,
  onMarkSoldOut,
  onOpenWasteDialog,
  onOpenPrintDialog,
}: BatchDetailSheetProps) {
  const [discount, setDiscount] = useState(0);

  useEffect(() => {
    if (!batch || !rec) return;
    setDiscount(
      batch.activeDiscountPct > 0
        ? batch.activeDiscountPct
        : rec.recommendedDiscountPct > 0
          ? rec.recommendedDiscountPct
          : 0,
    );
  }, [batch, rec]);

  if (!batch || !rec) return null;

  const sim = simulateMarkdown(batch, discount);
  const dotTone =
    rec.urgency === 'expired' || rec.urgency === 'critical'
      ? 'red'
      : rec.urgency === 'warning'
        ? 'amber'
        : rec.urgency === 'fresh'
          ? 'green'
          : 'zinc';

  return (
    <SlideSheet
      open={Boolean(batch)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={batch.name}
      description={`${batch.brand} · ${ZONE_LABELS[batch.zone]}`}
    >
      <div className="space-y-6">
        {/* Expiry & Stock Snapshot */}
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 text-xs">
          <div>
            <p className="text-[11px] text-zinc-500">Expiry status</p>
            <div className="mt-1">
              <StatusDot tone={dotTone} label={formatExpiryShort(rec.hoursRemaining)} />
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400 tabular-nums">
              {formatDateShort(batch.expiryIso)}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-zinc-500">Current stock</p>
            <div className="mt-1 flex items-center gap-2">
              <Button
                size="icon"
                variant="outline"
                className="h-6 w-6"
                aria-label="Decrease stock"
                onClick={() => onUpdateStock(batch.id, Math.max(0, batch.quantity - 1))}
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span className="min-w-7 text-center text-sm font-semibold text-zinc-950 tabular-nums">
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
          </div>

          <div>
            <p className="text-[11px] text-zinc-500">Shelf / Lot</p>
            <p className="mt-0.5 font-mono text-zinc-800">
              {batch.shelfCode} · {batch.batchCode}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-zinc-500">Barcode</p>
            <p className="mt-0.5 font-mono text-zinc-800">{batch.barcode}</p>
          </div>

          <div>
            <p className="text-[11px] text-zinc-500">Cost / Retail</p>
            <p className="mt-0.5 font-medium text-zinc-800 tabular-nums">
              {formatRm(batch.unitCost)} / {formatRm(batch.originalPrice)}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-zinc-500">Avg daily sales</p>
            <p className="mt-0.5 font-medium text-zinc-800 tabular-nums">
              {batch.dailyVelocity} units / day
            </p>
          </div>
        </div>

        {/* Pricing Section */}
        {rec.urgency === 'expired' ? (
          <div className="rounded-lg border border-red-200 bg-red-50/70 p-4">
            <p className="text-xs font-semibold text-red-900">Batch past expiry date</p>
            <p className="mt-1 text-xs leading-relaxed text-red-800">{rec.reason}</p>
            <Button
              variant="destructive"
              className="mt-3 w-full"
              onClick={() => {
                onClose();
                onOpenWasteDialog(batch);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove from Shelf &amp; Log Waste
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-zinc-950">Markdown pricing</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">{rec.reason}</p>
            </div>

            {/* Interactive Radix Slider Card */}
            <div className="rounded-lg border border-zinc-200 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-zinc-500">Selected price</span>
                <div className="flex items-baseline gap-2 tabular-nums">
                  {discount > 0 && (
                    <span className="text-xs text-zinc-400 line-through">
                      {formatRm(batch.originalPrice)}
                    </span>
                  )}
                  <span className="text-lg font-semibold text-zinc-950">
                    {formatRm(sim.discountedPrice)}
                  </span>
                  <span className="text-xs font-medium text-zinc-500">
                    {discount === 0 ? 'Full price' : `-${discount}%`}
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <RangeSlider
                  value={discount}
                  onValueChange={setDiscount}
                  min={0}
                  max={65}
                  step={5}
                  ariaLabel="Discount percentage"
                />
              </div>

              {/* Quick Discount Tiers */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {[0, 15, 25, 35, 50].map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setDiscount(tier)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium tabular-nums transition-colors cursor-pointer ${
                      discount === tier
                        ? 'bg-zinc-900 text-white'
                        : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {tier === 0 ? '0%' : `-${tier}%`}
                  </button>
                ))}
                {rec.recommendedDiscountPct > 0 && (
                  <button
                    type="button"
                    onClick={() => setDiscount(rec.recommendedDiscountPct)}
                    className="ml-auto rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                  >
                    Suggested -{rec.recommendedDiscountPct}%
                  </button>
                )}
              </div>

              {/* Sell-through Metrics */}
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] text-zinc-500">Est. sold</p>
                  <p className="mt-0.5 text-xs font-semibold text-zinc-950">
                    {sim.projectedSoldUnits}/{batch.quantity} ({sim.sellThroughPct}%)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Est. revenue</p>
                  <p className="mt-0.5 text-xs font-semibold text-zinc-950">
                    {formatRm(sim.expectedRevenueRm)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Cost avoided</p>
                  <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                    {formatRm(sim.avoidedWasteCostRm)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  onApplyMarkdown(batch.id, discount);
                  onClose();
                }}
              >
                {discount > 0
                  ? `Apply -${discount}% (${formatRm(sim.discountedPrice)})`
                  : 'Set to Full Price'}
              </Button>
              {batch.activeDiscountPct > 0 && (
                <Button
                  variant="outline"
                  aria-label="Revert discount"
                  onClick={() => {
                    onApplyMarkdown(batch.id, 0);
                    onClose();
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Secondary Clerk Actions */}
        <div className="space-y-2 border-t border-zinc-200 pt-4">
          <p className="text-[11px] font-medium text-zinc-500">Shelf actions</p>
          <div className="grid grid-cols-2 gap-2">
            {!batch.auditedToday && rec.urgency !== 'expired' && (
              <Button
                variant="outline"
                onClick={() => {
                  onMarkAudited(batch.id);
                  onClose();
                }}
              >
                <Check className="h-3.5 w-3.5" />
                Mark Checked
              </Button>
            )}
            {batch.activeDiscountPct > 0 && (
              <Button
                variant="outline"
                onClick={() => {
                  onClose();
                  onOpenPrintDialog([batch]);
                }}
              >
                <Printer className="h-3.5 w-3.5" />
                Print Tag
              </Button>
            )}
            {rec.urgency !== 'expired' && (
              <Button
                variant="outline"
                onClick={() => {
                  onMarkSoldOut(batch.id);
                  onClose();
                }}
              >
                Mark Sold Out
              </Button>
            )}
            {rec.urgency !== 'expired' && (
              <Button
                variant="destructiveOutline"
                onClick={() => {
                  onClose();
                  onOpenWasteDialog(batch);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Log Waste
              </Button>
            )}
          </div>
        </div>
      </div>
    </SlideSheet>
  );
}
