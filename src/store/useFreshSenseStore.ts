import { useCallback, useEffect, useMemo, useState } from 'react';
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
  ActivityEvent,
  BatchItem,
  Category,
  Language,
  MarkdownPolicy,
  MarkdownRecommendation,
  SalvageRecord,
  StoreZone,
  WasteReason,
  WasteRecord,
} from '../types/inventory';

const STORAGE_KEY = 'freshsense_my_store_v1';

interface PersistedState {
  batches: BatchItem[];
  wasteHistory: WasteRecord[];
  salvageHistory: SalvageRecord[];
  activities: ActivityEvent[];
  policy: MarkdownPolicy;
  lang: Language;
  savedAtMs: number;
}

export interface NewBatchInput {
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
      // Refresh demo seed automatically if saved state is older than 7 days so demo never goes stale
      const ageMs = Date.now() - (parsed.savedAtMs ?? 0);
      if (
        Array.isArray(parsed.batches) &&
        parsed.batches.length > 0 &&
        Array.isArray(parsed.wasteHistory) &&
        Array.isArray(parsed.salvageHistory) &&
        ageMs < 7 * 86_400_000
      ) {
        return {
          batches: parsed.batches,
          wasteHistory: parsed.wasteHistory,
          salvageHistory: parsed.salvageHistory,
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          policy: parsed.policy ?? 'balanced',
          lang: parsed.lang ?? 'zh',
          savedAtMs: parsed.savedAtMs ?? Date.now(),
        };
      }
    }
  } catch {
    // Ignore malformed localStorage and fall back to fresh seed
  }

  const seed = createMalaysiaSeedData();
  return {
    ...seed,
    policy: 'balanced',
    lang: 'zh',
    savedAtMs: Date.now(),
  };
}

