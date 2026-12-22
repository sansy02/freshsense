import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Download,
  Lightbulb,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { buildWasteReportCsv, formatRm } from '../engine/expiryEngine';
import { CATEGORY_LABELS, COPY, WASTE_REASON_LABELS } from '../i18n/translations';
import type { DailyTrendPoint } from '../store/useFreshSenseStore';
import type { Category, Language, TopWastedSkuSummary, WasteRecord } from '../types/inventory';
import { CategoryBadge } from './Badges';

interface WasteAnalyticsViewProps {
  lang: Language;
  wasteHistory: WasteRecord[];
  dailyTrend14d: DailyTrendPoint[];
  topWastedSkus: TopWastedSkuSummary[];
  kpis: {
    totalWasteCostRm: number;
    totalWasteUnits: number;
    totalSalvagedRm: number;
    totalSalvagedUnits: number;
    recoveryRatePct: number;
  };
}

const CAT_COLORS: Record<Category, string> = {
  milk: '#0284C7',
  bread: '#EA580C',
  yogurt: '#7C3AED',
  packaged: '#64748B',
};

export function WasteAnalyticsView({
  lang,
  wasteHistory,
  dailyTrend14d,
  topWastedSkus,
  kpis,
}: WasteAnalyticsViewProps) {
  const t = COPY[lang];
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const categoryWasteBreakdown = useMemo(() => {
    const totals: Record<Category, { costRm: number; units: number }> = {
      milk: { costRm: 0, units: 0 },
      bread: { costRm: 0, units: 0 },
      yogurt: { costRm: 0, units: 0 },
      packaged: { costRm: 0, units: 0 },
    };
    for (const w of wasteHistory) {
      totals[w.category].costRm += w.costLossRm;
      totals[w.category].units += w.unitsWasted;
    }
    const grand = Math.max(
      0.01,
      Object.values(totals).reduce((s, v) => s + v.costRm, 0),
    );
    return (['milk', 'bread', 'yogurt', 'packaged'] as Category[])
      .map((category) => ({
        category,
        costRm: Number(totals[category].costRm.toFixed(2)),
        units: totals[category].units,
        pct: Math.round((totals[category].costRm / grand) * 100),
      }))
      .sort((a, b) => b.costRm - a.costRm);
  }, [wasteHistory]);

  const topWasteCategory = categoryWasteBreakdown[0];

  const handleExportCsv = () => {
    const csv = buildWasteReportCsv(wasteHistory, topWastedSkus);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `FreshSense_Waste_Report_${dateStamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Bar Chart Geometry
  const maxBarValue = useMemo(() => {
    const peak = dailyTrend14d.reduce(
      (m, pt) => Math.max(m, pt.wasteCostRm, pt.salvagedRm),
      40,
    );
    return Math.ceil(peak / 20) * 20;
  }, [dailyTrend14d]);

  const chartW = 640;
  const chartH = 220;
  const padL = 44;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const groupW = innerW / Math.max(1, dailyTrend14d.length);

  // Donut Chart Geometry
  const donutR = 54;
  const donutC = 2 * Math.PI * donutR;
  const totalDonutCost = Math.max(
    0.01,
    categoryWasteBreakdown.reduce((s, c) => s + c.costRm, 0),
  );
  let cumulativeFrac = 0;

  return (
    <div className="animate-fs-view space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
              <BarChart3 className="h-4 w-4" />
            </span>
            <h2 className="text-base font-bold text-stone-900">
              {lang === 'zh' ? '店主损耗与降价挽回分析看板' : 'Owner Waste & Recovery Analytics'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {lang === 'zh'
              ? '一目了然定位最浪费的品类与单品，对比降价挽回金额，并自动生成下周订货减量建议。'
              : 'Pinpoints top wasted categories & SKUs, compares markdown recovery, and recommends order reductions.'}
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50"
        >
          <Download className="h-3.5 w-3.5" />
          {t.exportCsv}
        </button>
      </div>

      {/* 4 Owner Metrics */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-stone-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{lang === 'zh' ? '近14天累计报损成本' : '14d Total Waste Cost'}</span>
            <TrendingDown className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 font-display tabular-nums text-2xl font-bold text-rose-700">
            {formatRm(kpis.totalWasteCostRm)}
          </p>
          <p className="mt-1 text-xs text-stone-500 tabular-nums">
            {lang === 'zh' ? `共丢弃 ${kpis.totalWasteUnits} 件商品` : `${kpis.totalWasteUnits} units discarded`}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{lang === 'zh' ? '近14天降价挽回营收' : '14d Markdown Salvage'}</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display tabular-nums text-2xl font-bold text-emerald-800">
            {formatRm(kpis.totalSalvagedRm)}
          </p>
          <p className="mt-1 text-xs text-stone-500 tabular-nums">
            {lang === 'zh'
              ? `成功清货 ${kpis.totalSalvagedUnits} 件临期品`
              : `${kpis.totalSalvagedUnits} near-expiry units cleared`}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{lang === 'zh' ? '综合保鲜挽回率' : 'Overall Salvage Rate'}</span>
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              {lang === 'zh' ? '持续提升' : 'Trending Up'}
            </span>
          </div>
          <p className="mt-2 font-display tabular-nums text-2xl font-bold text-stone-900">
            {kpis.recoveryRatePct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-rose-100">
            <div
              className="h-full rounded-full bg-emerald-600 fs-bar-transition"
              style={{ width: `${kpis.recoveryRatePct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>{lang === 'zh' ? '浪费最高品类' : 'Highest Waste Category'}</span>
            <AlertCircle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-stone-900">
            {topWasteCategory ? CATEGORY_LABELS[topWasteCategory.category][lang] : '—'}
          </p>
          <p className="mt-1 text-xs text-stone-500 tabular-nums">
            {topWasteCategory
              ? lang === 'zh'
                ? `占总损耗 ${topWasteCategory.pct}% (${formatRm(topWasteCategory.costRm)})`
                : `${topWasteCategory.pct}% of total waste (${formatRm(topWasteCategory.costRm)})`
              : '—'}
          </p>
        </div>
      </div>

      {/* Charts Row: 14-Day Trend + Category Donut */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* 14-Day Waste vs Salvage Trend */}
        <section className="rounded-xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                {lang === 'zh'
                  ? '近14天趋势：报损成本 vs AI 降价挽回 (RM)'
                  : '14-Day Trend: Waste Cost vs Markdown Recovery (RM)'}
              </h3>
              <p className="text-xs text-stone-500">
                {lang === 'zh'
                  ? '随着临期提前降价执行，报损柱状显著回落、挽回金额稳步攀升'
                  : 'Hover any date to compare daily waste loss against markdown salvage'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-stone-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-400" />
                {lang === 'zh' ? '报损成本' : 'Waste Cost'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-stone-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                {lang === 'zh' ? '降价挽回' : 'Salvaged'}
              </span>
            </div>
          </div>

          <div className="relative mt-4">
            {/* Hover Readout Strip */}
            <div className="mb-2 flex h-6 items-center justify-end text-xs tabular-nums">
              {hoveredDay !== null && dailyTrend14d[hoveredDay] ? (
                <div className="inline-flex items-center gap-3 rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-medium text-white">
                  <span>{dailyTrend14d[hoveredDay].dateIso}</span>
                  <span className="text-rose-300">
                    {lang === 'zh' ? '报损' : 'Waste'}: {formatRm(dailyTrend14d[hoveredDay].wasteCostRm)}
                  </span>
                  <span className="text-emerald-300">
                    {lang === 'zh' ? '挽回' : 'Salvaged'}: {formatRm(dailyTrend14d[hoveredDay].salvagedRm)}
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-stone-400">
                  {lang === 'zh' ? '悬停日期柱查看每日明细' : 'Hover any bar for daily breakdown'}
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="14-day waste vs salvage chart"
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                const y = padT + innerH * (1 - tick);
                const val = Math.round(maxBarValue * tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke="#ECEFE9"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-stone-400 text-[10px] tabular-nums"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Paired Bars */}
              {dailyTrend14d.map((pt, idx) => {
                const xCenter = padL + idx * groupW + groupW / 2;
                const barW = Math.min(11, groupW * 0.32);
                const wasteH = (pt.wasteCostRm / maxBarValue) * innerH;
                const salvageH = (pt.salvagedRm / maxBarValue) * innerH;
                const isHover = hoveredDay === idx;

                return (
                  <g
                    key={pt.dateIso}
                    onMouseEnter={() => setHoveredDay(idx)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="cursor-pointer"
                  >
                    {isHover && (
                      <rect
                        x={padL + idx * groupW + 2}
                        y={padT}
                        width={groupW - 4}
                        height={innerH}
                        rx={4}
                        fill="#F1F5F2"
                      />
                    )}
                    {/* Waste Bar */}
                    <rect
                      x={xCenter - barW - 1.5}
                      y={padT + innerH - wasteH}
                      width={barW}
                      height={Math.max(0, wasteH)}
                      rx={2.5}
                      fill={isHover ? '#E11D48' : '#FB7185'}
                      className="transition-all duration-200"
                    />
                    {/* Salvage Bar */}
                    <rect
                      x={xCenter + 1.5}
                      y={padT + innerH - salvageH}
                      width={barW}
                      height={Math.max(0, salvageH)}
                      rx={2.5}
                      fill={isHover ? '#0F5132' : '#16A34A'}
                      className="transition-all duration-200"
                    />
                    {/* Date Label (odd indices = evenly spaced every 2 days, landing cleanly on today) */}
                    {idx % 2 === 1 && (
                      <text
                        x={xCenter}
                        y={chartH - 8}
                        textAnchor="middle"
                        className={`text-[10px] tabular-nums ${
                          isHover ? 'fill-stone-900 font-semibold' : 'fill-stone-400'
                        }`}
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Category Waste Breakdown Donut */}
        <section className="rounded-xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] xl:col-span-5">
          <h3 className="text-sm font-semibold text-stone-900">
            {lang === 'zh' ? '各品类报损占比 (RM 成本)' : 'Waste Share by Category (RM Cost)'}
          </h3>
          <p className="text-xs text-stone-500">
            {lang === 'zh'
              ? '牛奶与面包周转短，占小型超市 70% 以上临期损耗'
              : 'Short shelf-life milk & bread drive most mini-mart expiry losses'}
          </p>

          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-36 w-36 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx={70}
                  cy={70}
                  r={donutR}
                  fill="none"
                  stroke="#F1F5F2"
                  strokeWidth={18}
                />
                {categoryWasteBreakdown.map((seg) => {
                  const frac = seg.costRm / totalDonutCost;
                  const dashLen = frac * donutC;
                  const dashOffset = -cumulativeFrac * donutC;
                  cumulativeFrac += frac;
                  if (seg.costRm <= 0) return null;
                  return (
                    <circle
                      key={seg.category}
                      cx={70}
                      cy={70}
                      r={donutR}
                      fill="none"
                      stroke={CAT_COLORS[seg.category]}
                      strokeWidth={18}
                      strokeDasharray={`${Math.max(1, dashLen - 1.5)} ${donutC}`}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-300"
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-medium text-stone-400">
                  {lang === 'zh' ? '总报损' : 'Total Loss'}
                </span>
                <span className="font-display tabular-nums text-sm font-bold text-stone-900">
                  {formatRm(kpis.totalWasteCostRm)}
                </span>
              </div>
            </div>

            <div className="w-full flex-1 space-y-2.5">
              {categoryWasteBreakdown.map((seg) => (
                <div key={seg.category} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CAT_COLORS[seg.category] }}
                    />
                    <span className="font-medium text-stone-800">
                      {CATEGORY_LABELS[seg.category][lang]}
                    </span>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="font-semibold text-stone-900">{formatRm(seg.costRm)}</span>
                    <span className="ml-1.5 text-stone-400">({seg.pct}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Top Wasted SKUs Table + AI Restock Suggestions */}
      <section className="overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-stone-900">
              {lang === 'zh'
                ? '高损耗单品 TOP 排行榜 & AI 订货优化建议'
                : 'Top Wasted SKUs & AI Replenishment Adjustments'}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-stone-500">
            {lang === 'zh'
              ? '解决「店主不知道哪些食品浪费最多」——按成本损失排序并定位根因'
              : 'Ranked by RM cost lost with root-cause attribution and order-size advice'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50/70 text-[11px] font-semibold text-stone-500">
                <th className="px-5 py-2.5">{lang === 'zh' ? '排名 / 商品' : 'Rank / Product'}</th>
                <th className="px-3 py-2.5">{lang === 'zh' ? '品类' : 'Category'}</th>
                <th className="px-3 py-2.5 text-right">{lang === 'zh' ? '报损数量' : 'Wasted Qty'}</th>
                <th className="px-3 py-2.5 text-right">{lang === 'zh' ? '成本损失' : 'Cost Loss'}</th>
                <th className="px-3 py-2.5">{lang === 'zh' ? '主要原因' : 'Primary Cause'}</th>
                <th className="px-5 py-2.5">{lang === 'zh' ? 'AI 降损与订货建议' : 'AI Restock Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {topWastedSkus.map((sku, idx) => (
                <tr key={sku.sku} className="transition-colors hover:bg-stone-50/60">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                          idx === 0
                            ? 'bg-rose-100 text-rose-700'
                            : idx === 1
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-stone-900">
                          {lang === 'zh' ? sku.nameZh : sku.nameEn}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          {sku.brand} · {sku.sku}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <CategoryBadge category={sku.category} lang={lang} />
                  </td>
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap text-stone-800 tabular-nums">
                    {sku.totalUnitsWasted} {t.units}
                  </td>
                  <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-rose-700 tabular-nums">
                    {formatRm(sku.totalCostLossRm)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span className="inline-flex whitespace-nowrap rounded-md border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-700">
                      {WASTE_REASON_LABELS[sku.primaryReason][lang]}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-stone-600">
                    {lang === 'zh' ? sku.suggestionZh : sku.suggestionEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
