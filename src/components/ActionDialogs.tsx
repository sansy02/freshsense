import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import {
  CATEGORY_MODEL,
  formatDateShort,
  formatRm,
  roundMyr,
} from '../engine/expiryEngine';
import type { NewBatchInput } from '../store/useFreshSenseStore';
import {
  CATEGORY_LABELS,
  WASTE_REASON_LABELS,
  ZONE_LABELS,
  type BatchItem,
  type Category,
  type StoreZone,
  type WasteReason,
} from '../types/inventory';
import { Button, ModalDialog, SimpleSelect, TextInput } from './ui/primitives';

/* ========================
   1. Log Waste Dialog
   ======================== */
export function LogWasteDialog({
  batch,
  onClose,
  onConfirm,
}: {
  batch: BatchItem | null;
  onClose: () => void;
  onConfirm: (batchId: string, units: number, reason: WasteReason) => void;
}) {
  const [units, setUnits] = useState(1);
  const [reason, setReason] = useState<WasteReason>('late_markdown');

  useEffect(() => {
    if (batch) {
      setUnits(batch.quantity);
      setReason('late_markdown');
    }
  }, [batch]);

  if (!batch) return null;

  const costImpact = units * batch.unitCost;

  return (
    <ModalDialog
      open={Boolean(batch)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Log Shelf Waste"
      description={`${batch.name} · Shelf ${batch.shelfCode} · Lot ${batch.batchCode}`}
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="waste-qty" className="block text-xs font-medium text-zinc-700">
            Units to remove (max {batch.quantity})
          </label>
          <div className="mt-1.5 flex items-center gap-3">
            <TextInput
              id="waste-qty"
              type="number"
              min={1}
              max={batch.quantity}
              value={units}
              onChange={(e) =>
                setUnits(Math.max(1, Math.min(batch.quantity, Number(e.target.value) || 1)))
              }
              className="w-24 tabular-nums"
            />
            <span className="text-xs text-zinc-500 tabular-nums">
              Cost impact:{' '}
              <strong className="font-semibold text-red-700">{formatRm(costImpact)}</strong>
            </span>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-zinc-700">Reason</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(['late_markdown', 'overstock', 'missed_check', 'damaged'] as WasteReason[]).map(
              (r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    reason === r
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  {WASTE_REASON_LABELS[r]}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onConfirm(batch.id, units, reason);
              onClose();
            }}
          >
            Confirm Waste
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}

/* ========================
   2. Add Stock Batch Dialog
   ======================== */
const STOCK_PRESETS: Array<{
  label: string;
  data: Omit<NewBatchInput, 'expiryIso' | 'batchCode'>;
}> = [
  {
    label: 'Farm Fresh Milk 1L',
    data: {
      sku: 'MY-MLK-001',
      barcode: '9556123001018',
      name: 'Farm Fresh Pure Fresh Milk 1L',
      brand: 'Farm Fresh',
      category: 'milk',
      zone: 'chiller_a1',
      shelfCode: 'A1-01',
      unitSpec: '1L',
      quantity: 16,
      unitCost: 5.9,
      originalPrice: 7.9,
      dailyVelocity: 6,
    },
  },
  {
    label: 'Gardenia White Bread',
    data: {
      sku: 'MY-BRD-001',
      barcode: '9556001102024',
      name: 'Gardenia Original Classic 400g',
      brand: 'Gardenia',
      category: 'bread',
      zone: 'bakery_b1',
      shelfCode: 'B1-01',
      unitSpec: '400g',
      quantity: 18,
      unitCost: 2.35,
      originalPrice: 3.2,
      dailyVelocity: 8,
    },
  },
  {
    label: 'Marigold Yogurt',
    data: {
      sku: 'MY-YGT-001',
      barcode: '9556091003042',
      name: 'Marigold 0% Fat Strawberry Yogurt 135g',
      brand: 'Marigold',
      category: 'yogurt',
      zone: 'chiller_a2',
      shelfCode: 'A2-01',
      unitSpec: '135g',
      quantity: 20,
      unitCost: 1.8,
      originalPrice: 2.6,
      dailyVelocity: 5,
    },
  },
];

function datePlusDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function AddStockDialog({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (input: NewBatchInput) => void;
}) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<Category>('milk');
  const [zone, setZone] = useState<StoreZone>('chiller_a1');
  const [shelfCode, setShelfCode] = useState('A1-05');
  const [barcode, setBarcode] = useState('9556123009911');
  const [quantity, setQuantity] = useState(12);
  const [unitCost, setUnitCost] = useState(5.2);
  const [originalPrice, setOriginalPrice] = useState(7.5);
  const [dailyVelocity, setDailyVelocity] = useState(4);
  const [expiryDate, setExpiryDate] = useState(() => datePlusDays(7));

  const applyCategoryDefaults = (nextCat: Category) => {
    setCategory(nextCat);
    const defaultZone: Record<Category, StoreZone> = {
      milk: 'chiller_a1',
      bread: 'bakery_b1',
      yogurt: 'chiller_a2',
      packaged: 'aisle_c1',
    };
    const defaultShelf: Record<Category, string> = {
      milk: 'A1-05',
      bread: 'B1-05',
      yogurt: 'A2-05',
      packaged: 'C1-06',
    };
    setZone(defaultZone[nextCat]);
    setShelfCode(defaultShelf[nextCat]);
    setExpiryDate(datePlusDays(CATEGORY_MODEL[nextCat].defaultShelfLifeDays));
  };

  const applyPreset = (preset: (typeof STOCK_PRESETS)[number]) => {
    setName(preset.data.name);
    setBrand(preset.data.brand);
    setCategory(preset.data.category);
    setZone(preset.data.zone);
    setShelfCode(preset.data.shelfCode);
    setBarcode(preset.data.barcode);
    setQuantity(preset.data.quantity);
    setUnitCost(preset.data.unitCost);
    setOriginalPrice(preset.data.originalPrice);
    setDailyVelocity(preset.data.dailyVelocity);
    setExpiryDate(datePlusDays(2));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = name.trim() || 'Fresh Delivery Item';
    const expiryIso = new Date(`${expiryDate}T18:00:00`).toISOString();
    const batchCode = `MY-${Math.floor(100 + Math.random() * 900)}`;

    onAdd({
      sku: `MY-${category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
      barcode: barcode.trim() || '9556000000000',
      name: finalName,
      brand: brand.trim() || 'Local MY',
      category,
      zone,
      shelfCode: shelfCode.trim() || 'A1-01',
      batchCode,
      unitSpec: '1 unit',
      quantity: Math.max(1, quantity),
      unitCost: Math.max(0.5, unitCost),
      originalPrice: Math.max(0.5, originalPrice),
      dailyVelocity: Math.max(0.5, dailyVelocity),
      expiryIso,
    });
    setName('');
    onClose();
  };

  const categoryOptions = (['milk', 'bread', 'yogurt', 'packaged'] as Category[]).map((c) => ({
    value: c,
    label: CATEGORY_LABELS[c],
  }));

  const zoneOptions = (['chiller_a1', 'bakery_b1', 'chiller_a2', 'aisle_c1'] as StoreZone[]).map(
    (z) => ({
      value: z,
      label: ZONE_LABELS[z],
    }),
  );

  return (
    <ModalDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      title="Receive New Stock Batch"
      description="Add incoming delivery stock to expiry tracking."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-zinc-500">Quick fill:</span>
          {STOCK_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            >
              + {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="add-name" className="block text-xs font-medium text-zinc-700">
              Product name
            </label>
            <TextInput
              id="add-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Farm Fresh Cafe Latte 1L"
              className="mt-1"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-700">Category</span>
            <div className="mt-1">
              <SimpleSelect
                value={category}
                onValueChange={(v) => applyCategoryDefaults(v as Category)}
                options={categoryOptions}
                ariaLabel="Product category"
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label htmlFor="add-expiry" className="block text-xs font-medium text-zinc-700">
              Expiry date
            </label>
            <TextInput
              id="add-expiry"
              required
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="mt-1 tabular-nums"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-700">Store zone</span>
            <div className="mt-1">
              <SimpleSelect
                value={zone}
                onValueChange={(v) => setZone(v as StoreZone)}
                options={zoneOptions}
                ariaLabel="Store zone"
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label htmlFor="add-shelf" className="block text-xs font-medium text-zinc-700">
              Shelf code
            </label>
            <TextInput
              id="add-shelf"
              value={shelfCode}
              onChange={(e) => setShelfCode(e.target.value)}
              placeholder="A1-05"
              className="mt-1 font-mono"
            />
          </div>

          <div>
            <label htmlFor="add-qty" className="block text-xs font-medium text-zinc-700">
              Quantity (units)
            </label>
            <TextInput
              id="add-qty"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value) || 1)}
              className="mt-1 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="add-velocity" className="block text-xs font-medium text-zinc-700">
              Avg daily sales (units/day)
            </label>
            <TextInput
              id="add-velocity"
              type="number"
              min={0.5}
              step={0.5}
              value={dailyVelocity}
              onChange={(e) => setDailyVelocity(Number(e.target.value) || 1)}
              className="mt-1 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="add-cost" className="block text-xs font-medium text-zinc-700">
              Unit cost (RM)
            </label>
            <TextInput
              id="add-cost"
              type="number"
              min={0.1}
              step={0.05}
              value={unitCost}
              onChange={(e) => setUnitCost(Number(e.target.value) || 1)}
              className="mt-1 tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="add-price" className="block text-xs font-medium text-zinc-700">
              Retail price (RM)
            </label>
            <TextInput
              id="add-price"
              type="number"
              min={0.1}
              step={0.05}
              value={originalPrice}
              onChange={(e) => setOriginalPrice(Number(e.target.value) || 1)}
              className="mt-1 tabular-nums"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Add Batch
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

/* ========================
   3. Printable Shelf Clearance Tags Dialog
   ======================== */
function MiniBarcodeSvg({ code }: { code: string }) {
  const digits = code.replace(/\D/g, '') || '9556001001';
  const bars: number[] = [];
  for (let i = 0; i < 36; i += 1) {
    const ch = digits.charCodeAt(i % digits.length);
    bars.push(((ch + i * 7) % 3) + 1);
  }
  let cursor = 0;
  return (
    <svg viewBox="0 0 110 22" className="h-5 w-28" aria-hidden="true">
      {bars.map((w, idx) => {
        const x = cursor;
        cursor += w + 1.1;
        return idx % 2 === 0 ? (
          <rect key={idx} x={x} y={0} width={w} height={22} fill="#18181b" />
        ) : null;
      })}
    </svg>
  );
}

export function PrintTagsDialog({
  batches,
  onClose,
}: {
  batches: BatchItem[] | null;
  onClose: () => void;
}) {
  if (!batches) return null;

  return (
    <ModalDialog
      open={Boolean(batches)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Clearance Shelf Tags"
      description={`${batches.length} printable shelf sticker${batches.length === 1 ? '' : 's'} ready for thermal or A4 printing.`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div id="freshsense-print-area" className="max-h-[55vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {batches.map((batch) => {
              const disc = batch.activeDiscountPct || 25;
              const salePrice = roundMyr(batch.originalPrice * (1 - disc / 100));
              return (
                <div
                  key={batch.id}
                  className="rounded-lg border-2 border-zinc-900 bg-amber-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between border-b border-zinc-300 pb-1.5">
                    <span className="text-[10px] font-bold tracking-wider text-zinc-900 uppercase">
                      Quick Sale · Reduced to Clear
                    </span>
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                      -{disc}%
                    </span>
                  </div>
                  <p className="mt-2 truncate text-sm font-semibold text-zinc-950">{batch.name}</p>
                  <div className="mt-2.5 flex items-end justify-between">
                    <div className="tabular-nums">
                      <span className="block text-[11px] text-zinc-500 line-through">
                        {formatRm(batch.originalPrice)}
                      </span>
                      <span className="text-2xl font-bold text-zinc-950">
                        {formatRm(salePrice)}
                      </span>
                    </div>
                    <div className="text-right">
                      <MiniBarcodeSvg code={batch.barcode} />
                      <p className="mt-0.5 font-mono text-[10px] text-zinc-500 tabular-nums">
                        EXP {formatDateShort(batch.expiryIso)} · {batch.shelfCode}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-3">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print Tags
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
