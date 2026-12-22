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

/**
 * Shoppers tend to avoid full-price fresh goods that are close to expiry
 * (reaching for fresher dates at the back of the chiller/shelf).
 */
function getNaturalDemandMultiplier(hoursRemaining: number): number {
  if (hoursRemaining <= 16) return 0.45;
  if (hoursRemaining <= 28) return 0.58;
  if (hoursRemaining <= 54) return 0.74;
  if (hoursRemaining <= 84) return 0.86;
  return 1.0;
}

/**
 * Deterministic demand-elasticity simulation for a given discount percentage.
 */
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

  // Baseline (no discount) for avoided waste computation
  const baselineVelocity = safeVelocity * baseMultiplier;
  const baselineSold = Math.min(item.quantity, Math.round(baselineVelocity * effectiveDays));
  const baselineWaste = Math.max(0, item.quantity - baselineSold);

  // Discounted demand lift (superlinear boost at clear psychological tiers like 30%-50%)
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

/**
 * Computes an explainable AI Markdown Recommendation for a batch item.
 */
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

  // Expired or empty stock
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
      confidence: 'high',
      reasonZh:
        urgency === 'expired'
          ? '批次已过保质期，禁止降价销售，请立即下架并记录报损。'
          : '当前批次无剩余库存。',
      reasonEn:
        urgency === 'expired'
          ? 'Batch has expired. Remove from shelf immediately and log waste.'
          : 'No remaining stock in this batch.',
    };
  }

  // Compute Risk Score (0-100) combining time pressure, projected waste share, and perishability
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
  const rawRisk = (timeFactor * 58 + wasteShare * 42) * config.perishabilityWeight;
  const riskScore = Math.max(0, Math.min(99, Math.round(rawRisk)));

  // Check if within markdown consideration horizon
  const inHorizon =
    hoursRemaining <= config.markdownHorizonHours ||
    (hoursRemaining <= 168 && wasteShare >= 0.45);

  const wastePenalty = POLICY_WASTE_PENALTY[policy];
  const maxDiscount = POLICY_MAX_DISCOUNT[policy];

  let bestSim = baseline;
  let bestScore = baseline.expectedRevenueRm - baseline.projectedWasteUnits * item.unitCost * wastePenalty;

  if (inHorizon && (baseline.projectedWasteUnits > 0 || hoursRemaining <= 30)) {
    for (const candidate of CANDIDATE_DISCOUNTS) {
      if (candidate === 0 || candidate > maxDiscount) continue;
      // Avoid deep >35% discounts when more than 3 days remain unless zero_waste & severe overstock
      if (hoursRemaining > 72 && candidate > 30 && policy !== 'zero_waste') continue;

      const sim = simulateMarkdown(item, candidate, nowMs);
      // Small operational label-change friction cost (RM 1.50) prevents noisy tiny recommendations
      const score =
        sim.expectedRevenueRm - sim.projectedWasteUnits * item.unitCost * wastePenalty - 1.5;

      if (score > bestScore && sim.projectedSoldUnits > baseline.projectedSoldUnits) {
        bestScore = score;
        bestSim = sim;
      }
    }

    // For critical ≤24h items with remaining projected waste, ensure at least a clear tier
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

  const confidence: 'high' | 'medium' | 'low' =
    urgency === 'critical' || (needsMarkdown && wasteShare >= 0.35)
      ? 'high'
      : needsMarkdown
        ? 'medium'
        : 'low';

  const timeLabelZh =
    hoursRemaining < 24
      ? `${Math.max(1, Math.round(hoursRemaining))} 小时`
      : `${Math.max(1, Math.round(daysRemaining))} 天`;
  const timeLabelEn =
    hoursRemaining < 24
      ? `${Math.max(1, Math.round(hoursRemaining))}h`
      : `${Math.max(1, Math.round(daysRemaining))}d`;

  let reasonZh: string;
  let reasonEn: string;

  if (needsMarkdown) {
    const bundleNoteZh = isBundleSuggested ? '（可标「买一送一」加速清货）' : '';
    const bundleNoteEn = isBundleSuggested ? ' (or Buy 1 Free 1 bundle)' : '';
    reasonZh = `剩余 ${timeLabelZh}，现有 ${item.quantity} 件按当前流速预计滞销 ${baseline.projectedWasteUnits} 件；建议降价 ${bestSim.discountPct}% 至 ${formatRm(bestSim.discountedPrice)}${bundleNoteZh}，预计多售出 ${extraUnitsSaved} 件并挽回 ${formatRm(bestSim.avoidedWasteCostRm)} 成本损耗。`;
    reasonEn = `${timeLabelEn} left — ${baseline.projectedWasteUnits} of ${item.quantity} units risk expiring unsold. Apply -${bestSim.discountPct}% to ${formatRm(bestSim.discountedPrice)}${bundleNoteEn} to move +${extraUnitsSaved} units and avoid ${formatRm(bestSim.avoidedWasteCostRm)} in waste cost.`;
  } else {
    reasonZh = `剩余 ${timeLabelZh}，按日均销量 ${item.dailyVelocity} 件预计可按原价自然售罄，暂无需降价。`;
    reasonEn = `${timeLabelEn} left — normal velocity (${item.dailyVelocity}/day) is sufficient to clear stock at full price.`;
  }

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
    confidence,
    reasonZh,
    reasonEn,
  };
}