export function useFreshSenseStore() {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [toast, setToast] = useState<{ id: number; message: string; tone: 'success' | 'info' | 'warn' } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, savedAtMs: Date.now() }));
    } catch {
      // Quota exceeded or private mode — operate cleanly in memory
    }
  }, [state]);

  const showToast = useCallback((message: string, tone: 'success' | 'info' | 'warn' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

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

  // 14-day daily trend combining waste cost loss vs markdown salvage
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
      points.push({
        dateIso,
        label: `${m}/${day}`,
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

    // Staff time saved: checking only priority queue vs full store (~42 mins manual vs ~1.2 min per priority batch)
    const estimatedManualMins = 45;
    const smartAuditMins = Math.max(4, Math.round(priorityAuditTotal * 0.7));
    const savedMinutesPerShift = Math.max(15, estimatedManualMins - smartAuditMins);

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
      savedMinutesPerShift,
      totalWasteCostRm: Number(totalWasteCostRm.toFixed(2)),
      totalWasteUnits,
      totalSalvagedRm: Number(totalSalvagedRm.toFixed(2)),
      totalSalvagedUnits,
      recoveryRatePct,
    };
  }, [activeBatches, recommendationsById, pendingMarkdownBatches, state.wasteHistory, state.salvageHistory]);

  // === MUTATIONS ===

  const applyMarkdown = useCallback(
    (batchId: string, discountPct: number) => {
      const clamped = Math.max(0, Math.min(70, Math.round(discountPct)));
      setState((prev) => {
        const target = prev.batches.find((b) => b.id === batchId);
        if (!target) return prev;
        const newPrice = clamped === 0 ? target.originalPrice : roundMyr(target.originalPrice * (1 - clamped / 100));
        const nowIso = new Date().toISOString();
        const event: ActivityEvent = {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestampIso: nowIso,
          type: 'markdown',
          summaryZh:
            clamped > 0
              ? `对 ${target.nameZh} (${target.batchCode}) 应用 -${clamped}% 降价 → ${formatRm(newPrice)}`
              : `已恢复 ${target.nameZh} (${target.batchCode}) 原价 ${formatRm(target.originalPrice)}`,
          summaryEn:
            clamped > 0
              ? `Applied -${clamped}% to ${target.nameEn} (${target.batchCode}) → ${formatRm(newPrice)}`
              : `Restored ${target.nameEn} (${target.batchCode}) to ${formatRm(target.originalPrice)}`,
          amountRm: Number((target.quantity * newPrice).toFixed(2)),
        };

        return {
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
          activities: [event, ...prev.activities].slice(0, 25),
        };
      });

      showToast(
        state.lang === 'zh'
          ? clamped > 0
            ? `已启用 -${clamped}% 临期特价并更新货架标签`
            : '已恢复原价'
          : clamped > 0
            ? `Applied -${clamped}% markdown & updated shelf tag`
            : 'Restored original price',
        'success',
      );
    },
    [showToast, state.lang],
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
    const batchEvent: ActivityEvent = {
      id: `act-${Date.now()}`,
      timestampIso: nowIso,
      type: 'markdown',
      summaryZh: `批量采纳 ${count} 个 AI 降价建议，预计挽回成本损耗 ${formatRm(totalAvoided)}`,
      summaryEn: `Batch applied ${count} AI markdowns — est. ${formatRm(totalAvoided)} waste cost avoided`,
      amountRm: Number(totalAvoided.toFixed(2)),
    };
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
      activities: [batchEvent, ...prev.activities].slice(0, 25),
    }));

    showToast(
      state.lang === 'zh'
        ? `已一键应用 ${count} 项 AI 降价建议，预计挽回 ${formatRm(totalAvoided)}`
        : `Applied ${count} AI markdowns — est. ${formatRm(totalAvoided)} saved`,
      'success',
    );
  }, [pendingMarkdownBatches, recommendationsById, showToast, state.lang]);

  const markAudited = useCallback(
    (batchId: string) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const target = prev.batches.find((b) => b.id === batchId);
        if (!target) return prev;
        const auditEvent: ActivityEvent = {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestampIso: nowIso,
          type: 'audit',
          summaryZh: `完成巡检：${target.nameZh} (${target.shelfCode} · 余 ${target.quantity} 件)`,
          summaryEn: `Verified shelf ${target.shelfCode}: ${target.nameEn} (${target.quantity} left)`,
        };
        return {
          ...prev,
          batches: prev.batches.map((b) =>
            b.id === batchId ? { ...b, auditedToday: true, lastAuditedAt: nowIso } : b,
          ),
          activities: [auditEvent, ...prev.activities].slice(0, 25),
        };
      });
      showToast(state.lang === 'zh' ? '已标记今日巡检完成' : 'Marked verified for today', 'info');
    },
    [showToast, state.lang],
  );

  const markSoldOut = useCallback(
    (batchId: string) => {
      const targetSnapshot = state.batches.find((b) => b.id === batchId);
      if (!targetSnapshot || targetSnapshot.quantity <= 0) return;

      const nowIso = new Date().toISOString();
      const unitPrice =
        targetSnapshot.activeDiscountPct > 0
          ? roundMyr(targetSnapshot.originalPrice * (1 - targetSnapshot.activeDiscountPct / 100))
          : targetSnapshot.originalPrice;
      const saleValue = Number((targetSnapshot.quantity * unitPrice).toFixed(2));
      const recoveredAmt = targetSnapshot.activeDiscountPct > 0 ? saleValue : 0;

      const soldEvent: ActivityEvent = {
        id: `act-${Date.now()}`,
        timestampIso: nowIso,
        type: 'sold_out',
        summaryZh:
          targetSnapshot.activeDiscountPct > 0
            ? `${targetSnapshot.nameZh} 临期清货售罄 (${targetSnapshot.quantity} 件)，挽回 ${formatRm(saleValue)}`
            : `${targetSnapshot.nameZh} (${targetSnapshot.batchCode}) 已确认售罄`,
        summaryEn:
          targetSnapshot.activeDiscountPct > 0
            ? `${targetSnapshot.nameEn} cleared (${targetSnapshot.quantity} pcs) — recovered ${formatRm(saleValue)}`
            : `${targetSnapshot.nameEn} (${targetSnapshot.batchCode}) marked sold out`,
        amountRm: saleValue,
      };

      const salvageEntry: SalvageRecord | null =
        targetSnapshot.activeDiscountPct > 0
          ? {
              id: `sal-${Date.now()}`,
              dateIso: todayDateIso(),
              sku: targetSnapshot.sku,
              nameZh: targetSnapshot.nameZh,
              nameEn: targetSnapshot.nameEn,
              category: targetSnapshot.category,
              unitsSaved: targetSnapshot.quantity,
              discountPct: targetSnapshot.activeDiscountPct,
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
        activities: [soldEvent, ...prev.activities].slice(0, 25),
      }));

      showToast(
        state.lang === 'zh'
          ? recoveredAmt > 0
            ? `已售罄！成功挽回营收 ${formatRm(recoveredAmt)} 并计入看板`
            : '已标记为售罄并移出活跃库存'
          : recoveredAmt > 0
            ? `Cleared! ${formatRm(recoveredAmt)} logged to salvage analytics`
            : 'Marked sold out',
        'success',
      );
    },
    [showToast, state.batches, state.lang],
  );

  const logWaste = useCallback(
    (batchId: string, unitsToDiscard: number, reason: WasteReason) => {
      const targetSnapshot = state.batches.find((b) => b.id === batchId);
      if (!targetSnapshot || targetSnapshot.quantity <= 0) return;

      const nowIso = new Date().toISOString();
      const actualDiscard = Math.max(1, Math.min(targetSnapshot.quantity, Math.round(unitsToDiscard)));
      const remaining = targetSnapshot.quantity - actualDiscard;
      const costLoss = Number((actualDiscard * targetSnapshot.unitCost).toFixed(2));
      const retailLoss = Number((actualDiscard * targetSnapshot.originalPrice).toFixed(2));

      const wasteEntry: WasteRecord = {
        id: `w-${Date.now()}`,
        dateIso: todayDateIso(),
        sku: targetSnapshot.sku,
        nameZh: targetSnapshot.nameZh,
        nameEn: targetSnapshot.nameEn,
        brand: targetSnapshot.brand,
        category: targetSnapshot.category,
        unitsWasted: actualDiscard,
        costLossRm: costLoss,
        retailLossRm: retailLoss,
        reason,
      };

      const wasteEvent: ActivityEvent = {
        id: `act-${Date.now()}`,
        timestampIso: nowIso,
        type: 'waste',
        summaryZh: `下架报损：${targetSnapshot.nameZh} ${actualDiscard} 件（成本损耗 ${formatRm(costLoss)}）`,
        summaryEn: `Logged waste: ${actualDiscard}x ${targetSnapshot.nameEn} (${formatRm(costLoss)} cost)`,
        amountRm: costLoss,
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
        activities: [wasteEvent, ...prev.activities].slice(0, 25),
      }));

      showToast(
        state.lang === 'zh'
          ? `已记录下架报损（成本 ${formatRm(costLoss)}），损耗看板已实时更新`
          : `Waste logged (${formatRm(costLoss)} cost) — analytics updated`,
        'warn',
      );
    },
    [showToast, state.batches, state.lang],
  );

  const updateBatchStock = useCallback(
    (batchId: string, nextQty: number) => {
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
    },
    [],
  );

  const addBatch = useCallback(
    (input: NewBatchInput) => {
      const nowIso = new Date().toISOString();
      const created: BatchItem = {
        ...input,
        id: `batch-${Date.now()}`,
        activeDiscountPct: 0,
        auditedToday: true,
        lastAuditedAt: nowIso,
        status: 'active',
      };
      const restockEvent: ActivityEvent = {
        id: `act-${Date.now()}`,
        timestampIso: nowIso,
        type: 'restock',
        summaryZh: `录入新批次：${input.nameZh} × ${input.quantity} 件 (${input.shelfCode})`,
        summaryEn: `Received new batch: ${input.quantity}x ${input.nameEn} (${input.shelfCode})`,
      };
      setState((prev) => ({
        ...prev,
        batches: [created, ...prev.batches],
        activities: [restockEvent, ...prev.activities].slice(0, 25),
      }));
      showToast(
        state.lang === 'zh'
          ? `新批次 ${input.nameZh} 已入库并纳入 AI 临期监控`
          : `Added ${input.nameEn} to live expiry monitoring`,
        'success',
      );
    },
    [showToast, state.lang],
  );

  const setPolicy = useCallback(
    (policy: MarkdownPolicy) => {
      setState((prev) => ({ ...prev, policy }));
      showToast(
        state.lang === 'zh'
          ? 'AI 降价策略已更新，所有建议已实时重算'
          : 'AI markdown policy updated — recommendations recalculated',
        'info',
      );
    },
    [showToast, state.lang],
  );

  const setLang = useCallback((lang: Language) => {
    setState((prev) => ({ ...prev, lang }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createMalaysiaSeedData();
    setState((prev) => ({
      ...fresh,
      policy: 'balanced',
      lang: prev.lang,
      savedAtMs: Date.now(),
    }));
    showToast(
      state.lang === 'zh' ? '已重置为最新演示门店库存数据' : 'Demo store data reset to fresh state',
      'info',
    );
  }, [showToast, state.lang]);

  return {
    state,
    activeBatches,
    sortedActiveBatches,
    recommendationsById,
    pendingMarkdownBatches,
    discountedBatches,
    categorySummaries,
    topWastedSkus,
    dailyTrend14d,
    kpis,
    toast,
    applyMarkdown,
    applyAllRecommended,
    markAudited,
    markSoldOut,
    logWaste,
    updateBatchStock,
    addBatch,
    setPolicy,
    setLang,
    resetDemoData,
  };
}
