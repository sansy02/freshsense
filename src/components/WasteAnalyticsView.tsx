import { useMemo } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildWasteReportCsv, formatRm } from '../engine/expiryEngine';
import type { DailyTrendPoint } from '../store/useFreshSenseStore';
import {
  CATEGORY_LABELS,
  WASTE_REASON_LABELS,
  type Category,
  type TopWastedSkuSummary,
  type WasteRecord,
} from '../types/inventory';
import { Button } from './ui/primitives';

interface WasteAnalyticsViewProps {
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

interface CustomTooltipPayload {
  dataKey?: string;
  value?: number;
}

function WasteChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CustomTooltipPayload[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const wasteVal = Number(payload.find((p) => p.dataKey === 'wasteCostRm')?.value ?? 0);
  const salvagedVal = Number(payload.find((p) => p.dataKey === 'salvagedRm')?.value ?? 0);

  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-zinc-500">{label}</p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-zinc-600">
            <span className="h-2 w-2 rounded-xs bg-red-400" />
            Waste cost
          </span>
          <span className="font-semibold text-zinc-950">{formatRm(wasteVal)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-zinc-600">
            <span className="h-2 w-2 rounded-xs bg-zinc-900" />
            Recovered
          </span>
          <span className="font-semibold text-zinc-950">{formatRm(salvagedVal)}</span>
        </div>
      </div>
    </div>
  );
}

export function WasteAnalyticsView({
  wasteHistory,
  dailyTrend14d,
  topWastedSkus,
  kpis,
}: WasteAnalyticsViewProps) {
  const categoryBreakdown = useMemo(() => {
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

  const handleExportCsv = () => {
    const csv = buildWasteReportCsv(wasteHistory, topWastedSkus);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FreshSense_Waste_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-ui-view space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-950">Waste Report</h1>
          <p className="text-xs text-zinc-500">
            14-day waste loss versus markdown recovery, ranked by product cost impact.
          </p>
        </div>
        <Button variant="outline" onClick={handleExportCsv} className="w-fit">
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </Button>
      </div>

      {/* 3 Calm Headline Metrics */}
      <div className="grid grid-cols-1 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3.5">
          <p className="text-xs text-zinc-500">14-day waste cost</p>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-semibold text-zinc-950">
              {formatRm(kpis.totalWasteCostRm)}
            </span>
            <span className="text-xs text-zinc-500">{kpis.totalWasteUnits} units</span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <p className="text-xs text-zinc-500">Markdown revenue recovered</p>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-semibold text-zinc-950">
              {formatRm(kpis.totalSalvagedRm)}
            </span>
            <span className="text-xs text-emerald-700">{kpis.totalSalvagedUnits} cleared</span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <p className="text-xs text-zinc-500">Recovery rate</p>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-semibold text-zinc-950">{kpis.recoveryRatePct}%</span>
            <span className="text-xs text-zinc-500">of at-risk value saved</span>
          </div>
        </div>
      </div>

      {/* Recharts 14-Day Bar Chart */}
      <section className="rounded-lg border border-zinc-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">
              Daily Waste vs. Markdown Recovery (MYR)
            </h2>
            <p className="text-xs text-zinc-500">Past 14 days</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-zinc-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-red-400" />
              Waste cost
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-zinc-900" />
              Recovered
            </span>
          </div>
        </div>

        <div className="mt-4 w-full min-w-0">
          <ResponsiveContainer width="100%" height={236} minWidth={0}>
            <BarChart
              data={dailyTrend14d}
              margin={{ top: 8, right: 6, left: -20, bottom: 0 }}
              barGap={2}
              barCategoryGap="22%"
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                minTickGap={24}
                tick={{ fontSize: 11, fill: '#71717a' }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={44}
                tick={{ fontSize: 11, fill: '#71717a' }}
              />
              <Tooltip cursor={{ fill: '#f4f4f5' }} content={<WasteChartTooltip />} />
              <Bar
                dataKey="wasteCostRm"
                fill="#f87171"
                radius={[3, 3, 0, 0]}
                maxBarSize={14}
                isAnimationActive={false}
              />
              <Bar
                dataKey="salvagedRm"
                fill="#18181b"
                radius={[3, 3, 0, 0]}
                maxBarSize={14}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Bottom Split: Category Share + Top Wasted Products */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Category Share */}
        <section className="rounded-lg border border-zinc-200 bg-white p-4 sm:p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold text-zinc-950">Waste by Category</h2>
          <p className="text-xs text-zinc-500">Share of total cost lost</p>

          <div className="mt-4 space-y-4">
            {categoryBreakdown.map((item) => (
              <div key={item.category}>
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-medium text-zinc-900">
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  <span className="text-zinc-600">
                    <strong className="font-semibold text-zinc-950">
                      {formatRm(item.costRm)}
                    </strong>{' '}
                    ({item.pct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-zinc-900 transition-[width] duration-300"
                    style={{ width: `${Math.max(2, item.pct)}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-zinc-400 tabular-nums">
                  {item.units} units discarded
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Top Wasted Products & Order Advice */}
        <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white lg:col-span-8">
          <div className="border-b border-zinc-200 px-4 py-3.5 sm:px-5">
            <h2 className="text-sm font-semibold text-zinc-950">Top Wasted Products</h2>
            <p className="text-xs text-zinc-500">
              Ranked by cost loss with recommended replenishment adjustments
            </p>
          </div>

          {/* Mobile Compact List */}
          <div className="divide-y divide-zinc-200 md:hidden">
            {topWastedSkus.map((sku) => (
              <div key={sku.sku} className="space-y-1.5 p-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-950">{sku.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      {CATEGORY_LABELS[sku.category]} · {WASTE_REASON_LABELS[sku.primaryReason]}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-semibold text-red-700">{formatRm(sku.totalCostLossRm)}</p>
                    <p className="text-[11px] text-zinc-500">{sku.totalUnitsWasted} units</p>
                  </div>
                </div>
                <p className="text-[11px] text-zinc-600">{sku.suggestion}</p>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-medium text-zinc-500">
                  <th className="py-2.5 pl-4 pr-3 sm:pl-5">Product</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Units</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Cost Lost</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Cause</th>
                  <th className="py-2.5 pl-3 pr-4 sm:pr-5">Suggested Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {topWastedSkus.map((sku) => (
                  <tr key={sku.sku} className="hover:bg-zinc-50/70">
                    <td className="py-2.5 pl-4 pr-3 sm:pl-5">
                      <p className="font-medium text-zinc-950">{sku.name}</p>
                      <p className="text-[11px] text-zinc-400">{CATEGORY_LABELS[sku.category]}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-zinc-700 whitespace-nowrap tabular-nums">
                      {sku.totalUnitsWasted}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-red-700 whitespace-nowrap tabular-nums">
                      {formatRm(sku.totalCostLossRm)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-zinc-600">
                      {WASTE_REASON_LABELS[sku.primaryReason]}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-zinc-600 sm:pr-5">{sku.suggestion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
