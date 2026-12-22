import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { createMalaysiaSeedData } from '../data/malaysiaSeedData';
import {
  analyzeTopWastedSkus,
  computeMarkdownRecommendation,
  formatRm,
  getUrgencyPriority,
  roundMyr,
  summarizeCategories,
} from '../engine/expiryEngine';
import type {
  BatchItem,
  Category,
  MarkdownPolicy,
  MarkdownRecommendation,
  SalvageRecord,
  StoreZone,
  WasteReason,
  WasteRecord,
} from '../types/inventory';

const STORAGE_KEY = 'freshsense_en_store_v2';

interface PersistedState {
  batches: BatchItem[];
  wasteHistory: WasteRecord[];
  salvageHistory: SalvageRecord[];
  policy: MarkdownPolicy;
  savedAtMs: number;
}

export interface NewBatchInput {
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
}

export interface DailyTrendPoint {
  dateIso: string;
  label: string;
  wasteCostRm: number;
  salvagedRm: number;
}

function todayDateIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const ageMs = Date.now() - (parsed.savedAtMs ?? 0);
      if (
        Array.isArray(parsed.batches) &&
        parsed.batches.length > 0 &&
        typeof parsed.batches[0]?.name === 'string' &&
        Array.isArray(parsed.wasteHistory) &&
        Array.isArray(parsed.salvageHistory) &&
        ageMs < 7 * 86_400_000
      ) {
        return {
          batches: parsed.batches,
          wasteHistory: parsed.wasteHistory,
          salvageHistory: parsed.salvageHistory,
          policy: parsed.policy ?? 'balanced',
          savedAtMs: parsed.savedAtMs ?? Date.now(),
        };
      }
    }
  } catch {
    // Ignore corrupted storage
  }

  const seed = createMalaysiaSeedData();
  return {
    ...seed,
    policy: 'balanced',
    savedAtMs: Date.now(),
  };
}

