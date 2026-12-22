import { lazy, Suspense, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { Toaster } from 'sonner';
import { AddStockDialog, LogWasteDialog, PrintTagsDialog } from './components/ActionDialogs';
import { BatchDetailSheet } from './components/BatchDetailSheet';
import { InventoryLedgerView } from './components/InventoryLedgerView';
import { TodayQueueView } from './components/TodayQueueView';
import { Button } from './components/ui/primitives';
import { useFreshSenseStore } from './store/useFreshSenseStore';
import type { ActiveTab, BatchItem } from './types/inventory';

const WasteAnalyticsView = lazy(() =>
  import('./components/WasteAnalyticsView').then((m) => ({ default: m.WasteAnalyticsView })),
);

export function App() {
  const store = useFreshSenseStore();
  const { state, kpis } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [wasteDialogBatch, setWasteDialogBatch] = useState<BatchItem | null>(null);
  const [printDialogBatches, setPrintDialogBatches] = useState<BatchItem[] | null>(null);
  const [showAddStock, setShowAddStock] = useState(false);

  const selectedBatch = selectedBatchId
    ? store.activeBatches.find((b) => b.id === selectedBatchId) ?? null
    : null;
  const selectedRec = selectedBatch
    ? store.recommendationsById.get(selectedBatch.id) ?? null
    : null;

  const urgentBadge = kpis.expiredCount + kpis.pendingMarkdownCount;

  const tabs: Array<{ id: ActiveTab; label: string; count?: number }> = [
    { id: 'today', label: 'Today', count: urgentBadge > 0 ? urgentBadge : undefined },
    { id: 'inventory', label: 'Inventory' },
    { id: 'waste', label: 'Waste Report' },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      {/* Minimal Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-950 text-[11px] font-bold text-white">
              F
            </span>
            <span className="text-sm font-semibold tracking-tight text-zinc-950">FreshSense</span>
            <span className="hidden text-xs text-zinc-300 sm:inline">/</span>
            <span className="hidden text-xs text-zinc-500 sm:inline">Klang Valley Mini-Mart</span>
          </div>

          {/* Primary 3-Tab Navigation (Desktop) */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="rounded-full bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Reset demo data"
              title="Reset demo data"
              onClick={store.resetDemoData}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
            <Button variant="primary" onClick={() => setShowAddStock(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add Stock</span>
            </Button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <nav
          className="flex items-center gap-1 border-t border-zinc-100 px-4 py-1.5 md:hidden"
          aria-label="Mobile navigation"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-zinc-200 text-zinc-800'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Focused Main Container */}
      <main className="mx-auto max-w-[1120px] px-4 py-6 sm:px-6">
        {activeTab === 'today' && (
          <TodayQueueView
            actionQueueBatches={store.actionQueueBatches}
            pendingMarkdownBatches={store.pendingMarkdownBatches}
            discountedBatches={store.discountedBatches}
            recommendationsById={store.recommendationsById}
            policy={state.policy}
            kpis={kpis}
            onChangePolicy={store.setPolicy}
            onApplyMarkdown={store.applyMarkdown}
            onApplyAll={store.applyAllRecommended}
            onMarkAudited={store.markAudited}
            onMarkSoldOut={store.markSoldOut}
            onSelectBatch={(b) => setSelectedBatchId(b.id)}
            onOpenWasteDialog={setWasteDialogBatch}
            onOpenPrintDialog={setPrintDialogBatches}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryLedgerView
            sortedActiveBatches={store.sortedActiveBatches}
            recommendationsById={store.recommendationsById}
            onUpdateStock={store.updateBatchStock}
            onSelectBatch={(b) => setSelectedBatchId(b.id)}
            onMarkAudited={store.markAudited}
            onMarkSoldOut={store.markSoldOut}
            onOpenWasteDialog={setWasteDialogBatch}
            onOpenPrintDialog={setPrintDialogBatches}
          />
        )}

        {activeTab === 'waste' && (
          <Suspense
            fallback={
              <div className="rounded-lg border border-zinc-200 bg-white p-12 text-center text-xs text-zinc-400">
                Loading waste report...
              </div>
            }
          >
            <WasteAnalyticsView
              wasteHistory={state.wasteHistory}
              dailyTrend14d={store.dailyTrend14d}
              topWastedSkus={store.topWastedSkus}
              kpis={kpis}
            />
          </Suspense>
        )}
      </main>

      {/* Slide-Over Detail Sheet */}
      <BatchDetailSheet
        batch={selectedBatch}
        rec={selectedRec}
        onClose={() => setSelectedBatchId(null)}
        onApplyMarkdown={store.applyMarkdown}
        onUpdateStock={store.updateBatchStock}
        onMarkAudited={store.markAudited}
        onMarkSoldOut={store.markSoldOut}
        onOpenWasteDialog={setWasteDialogBatch}
        onOpenPrintDialog={setPrintDialogBatches}
      />

      {/* Focused Dialogs */}
      <LogWasteDialog
        batch={wasteDialogBatch}
        onClose={() => setWasteDialogBatch(null)}
        onConfirm={store.logWaste}
      />

      <AddStockDialog
        open={showAddStock}
        onClose={() => setShowAddStock(false)}
        onAdd={store.addBatch}
      />

      <PrintTagsDialog
        batches={printDialogBatches}
        onClose={() => setPrintDialogBatches(null)}
      />

      <Toaster position="bottom-right" toastOptions={{ className: 'text-xs' }} />
    </div>
  );
}

export default App;
