import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Boxes,
  CheckCircle2,
  Globe,
  Info,
  LayoutDashboard,
  Leaf,
  Plus,
  RotateCcw,
  ScanBarcode,
  Search,
  Sparkles,
} from 'lucide-react';
import { FastAuditView } from './components/FastAuditView';
import { InventoryLedgerView } from './components/InventoryLedgerView';
import { MarkdownAdvisorView } from './components/MarkdownAdvisorView';
import {
  AddBatchModal,
  LogWasteModal,
  MarkdownSimulatorModal,
  PrintLabelsModal,
} from './components/Modals';
import { OverviewView } from './components/OverviewView';
import { WasteAnalyticsView } from './components/WasteAnalyticsView';
import { COPY } from './i18n/translations';
import { useFreshSenseStore } from './store/useFreshSenseStore';
import type { ActiveTab, BatchItem } from './types/inventory';

export function App() {
  const store = useFreshSenseStore();
  const { state, kpis, toast } = store;
  const lang = state.lang;
  const t = COPY[lang];

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Active modals
  const [simulatorBatchId, setSimulatorBatchId] = useState<string | null>(null);
  const [wasteModalBatch, setWasteModalBatch] = useState<BatchItem | null>(null);
  const [printBatches, setPrintBatches] = useState<BatchItem[] | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Ctrl+K shortcut focuses search & jumps to ledger
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveTab('inventory');
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeTone?: 'red' | 'emerald';
  }> = [
    { id: 'overview', label: t.navOverview, icon: LayoutDashboard },
    {
      id: 'markdown',
      label: t.navMarkdown,
      icon: Sparkles,
      badge: kpis.pendingMarkdownCount || undefined,
      badgeTone: 'emerald',
    },
    {
      id: 'audit',
      label: t.navAudit,
      icon: ScanBarcode,
      badge:
        kpis.priorityAuditTotal - kpis.priorityAuditDone > 0
          ? kpis.priorityAuditTotal - kpis.priorityAuditDone
          : undefined,
      badgeTone: 'red',
    },
    { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
    { id: 'inventory', label: t.navInventory, icon: Boxes },
  ];

  const simulatorBatch = simulatorBatchId
    ? store.activeBatches.find((b) => b.id === simulatorBatchId) ?? null
    : null;
  const simulatorRec = simulatorBatch
    ? store.recommendationsById.get(simulatorBatch.id) ?? null
    : null;

  const todayFormatted = new Date().toLocaleDateString(lang === 'zh' ? 'zh-MY' : 'en-MY', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#14201A]">
      <div className="mx-auto flex min-h-screen max-w-[1520px]">
        {/* Desktop Sticky Sidebar — footer actions always visible within viewport */}
        <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-stone-200/80 bg-white px-4 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen">
          <div>
            {/* Brand Logo */}
            <div className="flex items-center gap-2.5 px-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5132] text-emerald-200 shadow-xs">
                <Leaf className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-base font-extrabold tracking-tight text-stone-950">
                  FreshSense
                </h1>
                <p className="text-[11px] font-medium text-stone-500">{t.brandSub}</p>
              </div>
            </div>

            {/* Store Context Pill */}
            <div className="mt-5 rounded-xl border border-stone-200/80 bg-[#F7F9F6] px-3 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-[11px] font-semibold text-stone-800">{t.storeName}</span>
              </div>
              <p className="mt-1 text-[11px] text-stone-500 tabular-nums">MYR (RM) · {todayFormatted}</p>
            </div>

            {/* Navigation */}
            <nav className="mt-5 space-y-1" aria-label="Primary Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#0F5132] text-white shadow-xs'
                        : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${active ? 'text-emerald-200' : 'text-stone-400'}`} />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : item.badgeTone === 'red'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Footer Controls */}
          <div className="space-y-2 border-t border-stone-100 pt-4">
            <button
              onClick={() => setShowAddModal(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
            >
              <Plus className="h-4 w-4" />
              {t.quickAdd}
            </button>
            <button
              onClick={store.resetDemoData}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-50 hover:text-stone-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.resetDemo}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-stone-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6">
            {/* Mobile Brand */}
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F5132] text-emerald-200">
                <Leaf className="h-4 w-4" />
              </div>
              <span className="font-display text-sm font-extrabold text-stone-950">FreshSense</span>
            </div>

            {/* Global Quick Search */}
            <div className="relative hidden flex-1 max-w-md sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (e.target.value.trim() && activeTab !== 'inventory') {
                    setActiveTab('inventory');
                  }
                }}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-lg border border-stone-200 bg-stone-50/70 py-1.5 pr-12 pl-9 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-stone-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-stone-400">
                Ctrl K
              </kbd>
            </div>

            {/* Right Utility Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={store.resetDemoData}
                aria-label={t.resetDemo}
                title={t.resetDemo}
                className="inline-flex items-center justify-center rounded-lg border border-stone-200 bg-white p-1.5 text-stone-500 transition-colors hover:bg-stone-50 hover:text-stone-700 lg:hidden"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={() => store.setLang(lang === 'zh' ? 'en' : 'zh')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50"
                title="Switch Language / 切换语言"
              >
                <Globe className="h-3.5 w-3.5 text-emerald-700" />
                {lang === 'zh' ? 'EN' : '中文'}
              </button>

              <button
                onClick={() => setShowAddModal(true)}
                aria-label={t.quickAdd}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5132] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.quickAdd}</span>
              </button>
            </div>
          </header>

          {/* Active Page View */}
          <main className="mx-auto w-full max-w-[1220px] flex-1 p-4 sm:p-6">
            {activeTab === 'overview' && (
              <OverviewView
                lang={lang}
                kpis={kpis}
                sortedActiveBatches={store.sortedActiveBatches}
                recommendationsById={store.recommendationsById}
                categorySummaries={store.categorySummaries}
                topWastedSkus={store.topWastedSkus}
                activities={state.activities}
                onNavigate={setActiveTab}
                onApplyMarkdown={store.applyMarkdown}
                onApplyAll={store.applyAllRecommended}
                onOpenWasteModal={setWasteModalBatch}
                onOpenSimulator={(b) => setSimulatorBatchId(b.id)}
              />
            )}

            {activeTab === 'markdown' && (
              <MarkdownAdvisorView
                lang={lang}
                policy={state.policy}
                pendingMarkdownBatches={store.pendingMarkdownBatches}
                discountedBatches={store.discountedBatches}
                recommendationsById={store.recommendationsById}
                onChangePolicy={store.setPolicy}
                onApplyMarkdown={store.applyMarkdown}
                onApplyAll={store.applyAllRecommended}
                onOpenSimulator={(b) => setSimulatorBatchId(b.id)}
                onOpenPrintModal={setPrintBatches}
                onMarkSoldOut={store.markSoldOut}
              />
            )}

            {activeTab === 'audit' && (
              <FastAuditView
                lang={lang}
                sortedActiveBatches={store.sortedActiveBatches}
                recommendationsById={store.recommendationsById}
                priorityAuditTotal={kpis.priorityAuditTotal}
                priorityAuditDone={kpis.priorityAuditDone}
                savedMinutesPerShift={kpis.savedMinutesPerShift}
                onMarkAudited={store.markAudited}
                onApplyMarkdown={store.applyMarkdown}
                onMarkSoldOut={store.markSoldOut}
                onOpenWasteModal={setWasteModalBatch}
              />
            )}

            {activeTab === 'analytics' && (
              <WasteAnalyticsView
                lang={lang}
                wasteHistory={state.wasteHistory}
                dailyTrend14d={store.dailyTrend14d}
                topWastedSkus={store.topWastedSkus}
                kpis={kpis}
              />
            )}

            {activeTab === 'inventory' && (
              <InventoryLedgerView
                lang={lang}
                sortedActiveBatches={store.sortedActiveBatches}
                recommendationsById={store.recommendationsById}
                globalSearch={globalSearch}
                onChangeGlobalSearch={setGlobalSearch}
                onUpdateStock={store.updateBatchStock}
                onApplyMarkdown={store.applyMarkdown}
                onOpenSimulator={(b) => setSimulatorBatchId(b.id)}
                onOpenWasteModal={setWasteModalBatch}
                onOpenPrintModal={setPrintBatches}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-stone-200 bg-white/95 px-1 py-2 backdrop-blur-md lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                active ? 'text-[#0F5132]' : 'text-stone-500'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="absolute top-0 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {simulatorBatch && simulatorRec && (
        <MarkdownSimulatorModal
          batch={simulatorBatch}
          rec={simulatorRec}
          lang={lang}
          onClose={() => setSimulatorBatchId(null)}
          onApply={store.applyMarkdown}
        />
      )}

      {wasteModalBatch && (
        <LogWasteModal
          batch={wasteModalBatch}
          lang={lang}
          onClose={() => setWasteModalBatch(null)}
          onConfirm={store.logWaste}
        />
      )}

      {showAddModal && (
        <AddBatchModal
          lang={lang}
          onClose={() => setShowAddModal(false)}
          onAdd={store.addBatch}
        />
      )}

      {printBatches && (
        <PrintLabelsModal
          batches={printBatches}
          lang={lang}
          onClose={() => setPrintBatches(null)}
        />
      )}

      {/* Subtle Crisp Toast */}
      {toast && (
        <div
          role="status"
          className={`animate-fs-toast fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg lg:bottom-5 ${
            toast.tone === 'warn'
              ? 'bg-rose-700'
              : toast.tone === 'info'
                ? 'bg-stone-900'
                : 'bg-[#0F5132]'
          }`}
        >
          {toast.tone === 'info' ? (
            <Info className="h-4 w-4 shrink-0 text-stone-300" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
