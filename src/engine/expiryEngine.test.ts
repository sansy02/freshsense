import { describe, expect, it } from 'vitest';
import {
  analyzeTopWastedSkus,
  buildWasteReportCsv,
  computeMarkdownRecommendation,
  getUrgencyLevel,
  roundMyr,
  simulateMarkdown,
  summarizeCategories,
} from './expiryEngine';
import type { BatchItem, WasteRecord } from '../types/inventory';

const NOW = new Date('2026-12-22T09:00:00+08:00').getTime();

function makeItem(overrides: Partial<BatchItem> = {}): BatchItem {
  return {
    id: 'b-test',
    sku: 'MY-MILK-01',
    barcode: '9556123001018',
    nameZh: 'Farm Fresh 纯鲜奶 1L',
    nameEn: 'Farm Fresh Pure Fresh Milk 1L',
    brand: 'Farm Fresh',
    category: 'milk',
    zone: 'chiller_a1',
    shelfCode: 'A1-01',
    batchCode: 'FF-2612A',
    unitSpec: '1L',
    quantity: 14,
    unitCost: 5.8,
    originalPrice: 7.9,
    dailyVelocity: 6,
    expiryIso: new Date(NOW + 18 * 3_600_000).toISOString(),
    activeDiscountPct: 0,
    auditedToday: false,
    status: 'active',
    ...overrides,
  };
}

describe('expiryEngine', () => {
  it('applies Malaysian 5-sen retail rounding cleanly', () => {
    expect(roundMyr(4.74)).toBe(4.75);
    expect(roundMyr(4.72)).toBe(4.7);
    expect(roundMyr(7.9 * 0.65)).toBe(5.15);
    expect(roundMyr(0)).toBe(0);
  });

  it('classifies urgency levels accurately by remaining hours', () => {
    expect(getUrgencyLevel(-2)).toBe('expired');
    expect(getUrgencyLevel(0)).toBe('expired');
    expect(getUrgencyLevel(12)).toBe('critical');
    expect(getUrgencyLevel(24)).toBe('critical');
    expect(getUrgencyLevel(48)).toBe('warning');
    expect(getUrgencyLevel(120)).toBe('watch');
    expect(getUrgencyLevel(240)).toBe('fresh');
  });

  it('recommends a meaningful markdown for critical overstocked milk', () => {
    const item = makeItem({
      quantity: 16,
      dailyVelocity: 6,
      expiryIso: new Date(NOW + 18 * 3_600_000).toISOString(),
    });
    const rec = computeMarkdownRecommendation(item, 'balanced', NOW);
    expect(rec.urgency).toBe('critical');
    expect(rec.needsMarkdown).toBe(true);
    expect(rec.recommendedDiscountPct).toBeGreaterThanOrEqual(25);
    expect(rec.recommendedSoldUnits).toBeGreaterThan(rec.baselineSoldUnits);
    expect(rec.avoidedWasteCostRm).toBeGreaterThan(0);
  });

  it('never recommends markdown on already expired batches', () => {
    const expired = makeItem({
      expiryIso: new Date(NOW - 5 * 3_600_000).toISOString(),
    });
    const rec = computeMarkdownRecommendation(expired, 'zero_waste', NOW);
    expect(rec.urgency).toBe('expired');
    expect(rec.needsMarkdown).toBe(false);
    expect(rec.recommendedDiscountPct).toBe(0);
    expect(rec.riskScore).toBe(100);
  });

  it('does not recommend unnecessary discounts for fresh fast-moving items', () => {
    const fresh = makeItem({
      quantity: 8,
      dailyVelocity: 10,
      expiryIso: new Date(NOW + 10 * 24 * 3_600_000).toISOString(),
    });
    const rec = computeMarkdownRecommendation(fresh, 'balanced', NOW);
    expect(rec.urgency).toBe('fresh');
    expect(rec.needsMarkdown).toBe(false);
    expect(rec.recommendedDiscountPct).toBe(0);
  });

  it('scales discount aggressiveness across conservative vs zero_waste policies', () => {
    const item = makeItem({
      category: 'bread',
      quantity: 18,
      dailyVelocity: 7,
      originalPrice: 4.5,
      unitCost: 3.1,
      expiryIso: new Date(NOW + 20 * 3_600_000).toISOString(),
    });
    const conservative = computeMarkdownRecommendation(item, 'conservative', NOW);
    const zeroWaste = computeMarkdownRecommendation(item, 'zero_waste', NOW);
    expect(zeroWaste.recommendedDiscountPct).toBeGreaterThanOrEqual(
      conservative.recommendedDiscountPct,
    );
  });

  it('simulates monotonic sell-through increase as discount rises', () => {
    const item = makeItem({ quantity: 20, dailyVelocity: 5 });
    const s0 = simulateMarkdown(item, 0, NOW);
    const s30 = simulateMarkdown(item, 30, NOW);
    const s50 = simulateMarkdown(item, 50, NOW);
    expect(s30.projectedSoldUnits).toBeGreaterThanOrEqual(s0.projectedSoldUnits);
    expect(s50.projectedSoldUnits).toBeGreaterThanOrEqual(s30.projectedSoldUnits);
  });

  it('ranks top wasted SKUs by cost loss and generates CSV output', () => {
    const records: WasteRecord[] = [
      {
        id: 'w1',
        dateIso: '2026-12-20',
        sku: 'MY-BRD-01',
        nameZh: 'Gardenia 原味白面包',
        nameEn: 'Gardenia Original Classic',
        brand: 'Gardenia',
        category: 'bread',
        unitsWasted: 10,
        costLossRm: 25,
        retailLossRm: 36,
        reason: 'overstock',
      },
      {
        id: 'w2',
        dateIso: '2026-12-21',
        sku: 'MY-MLK-01',
        nameZh: 'Farm Fresh 纯鲜奶 1L',
        nameEn: 'Farm Fresh Pure Milk 1L',
        brand: 'Farm Fresh',
        category: 'milk',
        unitsWasted: 6,
        costLossRm: 34.8,
        retailLossRm: 47.4,
        reason: 'late_markdown',
      },
    ];
    const ranked = analyzeTopWastedSkus(records);
    expect(ranked[0].sku).toBe('MY-MLK-01');
    expect(ranked[1].sku).toBe('MY-BRD-01');

    const csv = buildWasteReportCsv(records, ranked);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('MY-MLK-01');
    expect(csv).toContain('Gardenia');
  });

  it('summarizes category risk accurately', () => {
    const item1 = makeItem({ id: 'b1', category: 'milk', quantity: 10 });
    const item2 = makeItem({
      id: 'b2',
      category: 'packaged',
      quantity: 20,
      expiryIso: new Date(NOW + 20 * 24 * 3_600_000).toISOString(),
    });
    const recMap = new Map([
      [item1.id, computeMarkdownRecommendation(item1, 'balanced', NOW)],
      [item2.id, computeMarkdownRecommendation(item2, 'balanced', NOW)],
    ]);
    const summary = summarizeCategories([item1, item2], recMap);
    const milkSummary = summary.find((s) => s.category === 'milk')!;
    const pkgSummary = summary.find((s) => s.category === 'packaged')!;
    expect(milkSummary.criticalCount).toBe(1);
    expect(milkSummary.atRiskUnits).toBe(10);
    expect(pkgSummary.freshCount).toBe(1);
    expect(pkgSummary.atRiskUnits).toBe(0);
  });
});
