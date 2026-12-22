export type Category = 'milk' | 'bread' | 'yogurt' | 'packaged';

export type UrgencyLevel = 'expired' | 'critical' | 'warning' | 'watch' | 'fresh';

export type MarkdownPolicy = 'conservative' | 'balanced' | 'zero_waste';

export type Language = 'zh' | 'en';

export type StoreZone = 'chiller_a1' | 'chiller_a2' | 'bakery_b1' | 'aisle_c1';

export type ActiveTab = 'overview' | 'markdown' | 'audit' | 'analytics' | 'inventory';

export type WasteReason = 'late_markdown' | 'overstock' | 'missed_check' | 'damaged';

export interface BatchItem {
  id: string;
  sku: string;
  barcode: string;
  nameZh: string;
  nameEn: string;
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
  confidence: 'high' | 'medium' | 'low';
  reasonZh: string;
  reasonEn: string;
}

export interface WasteRecord {
  id: string;
  dateIso: string;
  sku: string;
  nameZh: string;
  nameEn: string;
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
  nameZh: string;
  nameEn: string;
  category: Category;
  unitsSaved: number;
  discountPct: number;
  salvagedRm: number;
}

export interface TopWastedSkuSummary {
  sku: string;
  nameZh: string;
  nameEn: string;
  brand: string;
  category: Category;
  totalUnitsWasted: number;
  totalCostLossRm: number;
  totalRetailLossRm: number;
  primaryReason: WasteReason;
  recommendedOrderDeltaPct: number;
  suggestionZh: string;
  suggestionEn: string;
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

export interface ActivityEvent {
  id: string;
  timestampIso: string;
  type: 'markdown' | 'audit' | 'waste' | 'sold_out' | 'restock';
  summaryZh: string;
  summaryEn: string;
  amountRm?: number;
}