export function useFreshSenseStore() {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, savedAtMs: Date.now() }));
    } catch {
      // Private browsing / quota
    }
  }, [state]);

  const nowMs = Date.now();

  const activeBatches = useMemo(
    () => state.batches.filter((b) => b.status === 'active' && b.quantity > 0),
    [state.batches],
  );

  const recommendationsById = useMemo(() => {
    const map = new Map<string, MarkdownRecommendation>();
    for (const batch of activeBatches) {
      map.set(batch.id, computeMarkdownRecommendation(batch, state.policy, nowMs));
    }
    return map;
  }, [activeBatches, state.policy, nowMs]);

  const sortedActiveBatches = useMemo(() => {
    return [...activeBatches].sort((a, b) => {
      const ra = recommendationsById.get(a.id);
      const rb = recommendationsById.get(b.id);
      const pa = ra ? getUrgencyPriority(ra.urgency) : 9;
      const pb = rb ? getUrgencyPriority(rb.urgency) : 9;
      if (pa !== pb) return pa - pb;
      return (ra?.hoursRemaining ?? 9999) - (rb?.hoursRemaining ?? 9999);
    });
  }, [activeBatches, recommendationsById]);

  const actionQueueBatches = useMemo(() => {
    return sortedActiveBatches.filter((batch) => {
      const rec = recommendationsById.get(batch.id);
      if (!rec) return false;
      return rec.urgency !== 'fresh' || batch.activeDiscountPct > 0;
    });
  }, [sortedActiveBatches, recommendationsById]);

  const pendingMarkdownBatches = useMemo(() => {
    return sortedActiveBatches.filter((batch) => {
      const rec = recommendationsById.get(batch.id);
      if (!rec || !rec.needsMarkdown) return false;
      return batch.activeDiscountPct < rec.recommendedDiscountPct;
    });
  }, [sortedActiveBatches, recommendationsById]);

  const discountedBatches = useMemo(
    () => sortedActiveBatches.filter((b) => b.activeDiscountPct > 0),
    [sortedActiveBatches],
  );

  const categorySummaries = useMemo(
    () => summarizeCategories(activeBatches, recommendationsById),
    [activeBatches, recommendationsById],
  );

  const topWastedSkus = useMemo(
    () => analyzeTopWastedSkus(state.wasteHistory),
    [state.wasteHistory],
  );

  const dailyTrend14d = useMemo<DailyTrendPoint[]>(() => {
    const wasteByDate = new Map<string, number>();
    const salvageByDate = new Map<string, number>();

    for (const w of state.wasteHistory) {
      wasteByDate.set(w.dateIso, (wasteByDate.get(w.dateIso) ?? 0) + w.costLossRm);
    }
    for (const s of state.salvageHistory) {
      salvageByDate.set(s.dateIso, (salvageByDate.get(s.dateIso) ?? 0) + s.salvagedRm);
    }

    const points: DailyTrendPoint[] = [];
    for (let offset = 13; offset >= 0; offset -= 1) {
      const d = new Date(nowMs - offset * 86_400_000);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateIso = `${y}-${m}-${day}`;
      const label = d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });
      points.push({
        dateIso,
        label,
        wasteCostRm: Number((wasteByDate.get(dateIso) ?? 0).toFixed(2)),
        salvagedRm: Number((salvageByDate.get(dateIso) ?? 0).toFixed(2)),
      });
    }
    return points;
  }, [state.wasteHistory, state.salvageHistory, nowMs]);

  const kpis = useMemo(() => {
    let atRiskValueRm = 0;
    let atRiskBatches = 0;
    let expiredCount = 0;
    let criticalCount = 0;
    let warningCount = 0;
    let priorityAuditTotal = 0;
    let priorityAuditDone = 0;

    for (const batch of activeBatches) {
      const rec = recommendationsById.get(batch.id);
      if (!rec) continue;
      if (rec.urgency === 'expired') expiredCount += 1;
      if (rec.urgency === 'critical') criticalCount += 1;
      if (rec.urgency === 'warning') warningCount += 1;

      if (rec.urgency === 'expired' || rec.urgency === 'critical' || rec.urgency === 'warning') {
        atRiskBatches += 1;
        atRiskValueRm += batch.quantity * batch.originalPrice;
        priorityAuditTotal += 1;
        if (batch.auditedToday) priorityAuditDone += 1;
      } else if (rec.urgency === 'watch') {
        priorityAuditTotal += 1;
        if (batch.auditedToday) priorityAuditDone += 1;
      }
    }

    const pendingPotentialSalvageRm = pendingMarkdownBatches.reduce((sum, b) => {
      const rec = recommendationsById.get(b.id);
      return sum + (rec?.avoidedWasteCostRm ?? 0);
    }, 0);

    const totalWasteCostRm = state.wasteHistory.reduce((s, r) => s + r.costLossRm, 0);
    const totalWasteUnits = state.wasteHistory.reduce((s, r) => s + r.unitsWasted, 0);
    const totalSalvagedRm = state.salvageHistory.reduce((s, r) => s + r.salvagedRm, 0);
    const totalSalvagedUnits = state.salvageHistory.reduce((s, r) => s + r.unitsSaved, 0);
    const recoveryRatePct =
      totalSalvagedRm + totalWasteCostRm > 0
        ? Math.round((totalSalvagedRm / (totalSalvagedRm + totalWasteCostRm)) * 100)
        : 0;

    return {
      atRiskValueRm: Number(atRiskValueRm.toFixed(2)),
      atRiskBatches,
      expiredCount,
      criticalCount,
      warningCount,
      pendingMarkdownCount: pendingMarkdownBatches.length,
      pendingPotentialSalvageRm: Number(pendingPotentialSalvageRm.toFixed(2)),
      priorityAuditTotal,
      priorityAuditDone,
      totalWasteCostRm: Number(totalWasteCostRm.toFixed(2)),
      totalWasteUnits,
      totalSalvagedRm: Number(totalSalvagedRm.toFixed(2)),
      totalSalvagedUnits,
      recoveryRatePct,
    };
  }, [activeBatches, recommendationsById, pendingMarkdownBatches, state.wasteHistory, state.salvageHistory]);

  const applyMarkdown = useCallback(
    (batchId: string, discountPct: number) => {
      const clamped = Math.max(0, Math.min(70, Math.round(discountPct)));
      const target = state.batches.find((b) => b.id === batchId);
      if (!target) return;
      const newPrice =
        clamped === 0
          ? target.originalPrice
          : roundMyr(target.originalPrice * (1 - clamped / 100));
      const nowIso = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === batchId
            ? {
                ...b,
                activeDiscountPct: clamped,
                discountAppliedAt: clamped > 0 ? nowIso : undefined,
                auditedToday: true,
                lastAuditedAt: nowIso,
              }
            : b,
        ),
      }));

      if (clamped > 0) {
        toast.success(`Discount applied: -${clamped}% (${formatRm(newPrice)})`, {
          description: `${target.name} · Shelf ${target.shelfCode}`,
        });
      } else {
        toast('Restored original price', { description: target.name });
      }
    },
    [state.batches],
  );

  const applyAllRecommended = useCallback(() => {
    if (pendingMarkdownBatches.length === 0) return;
    const count = pendingMarkdownBatches.length;
    const updates = new Map<string, number>();
    let totalAvoided = 0;

    for (const batch of pendingMarkdownBatches) {
      const rec = recommendationsById.get(batch.id);
      if (rec && rec.recommendedDiscountPct > 0) {
        updates.set(batch.id, rec.recommendedDiscountPct);
        totalAvoided += rec.avoidedWasteCostRm;
      }
    }

    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => {
        const nextDisc = updates.get(b.id);
        if (!nextDisc) return b;
        return {
          ...b,
          activeDiscountPct: nextDisc,
          discountAppliedAt: nowIso,
          auditedToday: true,
          lastAuditedAt: nowIso,
        };
      }),
    }));

    toast.success(`Applied ${count} markdowns`, {
      description: `Estimated ${formatRm(totalAvoided)} in waste cost avoided.`,
    });
  }, [pendingMarkdownBatches, recommendationsById]);

  const markAudited = useCallback(
    (batchId: string) => {
      const target = state.batches.find((b) => b.id === batchId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === batchId ? { ...b, auditedToday: true, lastAuditedAt: nowIso } : b,
        ),
      }));
      toast.success('Marked checked', { description: `${target.name} (${target.shelfCode})` });
    },
    [state.batches],
  );

  const markSoldOut = useCallback(
    (batchId: string) => {
      const target = state.batches.find((b) => b.id === batchId);
      if (!target || target.quantity <= 0) return;

      const nowIso = new Date().toISOString();
      const unitPrice =
        target.activeDiscountPct > 0
          ? roundMyr(target.originalPrice * (1 - target.activeDiscountPct / 100))
          : target.originalPrice;
      const saleValue = Number((target.quantity * unitPrice).toFixed(2));

      const salvageEntry: SalvageRecord | null =
        target.activeDiscountPct > 0
          ? {
              id: `sal-${Date.now()}`,
              dateIso: todayDateIso(),
              sku: target.sku,
              name: target.name,
              category: target.category,
              unitsSaved: target.quantity,
              discountPct: target.activeDiscountPct,
              salvagedRm: saleValue,
            }
          : null;

      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === batchId
            ? { ...b, quantity: 0, status: 'sold_out', auditedToday: true, lastAuditedAt: nowIso }
            : b,
        ),
        salvageHistory: salvageEntry ? [salvageEntry, ...prev.salvageHistory] : prev.salvageHistory,
      }));

      toast.success(
        target.activeDiscountPct > 0
          ? `Cleared — ${formatRm(saleValue)} recovered`
          : 'Marked sold out',
        { description: target.name },
      );
    },
    [state.batches],
  );

  const logWaste = useCallback(
    (batchId: string, unitsToDiscard: number, reason: WasteReason) => {
      const target = state.batches.find((b) => b.id === batchId);
      if (!target || target.quantity <= 0) return;

      const nowIso = new Date().toISOString();
      const actualDiscard = Math.max(1, Math.min(target.quantity, Math.round(unitsToDiscard)));
      const remaining = target.quantity - actualDiscard;
      const costLoss = Number((actualDiscard * target.unitCost).toFixed(2));
      const retailLoss = Number((actualDiscard * target.originalPrice).toFixed(2));

      const wasteEntry: WasteRecord = {
        id: `w-${Date.now()}`,
        dateIso: todayDateIso(),
        sku: target.sku,
        name: target.name,
        brand: target.brand,
        category: target.category,
        unitsWasted: actualDiscard,
        costLossRm: costLoss,
        retailLossRm: retailLoss,
        reason,
      };

      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === batchId
            ? {
                ...b,
                quantity: remaining,
                status: remaining === 0 ? 'wasted' : 'active',
                auditedToday: true,
                lastAuditedAt: nowIso,
              }
            : b,
        ),
        wasteHistory: [wasteEntry, ...prev.wasteHistory],
      }));

      toast.warning(`Logged ${actualDiscard} wasted (${formatRm(costLoss)} cost)`, {
        description: `${target.name} added to Waste Report.`,
      });
    },
    [state.batches],
  );

  const updateBatchStock = useCallback((batchId: string, nextQty: number) => {
    const safeQty = Math.max(0, Math.round(nextQty));
    setState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) =>
        b.id === batchId
          ? {
              ...b,
              quantity: safeQty,
              status: safeQty === 0 ? 'sold_out' : 'active',
              auditedToday: true,
              lastAuditedAt: new Date().toISOString(),
            }
          : b,
      ),
    }));
  }, []);

  const addBatch = useCallback((input: NewBatchInput) => {
    const nowIso = new Date().toISOString();
    const created: BatchItem = {
      ...input,
      id: `batch-${Date.now()}`,
      activeDiscountPct: 0,
      auditedToday: true,
      lastAuditedAt: nowIso,
      status: 'active',
    };
    setState((prev) => ({
      ...prev,
      batches: [created, ...prev.batches],
    }));
    toast.success('Batch added to inventory', {
      description: `${input.quantity}x ${input.name} · Shelf ${input.shelfCode}`,
    });
  }, []);

  const setPolicy = useCallback((policy: MarkdownPolicy) => {
    setState((prev) => ({ ...prev, policy }));
    toast('Pricing rule updated', {
      description: 'Suggested discounts recalculated across active batches.',
    });
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createMalaysiaSeedData();
    setState({
      ...fresh,
      policy: 'balanced',
      savedAtMs: Date.now(),
    });
    toast('Demo data reset');
  }, []);

  return {
    state,
    activeBatches,
    sortedActiveBatches,
    actionQueueBatches,
    recommendationsById,
    pendingMarkdownBatches,
    discountedBatches,
    categorySummaries,
    topWastedSkus,
    dailyTrend14d,
    kpis,
    applyMarkdown,
    applyAllRecommended,
    markAudited,
    markSoldOut,
    logWaste,
    updateBatchStock,
    addBatch,
    setPolicy,
    resetDemoData,
  };
}
