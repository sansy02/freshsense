import type {
  BatchItem,
  Category,
  CategorySummary,
  MarkdownPolicy,
  MarkdownRecommendation,
  MarkdownSimulation,
  TopWastedSkuSummary,
  UrgencyLevel,
  WasteReason,
  WasteRecord,
} from '../types/inventory';

interface CategoryModelConfig {
  elasticity: number;
  perishabilityWeight: number;
  markdownHorizonHours: number;
  defaultShelfLifeDays: number;
}

export const CATEGORY_MODEL: Record<Category, CategoryModelConfig> = {
  bread: {
    elasticity: 3.3,
    perishabilityWeight: 1.28,
    markdownHorizonHours: 64,
    defaultShelfLifeDays: 4,
  },
  milk: {
    elasticity: 2.95,
    perishabilityWeight: 1.22,
    markdownHorizonHours: 84,
    defaultShelfLifeDays: 8,
  },
  yogurt: {
    elasticity: 2.65,
    perishabilityWeight: 1.08,
    markdownHorizonHours: 108,
    defaultShelfLifeDays: 14,
  },
  packaged: {
    elasticity: 2.25,
    perishabilityWeight: 0.88,
    markdownHorizonHours: 168,
    defaultShelfLifeDays: 60,
  },
};

const POLICY_WASTE_PENALTY: Record<MarkdownPolicy, number> = {
  conservative: 0.35,
  balanced: 0.8,
  zero_waste: 1.55,
};

const POLICY_MAX_DISCOUNT: Record<MarkdownPolicy, number> = {
  conservative: 40,
  balanced: 50,
  zero_waste: 60,
};

const CANDIDATE_DISCOUNTS = [0, 15, 20, 25, 30, 35, 40, 50, 60] as const;

/**
 * Malaysian 5-sen retail rounding rule (Bank Negara Malaysia rounding mechanism).
 */
export function roundMyr(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const rounded = Math.round(amount * 20) / 20;
  return Number(Math.max(0.1, rounded).toFixed(2));
}

export function formatRm(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `RM ${safe.toFixed(2)}`;
}

export function formatExpiryShort(hoursRemaining: number): string {
  if (hoursRemaining <= 0) {
    const overdue = Math.max(1, Math.round(Math.abs(hoursRemaining)));
    return `Expired ${overdue}h ago`;
  }
  if (hoursRemaining < 24) {
    return `${Math.max(1, Math.round(hoursRemaining))}h left`;
  }
  const days = Math.floor(hoursRemaining / 24);
  const remH = Math.round(hoursRemaining % 24);
  if (days <= 3 && remH > 0) return `${days}d ${remH}h left`;
  return `${days}d left`;
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });
}

export function getHoursRemaining(expiryIso: string, nowMs: number = Date.now()): number {
  const expiryMs = new Date(expiryIso).getTime();
  if (!Number.isFinite(expiryMs)) return 0;
  return (expiryMs - nowMs) / 3_600_000;
}

export function getUrgencyLevel(hoursRemaining: number): UrgencyLevel {
  if (hoursRemaining <= 0) return 'expired';
  if (hoursRemaining <= 24) return 'critical';
  if (hoursRemaining <= 72) return 'warning';
  if (hoursRemaining <= 168) return 'watch';
  return 'fresh';
}

export function getUrgencyPriority(urgency: UrgencyLevel): number {
  switch (urgency) {
    case 'expired':
      return 0;
    case 'critical':
      return 1;
    case 'warning':
      return 2;
    case 'watch':
      return 3;
    case 'fresh':
      return 4;
  }
}

function getNaturalDemandMultiplier(hoursRemaining: number): number {
  if (hoursRemaining <= 16) return 0.45;
  if (hoursRemaining <= 28) return 0.58;
  if (hoursRemaining <= 54) return 0.74;
  if (hoursRemaining <= 84) return 0.86;
  return 1.0;
}