/**
 * Single-pass category risk aggregation.
 */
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

/**
 * Aggregates waste history to identify top wasted SKUs and generate actionable AI restock advice.
 */
export function analyzeTopWastedSkus(wasteHistory: WasteRecord[]): TopWastedSkuSummary[] {
  interface Accumulator {
    sku: string;
    nameZh: string;
    nameEn: string;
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
        nameZh: record.nameZh,
        nameEn: record.nameEn,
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

    let suggestionZh: string;
    let suggestionEn: string;

    if (primaryReason === 'overstock') {
      suggestionZh = `周中进货偏多，建议单次订货量下调 ${Math.abs(recommendedOrderDeltaPct)}%，预计月省 ${formatRm(acc.totalCostLossRm * 1.4)}。`;
      suggestionEn = `Consistent mid-week overstock. Trim replenishment order by ${Math.abs(recommendedOrderDeltaPct)}% to save ~${formatRm(acc.totalCostLossRm * 1.4)}/mo.`;
    } else if (primaryReason === 'late_markdown') {
      suggestionZh = `降价触发偏晚，建议将自动预警提前至剩余 48 小时并启用 30% 首轮折扣。`;
      suggestionEn = `Markdown applied too late. Trigger first 30% discount at 48h remaining to clear stock earlier.`;
    } else if (primaryReason === 'missed_check') {
      suggestionZh = `货架深处批次漏检率高，建议补货严格执行 FEFO（先到期先陈列）并纳入每日必检。`;
      suggestionEn = `Back-of-shelf batches missed during manual checks. Enforce FEFO facing and keep on daily audit list.`;
    } else {
      suggestionZh = `冷链/包装破损占比偏高，建议检查冷藏温度与收货验货环节。`;
      suggestionEn = `Higher packaging/cold-chain damage rate. Inspect receiving condition and chiller temperature.`;
    }

    results.push({
      sku: acc.sku,
      nameZh: acc.nameZh,
      nameEn: acc.nameEn,
      brand: acc.brand,
      category: acc.category,
      totalUnitsWasted: acc.totalUnitsWasted,
      totalCostLossRm: Number(acc.totalCostLossRm.toFixed(2)),
      totalRetailLossRm: Number(acc.totalRetailLossRm.toFixed(2)),
      primaryReason,
      recommendedOrderDeltaPct,
      suggestionZh,
      suggestionEn,
    });
  }

  return results.sort((a, b) => b.totalCostLossRm - a.totalCostLossRm);
}

/**
 * Generates an RFC-4180 compliant UTF-8 BOM CSV string for Excel export.
 */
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
    '=== FreshSense Waste Summary by SKU (RM) ===',
    ['SKU', 'Product (ZH)', 'Product (EN)', 'Brand', 'Category', 'Units Wasted', 'Cost Loss (RM)', 'Retail Loss (RM)', 'Primary Cause', 'AI Restock Suggestion'].join(','),
  ];

  for (const sku of topSkus) {
    lines.push(
      [
        sku.sku,
        sku.nameZh,
        sku.nameEn,
        sku.brand,
        sku.category,
        sku.totalUnitsWasted,
        sku.totalCostLossRm.toFixed(2),
        sku.totalRetailLossRm.toFixed(2),
        sku.primaryReason,
        sku.suggestionZh,
      ]
        .map(escapeCsv)
        .join(','),
    );
  }

  lines.push('');
  lines.push('=== Detailed Waste Log ===');
  lines.push(
    ['Date', 'SKU', 'Product (ZH)', 'Category', 'Units Wasted', 'Cost Loss (RM)', 'Retail Loss (RM)', 'Reason'].join(','),
  );

  for (const row of wasteHistory) {
    lines.push(
      [
        row.dateIso,
        row.sku,
        row.nameZh,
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

  return '\uFEFF' + lines.join('\r\n');
}
