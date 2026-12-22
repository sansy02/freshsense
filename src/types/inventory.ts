export type Category = 'milk' | 'bread' | 'yogurt' | 'packaged';

export type UrgencyLevel = 'expired' | 'critical' | 'warning' | 'watch' | 'fresh';

export type MarkdownPolicy = 'conservative' | 'balanced' | 'zero_waste';

export type StoreZone = 'chiller_a1' | 'chiller_a2' | 'bakery_b1' | 'aisle_c1';

export type ActiveTab = 'today' | 'inventory' | 'waste';

export type WasteReason = 'late_markdown' | 'overstock' | 'missed_check' | 'damaged';

export interface BatchItem {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  brand: string;
  category: Category;
  zone: StoreZone;
  shelfCode: string;
  batchCode: string;
  unitSpec: string;
  quantity: number;
  unitCost: number;
  originalPrice: number;
  dailyVelocity: number;
  expiryIso: string;
  activeDiscountPct: number;
  discountAppliedAt?: string;
  auditedToday: boolean;
  lastAuditedAt?: string;
  status: 'active' | 'sold_out' | 'wasted';
}

export interface MarkdownSimulation {
  discountPct: number;
  discountedPrice: number;
  boostedDailyVelocity: number;
  projectedSoldUnits: number;
  projectedWasteUnits: number;
  expectedRevenueRm: number;
  expectedProfitRm: number;
  avoidedWasteCostRm: number;
  sellThroughPct: number;
}

export interface MarkdownRecommendation {
  batchId: string;
  urgency: UrgencyLevel;
  hoursRemaining: number;
  daysRemaining: number;
  riskScore: number;
  needsMarkdown: boolean;
  recommendedDiscountPct: number;
  isBundleSuggested: boolean;
  recommendedPrice: number;
  baselineSoldUnits: number;
  baselineWasteUnits: number;
  recommendedSoldUnits: number;
  recommendedWasteUnits: number;
  projectedSalvageRm: number;
  totalExpectedRevenueRm: number;
  avoidedWasteCostRm: number;
  reason: string;
}

export interface WasteRecord {
  id: string;
  dateIso: string;
  sku: string;
  name: string;
  brand: string;
  category: Category;
  unitsWasted: number;
  costLossRm: number;
  retailLossRm: number;
  reason: WasteReason;
}

export interface SalvageRecord {
  id: string;
  dateIso: string;
  sku: string;
  name: string;
  category: Category;
  unitsSaved: number;
  discountPct: number;
  salvagedRm: number;
}

export interface TopWastedSkuSummary {
  sku: string;
  name: string;
  brand: string;
  category: Category;
  totalUnitsWasted: number;
  totalCostLossRm: number;
  totalRetailLossRm: number;
  primaryReason: WasteReason;
  recommendedOrderDeltaPct: number;
  suggestion: string;
}

export interface CategorySummary {
  category: Category;
  activeBatches: number;
  totalUnits: number;
  atRiskUnits: number;
  atRiskValueRm: number;
  criticalCount: number;
  warningCount: number;
  watchCount: number;
  freshCount: number;
  expiredCount: number;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  milk: 'Milk',
  bread: 'Bread',
  yogurt: 'Yogurt',
  packaged: 'Packaged',
};

export const ZONE_LABELS: Record<StoreZone, string> = {
  chiller_a1: 'Chiller A1 · Milk',
  chiller_a2: 'Chiller A2 · Yogurt',
  bakery_b1: 'Bakery B1 · Bread',
  aisle_c1: 'Aisle C1 · Packaged',
};

export const WASTE_REASON_LABELS: Record<WasteReason, string> = {
  late_markdown: 'Late markdown',
  overstock: 'Overstock',
  missed_check: 'Missed check',
  damaged: 'Damaged',
};

export const POLICY_LABELS: Record<MarkdownPolicy, { label: string; hint: string }> = {
  conservative: { label: 'Margin First', hint: 'Max 40% off' },
  balanced: { label: 'Balanced', hint: 'Max 50% off' },
  zero_waste: { label: 'Clear Fast', hint: 'Max 60% off' },
};