export function simulateMarkdown(
  item: BatchItem,
  discountPct: number,
  nowMs: number = Date.now(),
): MarkdownSimulation {
  const clampedDiscount = Math.max(0, Math.min(70, Math.round(discountPct)));
  const hoursRemaining = getHoursRemaining(item.expiryIso, nowMs);
  const discountedPrice =
    clampedDiscount === 0
      ? Number(item.originalPrice.toFixed(2))
      : roundMyr(item.originalPrice * (1 - clampedDiscount / 100));

  if (hoursRemaining <= 0 || item.quantity <= 0) {
    return {
      discountPct: clampedDiscount,
      discountedPrice,
      boostedDailyVelocity: 0,
      projectedSoldUnits: 0,
      projectedWasteUnits: Math.max(0, item.quantity),
      expectedRevenueRm: 0,
      expectedProfitRm: -Math.max(0, item.quantity) * item.unitCost,
      avoidedWasteCostRm: 0,
      sellThroughPct: 0,
    };
  }

  const config = CATEGORY_MODEL[item.category];
  const baseMultiplier = getNaturalDemandMultiplier(hoursRemaining);
  const effectiveDays = Math.max(0.25, hoursRemaining / 24);
  const safeVelocity = Math.max(0.2, item.dailyVelocity);
  const d = clampedDiscount / 100;

  const baselineVelocity = safeVelocity * baseMultiplier;
  const baselineSold = Math.min(item.quantity, Math.round(baselineVelocity * effectiveDays));
  const baselineWaste = Math.max(0, item.quantity - baselineSold);

  const discountLift = d === 0 ? 1 : 1 + d * config.elasticity * (1 + 0.55 * d);
  const boostedDailyVelocity = Number((baselineVelocity * discountLift).toFixed(2));
  const projectedSoldUnits = Math.min(
    item.quantity,
    Math.round(boostedDailyVelocity * effectiveDays),
  );
  const projectedWasteUnits = Math.max(0, item.quantity - projectedSoldUnits);
  const expectedRevenueRm = Number((projectedSoldUnits * discountedPrice).toFixed(2));
  const totalBatchCost = item.quantity * item.unitCost;
  const expectedProfitRm = Number((expectedRevenueRm - totalBatchCost).toFixed(2));
  const avoidedWasteCostRm = Number(
    (Math.max(0, baselineWaste - projectedWasteUnits) * item.unitCost).toFixed(2),
  );
  const sellThroughPct = Math.round((projectedSoldUnits / item.quantity) * 100);

  return {
    discountPct: clampedDiscount,
    discountedPrice,
    boostedDailyVelocity,
    projectedSoldUnits,
    projectedWasteUnits,
    expectedRevenueRm,
    expectedProfitRm,
    avoidedWasteCostRm,
    sellThroughPct,
  };
}

