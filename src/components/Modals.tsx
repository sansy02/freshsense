import { useEffect, useState } from 'react';
import { Printer, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import {
  CATEGORY_MODEL,
  formatRm,
  roundMyr,
  simulateMarkdown,
} from '../engine/expiryEngine';
import { CATEGORY_SHORT, WASTE_REASON_LABELS, ZONE_LABELS } from '../i18n/translations';
import type { NewBatchInput } from '../store/useFreshSenseStore';
import type {
  BatchItem,
  Category,
  Language,
  MarkdownRecommendation,
  StoreZone,
  WasteReason,
} from '../types/inventory';
import { formatExpiryShortDate } from './Badges';

/* ========================
   1. What-If Markdown Simulator Modal
   ======================== */
export function MarkdownSimulatorModal({
  batch,
  rec,
  lang,
  onClose,
  onApply,
}: {
  batch: BatchItem;
  rec: MarkdownRecommendation;
  lang: Language;
  onClose: () => void;
  onApply: (batchId: string, discountPct: number) => void;
}) {
  const [discount, setDiscount] = useState<number>(
    batch.activeDiscountPct > 0
      ? batch.activeDiscountPct
      : rec.recommendedDiscountPct > 0
        ? rec.recommendedDiscountPct
        : 25,
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const sim = simulateMarkdown(batch, discount);
  const baseline = simulateMarkdown(batch, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fs-sim-modal-title"
        className="animate-fs-modal w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-emerald-800">
              <SlidersHorizontal className="h-4 w-4" />
              <span className="text-xs font-bold">
                {lang === 'zh' ? 'AI 降价弹性模拟器' : 'AI Markdown Elasticity Simulator'}
              </span>
            </div>
            <h3 id="fs-sim-modal-title" className="mt-1 text-base font-bold text-stone-900">
              {lang === 'zh' ? batch.nameZh : batch.nameEn}
            </h3>
            <p className="text-xs text-stone-500 tabular-nums">
              {batch.shelfCode} · {batch.batchCode} ·{' '}
              {lang === 'zh' ? `库存 ${batch.quantity} 件` : `${batch.quantity} in stock`} ·{' '}
              {lang === 'zh' ? `成本 ${formatRm(batch.unitCost)}` : `Cost ${formatRm(batch.unitCost)}`}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Slider Control */}
        <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50/70 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-stone-700">
              {lang === 'zh' ? '设定折扣幅度' : 'Discount Percentage'}
            </span>
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-sm font-bold text-emerald-900">
                -{discount}%
              </span>
              <span className="font-display text-lg font-bold text-stone-900">
                {formatRm(sim.discountedPrice)}
              </span>
              <span className="text-xs text-stone-400 line-through">
                {formatRm(batch.originalPrice)}
              </span>
            </div>
          </div>

          <input
            type="range"
            aria-label={lang === 'zh' ? '折扣幅度滑块' : 'Discount percentage slider'}
            min={0}
            max={65}
            step={5}
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
            className="mt-3 w-full accent-emerald-700 cursor-pointer"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-stone-500">
            <div className="flex flex-wrap items-center gap-1">
              {[0, 15, 25, 35, 50].map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setDiscount(tier)}
                  className={`rounded px-2 py-0.5 font-semibold tabular-nums transition-colors ${
                    discount === tier
                      ? 'bg-emerald-700 text-white'
                      : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {tier === 0 ? (lang === 'zh' ? '原价' : '0%') : `-${tier}%`}
                </button>
              ))}
            </div>
            {rec.recommendedDiscountPct > 0 && (
              <button
                type="button"
                onClick={() => setDiscount(rec.recommendedDiscountPct)}
                className="inline-flex items-center gap-1 rounded bg-emerald-100/80 px-2 py-0.5 font-semibold text-emerald-900 hover:bg-emerald-200/70"
              >
                <Sparkles className="h-3 w-3" />
                {lang === 'zh'
                  ? `AI 推荐 -${rec.recommendedDiscountPct}%`
                  : `AI Pick -${rec.recommendedDiscountPct}%`}
              </button>
            )}
          </div>
        </div>

        {/* Live Sell-Through Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-medium text-stone-700">
              {lang === 'zh' ? '预计过期前售出率' : 'Projected Sell-Through Before Expiry'}
            </span>
            <span className="font-bold text-emerald-800">
              {sim.sellThroughPct}% ({sim.projectedSoldUnits}/{batch.quantity})
            </span>
          </div>
          <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-rose-100">
            <div
              className="h-full bg-emerald-600 fs-bar-transition"
              style={{ width: `${sim.sellThroughPct}%` }}
            />
          </div>
        </div>

        {/* Comparison Grid */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center tabular-nums">
          <div className="rounded-lg border border-stone-200 bg-white p-3">
            <p className="text-[11px] text-stone-500">
              {lang === 'zh' ? '预计残余报损' : 'Est. Waste Left'}
            </p>
            <p className="mt-1 text-base font-bold text-rose-700">
              {sim.projectedWasteUnits}
              <span className="ml-1 text-[11px] font-normal text-stone-400">
                (vs {baseline.projectedWasteUnits})
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-stone-200 bg-white p-3">
            <p className="text-[11px] text-stone-500">
              {lang === 'zh' ? '预计回收现金' : 'Expected Revenue'}
            </p>
            <p className="mt-1 text-base font-bold text-stone-900">
              {formatRm(sim.expectedRevenueRm)}
            </p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
            <p className="text-[11px] text-emerald-800">
              {lang === 'zh' ? '避免报损成本' : 'Avoided Waste'}
            </p>
            <p className="mt-1 text-base font-bold text-emerald-800">
              {formatRm(sim.avoidedWasteCostRm)}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
          >
            {lang === 'zh' ? '取消' : 'Cancel'}
          </button>
          <button
            onClick={() => {
              onApply(batch.id, discount);
              onClose();
            }}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {lang === 'zh'
              ? `应用 -${discount}% (${formatRm(sim.discountedPrice)})`
              : `Apply -${discount}% (${formatRm(sim.discountedPrice)})`}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================
   2. Log Waste Modal
   ======================== */
export function LogWasteModal({
  batch,
  lang,
  onClose,
  onConfirm,
}: {
  batch: BatchItem;
  lang: Language;
  onClose: () => void;
  onConfirm: (batchId: string, units: number, reason: WasteReason) => void;
}) {
  const [units, setUnits] = useState<number>(batch.quantity);
  const [reason, setReason] = useState<WasteReason>('late_markdown');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const costLoss = units * batch.unitCost;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fs-waste-modal-title"
        className="animate-fs-modal w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
              <Trash2 className="h-3.5 w-3.5" />
              {lang === 'zh' ? '下架报损登记' : 'Log Shelf Waste'}
            </span>
            <h3 id="fs-waste-modal-title" className="mt-1 text-base font-bold text-stone-900">
              {lang === 'zh' ? batch.nameZh : batch.nameEn}
            </h3>
            <p className="text-xs text-stone-500">
              {batch.shelfCode} · {batch.batchCode} ·{' '}
              {lang === 'zh' ? `当前剩余 ${batch.quantity} 件` : `${batch.quantity} units available`}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              {lang === 'zh' ? '下架报损数量' : 'Units to Discard'}
            </label>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={batch.quantity}
                value={units}
                onChange={(e) =>
                  setUnits(Math.max(1, Math.min(batch.quantity, Number(e.target.value) || 1)))
                }
                className="w-28 rounded-lg border border-stone-300 px-3 py-2 text-sm font-bold text-stone-900 tabular-nums focus:border-rose-500 focus:outline-none"
              />
              <span className="text-xs text-stone-500 tabular-nums">
                {lang === 'zh' ? '成本损失：' : 'Cost impact: '}
                <strong className="text-rose-700">{formatRm(costLoss)}</strong>
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              {lang === 'zh' ? '报损归因（用于店主 AI 分析）' : 'Root Cause (Feeds Owner Analytics)'}
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(['late_markdown', 'overstock', 'missed_check', 'damaged'] as WasteReason[]).map(
                (r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      reason === r
                        ? 'border-rose-600 bg-rose-50 text-rose-900'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {WASTE_REASON_LABELS[r][lang]}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
          >
            {lang === 'zh' ? '取消' : 'Cancel'}
          </button>
          <button
            onClick={() => {
              onConfirm(batch.id, units, reason);
              onClose();
            }}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            {lang === 'zh' ? '确认报损并更新看板' : 'Confirm & Log Waste'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================
   3. Quick Add New Batch Modal
   ======================== */
const QUICK_PRESETS: Array<{
  labelZh: string;
  labelEn: string;
  data: Omit<NewBatchInput, 'expiryIso' | 'batchCode'>;
}> = [
  {
    labelZh: 'Farm Fresh 鲜奶 1L',
    labelEn: 'Farm Fresh Milk 1L',
    data: {
      sku: 'MY-MLK-001',
      barcode: '9556123001018',
      nameZh: 'Farm Fresh 纯鲜奶 1L',
      nameEn: 'Farm Fresh Pure Fresh Milk 1L',
      brand: 'Farm Fresh',
      category: 'milk',
      zone: 'chiller_a1',
      shelfCode: 'A1-01',
      unitSpec: '1L 盒装',
      quantity: 16,
      unitCost: 5.9,
      originalPrice: 7.9,
      dailyVelocity: 6,
    },
  },
  {
    labelZh: 'Gardenia 白面包',
    labelEn: 'Gardenia White Bread',
    data: {
      sku: 'MY-BRD-001',
      barcode: '9556001102024',
      nameZh: 'Gardenia 经典白面包 400g',
      nameEn: 'Gardenia Original Classic 400g',
      brand: 'Gardenia',
      category: 'bread',
      zone: 'bakery_b1',
      shelfCode: 'B1-01',
      unitSpec: '400g 条装',
      quantity: 18,
      unitCost: 2.35,
      originalPrice: 3.2,
      dailyVelocity: 8,
    },
  },
  {
    labelZh: 'Marigold 草莓酸奶',
    labelEn: 'Marigold Yogurt',
    data: {
      sku: 'MY-YGT-001',
      barcode: '9556091003042',
      nameZh: 'Marigold 0% 脂肪草莓酸奶 135g',
      nameEn: 'Marigold 0% Fat Strawberry Yogurt 135g',
      brand: 'Marigold',
      category: 'yogurt',
      zone: 'chiller_a2',
      shelfCode: 'A2-01',
      unitSpec: '135g 杯装',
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

export function AddBatchModal({
  lang,
  onClose,
  onAdd,
}: {
  lang: Language;
  onClose: () => void;
  onAdd: (input: NewBatchInput) => void;
}) {
  const [nameZh, setNameZh] = useState('');
  const [nameEn, setNameEn] = useState('');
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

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

  const applyPreset = (preset: (typeof QUICK_PRESETS)[number]) => {
    setNameZh(preset.data.nameZh);
    setNameEn(preset.data.nameEn);
    setBrand(preset.data.brand);
    setCategory(preset.data.category);
    setZone(preset.data.zone);
    setShelfCode(preset.data.shelfCode);
    setBarcode(preset.data.barcode);
    setQuantity(preset.data.quantity);
    setUnitCost(preset.data.unitCost);
    setOriginalPrice(preset.data.originalPrice);
    setDailyVelocity(preset.data.dailyVelocity);
    setExpiryDate(datePlusDays(2)); // 2 days out so user immediately sees AI trigger!
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalNameZh = nameZh.trim() || nameEn.trim() || '新入库生鲜商品';
    const finalNameEn = nameEn.trim() || finalNameZh;
    const expiryIso = new Date(`${expiryDate}T18:00:00`).toISOString();
    const batchCode = `MY-${Math.floor(100 + Math.random() * 900)}`;

    onAdd({
      sku: `MY-${category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
      barcode: barcode.trim() || '9556000000000',
      nameZh: finalNameZh,
      nameEn: finalNameEn,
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
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="fs-add-modal-title"
        onSubmit={handleSubmit}
        className="animate-fs-modal w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="fs-add-modal-title" className="text-base font-bold text-stone-900">
            {lang === 'zh' ? '快捷录入新到货批次' : 'Quick Receive New Batch'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '关闭弹窗' : 'Close dialog'}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1-Click Malaysian Product Presets */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-stone-500">
            {lang === 'zh' ? '快捷模板：' : 'Quick fill:'}
          </span>
          {QUICK_PRESETS.map((p) => (
            <button
              key={p.labelEn}
              type="button"
              onClick={() => applyPreset(p)}
              className="rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100"
            >
              + {lang === 'zh' ? p.labelZh : p.labelEn}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '商品名称 *' : 'Product Name *'}
            </label>
            <input
              required
              type="text"
              value={nameZh}
              onChange={(e) => setNameZh(e.target.value)}
              placeholder={lang === 'zh' ? '例如：Farm Fresh 拿铁鲜奶 1L' : 'e.g. Farm Fresh Cafe Latte 1L'}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '品类' : 'Category'}
            </label>
            <select
              value={category}
              onChange={(e) => applyCategoryDefaults(e.target.value as Category)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            >
              {(['milk', 'bread', 'yogurt', 'packaged'] as Category[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_SHORT[c][lang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '保质期到期日 *' : 'Expiry Date *'}
            </label>
            <input
              required
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '门店货区' : 'Store Zone'}
            </label>
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value as StoreZone)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            >
              {(['chiller_a1', 'chiller_a2', 'bakery_b1', 'aisle_c1'] as StoreZone[]).map((z) => (
                <option key={z} value={z}>
                  {ZONE_LABELS[z][lang]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '货位编号' : 'Shelf Code'}
            </label>
            <input
              type="text"
              value={shelfCode}
              onChange={(e) => setShelfCode(e.target.value)}
              placeholder="A1-05"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '入库数量 (件)' : 'Batch Quantity (pcs)'}
            </label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '预计日均销量 (件/天)' : 'Daily Sales Velocity (/day)'}
            </label>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={dailyVelocity}
              onChange={(e) => setDailyVelocity(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '进货成本 (RM)' : 'Unit Cost (RM)'}
            </label>
            <input
              type="number"
              min={0.1}
              step={0.05}
              value={unitCost}
              onChange={(e) => setUnitCost(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700">
              {lang === 'zh' ? '零售原价 (RM)' : 'Retail Price (RM)'}
            </label>
            <input
              type="number"
              min={0.1}
              step={0.05}
              value={originalPrice}
              onChange={(e) => setOriginalPrice(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
          >
            {lang === 'zh' ? '取消' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {lang === 'zh' ? '确认入库并开启临期监测' : 'Save & Monitor Batch'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ========================
   4. Printable Shelf Markdown Stickers Modal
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
          <rect key={idx} x={x} y={0} width={w} height={22} fill="#111827" />
        ) : null;
      })}
    </svg>
  );
}

export function PrintLabelsModal({
  batches,
  lang,
  onClose,
}: {
  batches: BatchItem[];
  lang: Language;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fs-print-modal-title"
        className="animate-fs-modal flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-stone-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div>
            <h3 id="fs-print-modal-title" className="text-base font-bold text-stone-900">
              {lang === 'zh' ? '马来西亚货架特价贴纸预览' : 'Shelf Clearance Sticker Preview'}
            </h3>
            <p className="text-xs text-stone-500">
              {lang === 'zh'
                ? `共 ${batches.length} 张热敏/A4 特价标签，可直接打印张贴于临期商品包装`
                : `${batches.length} clearance stickers ready for thermal / A4 shelf printing`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Printer className="h-3.5 w-3.5" />
              {lang === 'zh' ? '立即打印' : 'Print Now'}
            </button>
            <button
              onClick={onClose}
              aria-label={lang === 'zh' ? '关闭弹窗' : 'Close dialog'}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div id="freshsense-print-area" className="overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {batches.map((batch) => {
              const disc = batch.activeDiscountPct || 25;
              const newPrice = roundMyr(batch.originalPrice * (1 - disc / 100));
              return (
                <div
                  key={batch.id}
                  className="overflow-hidden rounded-xl border-2 border-amber-400 bg-[#FFFDF2] p-3.5"
                >
                  <div className="flex items-center justify-between border-b border-amber-300/80 pb-1.5">
                    <span className="text-[10px] font-extrabold tracking-wider text-rose-700 uppercase">
                      TAWARAN SEGERA · 临期特惠
                    </span>
                    <span className="rounded bg-rose-600 px-2 py-0.5 text-xs font-extrabold text-white tabular-nums">
                      -{disc}% OFF
                    </span>
                  </div>

                  <p className="mt-2 truncate text-sm font-bold text-stone-900">{batch.nameZh}</p>
                  <p className="truncate text-[11px] text-stone-500">{batch.nameEn}</p>

                  <div className="mt-2.5 flex items-end justify-between">
                    <div>
                      <span className="block text-[11px] text-stone-400 line-through tabular-nums">
                        {formatRm(batch.originalPrice)}
                      </span>
                      <span className="font-display text-2xl font-extrabold text-rose-700 tabular-nums">
                        {formatRm(newPrice)}
                      </span>
                    </div>
                    <div className="text-right">
                      <MiniBarcodeSvg code={batch.barcode} />
                      <p className="mt-0.5 font-mono text-[10px] text-stone-500 tabular-nums">
                        EXP {formatExpiryShortDate(batch.expiryIso)} · {batch.shelfCode}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