export function computeMarkdownRecommendation(
  item: BatchItem,
  policy: MarkdownPolicy = 'balanced',
  nowMs: number = Date.now(),
): MarkdownRecommendation {
  const hoursRemaining = getHoursRemaining(item.expiryIso, nowMs);
  const daysRemaining = Number((hoursRemaining / 24).toFixed(1));
  const urgency = getUrgencyLevel(hoursRemaining);
  const config = CATEGORY_MODEL[item.category];
  const baseline = simulateMarkdown(item, 0, nowMs);

  if (urgency === 'expired' || item.quantity <= 0) {
    return {
      batchId: item.id,
      urgency,
      hoursRemaining,
      daysRemaining,
      riskScore: urgency === 'expired' && item.quantity > 0 ? 100 : 0,
      needsMarkdown: false,
      recommendedDiscountPct: 0,
      isBundleSuggested: false,
      recommendedPrice: item.originalPrice,
      baselineSoldUnits: 0,
      baselineWasteUnits: item.quantity,
      recommendedSoldUnits: 0,
      recommendedWasteUnits: item.quantity,
      projectedSalvageRm: 0,
      totalExpectedRevenueRm: 0,
      avoidedWasteCostRm: 0,
      reason:
        urgency === 'expired'
          ? 'Past expiry date. Pull from shelf immediately and log as waste.'
          : 'No remaining stock in this batch.',
    };
  }

  const wasteShare = item.quantity > 0 ? baseline.projectedWasteUnits / item.quantity : 0;
  const timeFactor =
    hoursRemaining <= 24
      ? 1.0
      : hoursRemaining <= 48
        ? 0.82
        : hoursRemaining <= 72
          ? 0.64
          : hoursRemaining <= 168
            ? 0.36
            : 0.08;
  const riskScore = Math.max(
    0,
    Math.min(99, Math.round((timeFactor * 58 + wasteShare * 42) * config.perishabilityWeight)),
  );

  const inHorizon =
    hoursRemaining <= config.markdownHorizonHours ||
    (hoursRemaining <= 168 && wasteShare >= 0.45);

  const wastePenalty = POLICY_WASTE_PENALTY[policy];
  const maxDiscount = POLICY_MAX_DISCOUNT[policy];

  let bestSim = baseline;
  let bestScore =
    baseline.expectedRevenueRm - baseline.projectedWasteUnits * item.unitCost * wastePenalty;

  if (inHorizon && (baseline.projectedWasteUnits > 0 || hoursRemaining <= 30)) {
    for (const candidate of CANDIDATE_DISCOUNTS) {
      if (candidate === 0 || candidate > maxDiscount) continue;
      if (hoursRemaining > 72 && candidate > 30 && policy !== 'zero_waste') continue;

      const sim = simulateMarkdown(item, candidate, nowMs);
      const score =
        sim.expectedRevenueRm - sim.projectedWasteUnits * item.unitCost * wastePenalty - 1.5;

      if (score > bestScore && sim.projectedSoldUnits > baseline.projectedSoldUnits) {
        bestScore = score;
        bestSim = sim;
      }
    }

    if (bestSim.discountPct === 0 && hoursRemaining <= 24 && baseline.projectedWasteUnits > 0) {
      const fallbackTier = policy === 'conservative' ? 25 : policy === 'balanced' ? 35 : 50;
      bestSim = simulateMarkdown(item, fallbackTier, nowMs);
    }
  }

  const needsMarkdown = bestSim.discountPct > 0;
  const extraUnitsSaved = Math.max(0, bestSim.projectedSoldUnits - baseline.projectedSoldUnits);
  const projectedSalvageRm = Number(
    Math.max(
      0,
      bestSim.expectedRevenueRm - baseline.expectedRevenueRm + extraUnitsSaved * item.unitCost * 0.45,
    ).toFixed(2),
  );
  const isBundleSuggested =
    bestSim.discountPct >= 45 && item.quantity >= 6 && hoursRemaining <= 36;

  const timeLabel =
    hoursRemaining < 24
      ? `${Math.max(1, Math.round(hoursRemaining))}h`
      : `${Math.max(1, Math.round(daysRemaining))}d`;

  const reason = needsMarkdown
    ? `${timeLabel} left with ${baseline.projectedWasteUnits} of ${item.quantity} units likely to go unsold at full price. Marking down ${bestSim.discountPct}% to ${formatRm(bestSim.discountedPrice)}${isBundleSuggested ? ' (or Buy 1 Free 1)' : ''} is projected to sell +${extraUnitsSaved} more units and save ${formatRm(bestSim.avoidedWasteCostRm)} in cost.`
    : `${timeLabel} left. Current sales pace (${item.dailyVelocity}/day) is enough to sell through at full price.`;

  return {
    batchId: item.id,
    urgency,
    hoursRemaining,
    daysRemaining,
    riskScore,
    needsMarkdown,
    recommendedDiscountPct: bestSim.discountPct,
    isBundleSuggested,
    recommendedPrice: bestSim.discountedPrice,
    baselineSoldUnits: baseline.projectedSoldUnits,
    baselineWasteUnits: baseline.projectedWasteUnits,
    recommendedSoldUnits: bestSim.projectedSoldUnits,
    recommendedWasteUnits: bestSim.projectedWasteUnits,
    projectedSalvageRm,
    totalExpectedRevenueRm: bestSim.expectedRevenueRm,
    avoidedWasteCostRm: bestSim.avoidedWasteCostRm,
    reason,
  };
}

export function summarizeCategories(
  items: BatchItem[],
  recommendationsById: Map<string, MarkdownRecommendation>,
): CategorySummary[] {
  const categories: Category[] = ['milk', 'bread', 'yogurt', 'packaged'];
  const map = new Map<Category, CategorySummary>();

  for (const category of categories) {
    map.set(category, {
      category,
      activeBatches: 0,
      totalUnits: 0,
      atRiskUnits: 0,
      atRiskValueRm: 0,
      criticalCount: 0,
      warningCount: 0,
      watchCount: 0,
      freshCount: 0,
      expiredCount: 0,
    });
  }

  for (const item of items) {
    if (item.status !== 'active' || item.quantity <= 0) continue;
    const summary = map.get(item.category);
    const rec = recommendationsById.get(item.id);
    if (!summary || !rec) continue;

    summary.activeBatches += 1;
    summary.totalUnits += item.quantity;

    if (rec.urgency === 'expired') summary.expiredCount += 1;
    else if (rec.urgency === 'critical') summary.criticalCount += 1;
    else if (rec.urgency === 'warning') summary.warningCount += 1;
    else if (rec.urgency === 'watch') summary.watchCount += 1;
    else summary.freshCount += 1;

    if (rec.urgency === 'expired' || rec.urgency === 'critical' || rec.urgency === 'warning') {
      summary.atRiskUnits += item.quantity;
      summary.atRiskValueRm = Number(
        (summary.atRiskValueRm + item.quantity * item.originalPrice).toFixed(2),
      );
    }
  }

  return categories.map((c) => map.get(c)!);
}

export function analyzeTopWastedSkus(wasteHistory: WasteRecord[]): TopWastedSkuSummary[] {
  interface Accumulator {
    sku: string;
    name: string;
    brand: string;
    category: Category;
    totalUnitsWasted: number;
    totalCostLossRm: number;
    totalRetailLossRm: number;
    reasonCounts: Record<WasteReason, number>;
  }

  const bySku = new Map<string, Accumulator>();

  for (const record of wasteHistory) {
    let acc = bySku.get(record.sku);
    if (!acc) {
      acc = {
        sku: record.sku,
        name: record.name,
        brand: record.brand,
        category: record.category,
        totalUnitsWasted: 0,
        totalCostLossRm: 0,
        totalRetailLossRm: 0,
        reasonCounts: {
          late_markdown: 0,
          overstock: 0,
          missed_check: 0,
          damaged: 0,
        },
      };
      bySku.set(record.sku, acc);
    }
    acc.totalUnitsWasted += record.unitsWasted;
    acc.totalCostLossRm += record.costLossRm;
    acc.totalRetailLossRm += record.retailLossRm;
    acc.reasonCounts[record.reason] += record.unitsWasted;
  }

  const results: TopWastedSkuSummary[] = [];

  for (const acc of bySku.values()) {
    const sortedReasons = (Object.entries(acc.reasonCounts) as [WasteReason, number][]).sort(
      (a, b) => b[1] - a[1],
    );
    const primaryReason = sortedReasons[0]?.[0] ?? 'late_markdown';

    const recommendedOrderDeltaPct =
      primaryReason === 'overstock'
        ? -20
        : primaryReason === 'late_markdown'
          ? -10
          : primaryReason === 'missed_check'
            ? -5
            : -10;

    const suggestion =
      primaryReason === 'overstock'
        ? `Cut mid-week order by ${Math.abs(recommendedOrderDeltaPct)}% (~${formatRm(acc.totalCostLossRm * 1.4)}/mo saved)`
        : primaryReason === 'late_markdown'
          ? 'Start 30% markdown 48h before expiry'
          : primaryReason === 'missed_check'
            ? 'Move older dates to front of shelf (FEFO)'
            : 'Inspect cold-chain handling on delivery';

    results.push({
      sku: acc.sku,
      name: acc.name,
      brand: acc.brand,
      category: acc.category,
      totalUnitsWasted: acc.totalUnitsWasted,
      totalCostLossRm: Number(acc.totalCostLossRm.toFixed(2)),
      totalRetailLossRm: Number(acc.totalRetailLossRm.toFixed(2)),
      primaryReason,
      recommendedOrderDeltaPct,
      suggestion,
    });
  }

  return results.sort((a, b) => b.totalCostLossRm - a.totalCostLossRm);
}

export function buildWasteReportCsv(
  wasteHistory: WasteRecord[],
  topSkus: TopWastedSkuSummary[],
): string {
  const escapeCsv = (value: string | number) => {
    const str = String(value);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const lines: string[] = [
    'FreshSense Waste Summary by SKU (MYR)',
    ['SKU', 'Product', 'Brand', 'Category', 'Units Wasted', 'Cost Loss (RM)', 'Retail Loss (RM)', 'Primary Cause', 'Recommended Action'].join(','),
  ];

  for (const sku of topSkus) {
    lines.push(
      [
        sku.sku,
        sku.name,
        sku.brand,
        sku.category,
        sku.totalUnitsWasted,
        sku.totalCostLossRm.toFixed(2),
        sku.totalRetailLossRm.toFixed(2),
        sku.primaryReason,
        sku.suggestion,
      ]
        .map(escapeCsv)
        .join(','),
    );
  }

  lines.push('');
  lines.push('Detailed Waste Log');
  lines.push(
    ['Date', 'SKU', 'Product', 'Category', 'Units Wasted', 'Cost Loss (RM)', 'Retail Loss (RM)', 'Reason'].join(','),
  );

  for (const row of wasteHistory) {
    lines.push(
      [
        row.dateIso,
        row.sku,
        row.name,
        row.category,
        row.unitsWasted,
        row.costLossRm.toFixed(2),
        row.retailLossRm.toFixed(2),
        row.reason,
      ]
        .map(escapeCsv)
        .join(','),
    );
  }

  return lines.join('\r\n');
}
