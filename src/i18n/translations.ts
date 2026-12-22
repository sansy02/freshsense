import type { Category, Language, MarkdownPolicy, StoreZone, UrgencyLevel, WasteReason } from '../types/inventory';

export const CATEGORY_LABELS: Record<Category, Record<Language, string>> = {
  milk: { zh: '鲜奶与牛奶', en: 'Milk & Dairy' },
  bread: { zh: '面包与烘焙', en: 'Bread & Bakery' },
  yogurt: { zh: '酸奶与乳饮', en: 'Yogurt & Probiotic' },
  packaged: { zh: '包装食品', en: 'Packaged Food' },
};

export const CATEGORY_SHORT: Record<Category, Record<Language, string>> = {
  milk: { zh: '牛奶', en: 'Milk' },
  bread: { zh: '面包', en: 'Bread' },
  yogurt: { zh: '酸奶', en: 'Yogurt' },
  packaged: { zh: '包装食品', en: 'Packaged' },
};

export const ZONE_LABELS: Record<StoreZone, Record<Language, string>> = {
  chiller_a1: { zh: '冷柜 A1 · 鲜奶区', en: 'Chiller A1 · Fresh Milk' },
  chiller_a2: { zh: '冷柜 A2 · 酸奶乳品', en: 'Chiller A2 · Yogurt' },
  bakery_b1: { zh: '烘焙架 B1 · 面包区', en: 'Bakery B1 · Breads' },
  aisle_c1: { zh: '货架 C1 · 包装食品', en: 'Aisle C1 · Packaged' },
};

export const URGENCY_LABELS: Record<UrgencyLevel, Record<Language, string>> = {
  expired: { zh: '已过期 · 需下架', en: 'Expired · Pull Now' },
  critical: { zh: '紧急 ≤24h', en: 'Urgent ≤24h' },
  warning: { zh: '临期 2-3天', en: 'Near 2-3d' },
  watch: { zh: '关注 4-7天', en: 'Watch 4-7d' },
  fresh: { zh: '新鲜 >7天', en: 'Fresh >7d' },
};

export const POLICY_META: Record<
  MarkdownPolicy,
  { zh: string; en: string; descZh: string; descEn: string }
> = {
  conservative: {
    zh: '保利润优先',
    en: 'Margin First',
    descZh: '最高折扣 40%，尽量维持毛利水平',
    descEn: 'Cap at -40%, protects unit gross margin',
  },
  balanced: {
    zh: 'AI 平衡清仓',
    en: 'AI Balanced',
    descZh: '兼顾现金回收与零损耗，推荐日常使用',
    descEn: 'Balances revenue recovery & waste avoidance',
  },
  zero_waste: {
    zh: '零浪费清货',
    en: 'Zero Waste',
    descZh: '最高折扣 60%，优先确保过期前售罄',
    descEn: 'Up to -60% to maximize shelf sell-through',
  },
};

export const WASTE_REASON_LABELS: Record<WasteReason, Record<Language, string>> = {
  late_markdown: { zh: '降价偏晚', en: 'Late Markdown' },
  overstock: { zh: '进货偏多', en: 'Overstock' },
  missed_check: { zh: '人工漏检', en: 'Missed Check' },
  damaged: { zh: '包装破损', en: 'Damaged' },
};

export const COPY = {
  zh: {
    brandSub: 'AI 临期管理 · 马来西亚门店版',
    storeName: 'PJ Taman Megah 便利生鲜超市',
    navOverview: '运营总览',
    navMarkdown: 'AI 智能降价',
    navAudit: '极速巡检',
    navAnalytics: '损耗分析',
    navInventory: '批次台账',
    quickAdd: '录入新批次',
    searchPlaceholder: '搜索商品、品牌、条码或货位...',
    resetDemo: '重置演示数据',
    exportCsv: '导出损耗 CSV',
    printLabels: '打印特价标签',
    applyMarkdown: '采纳 AI 降价',
    applied: '已降价',
    batchApplyAll: '一键采纳全部建议',
    markVerified: '确认正常',
    markSoldOut: '已售罄',
    logWaste: '下架报损',
    simulateBtn: '调价模拟',
    remaining: '剩余',
    stock: '库存',
    velocity: '日均销量',
    unitsPerDay: '件/天',
    units: '件',
    batches: '批次',
    originalPrice: '原价',
    suggestedPrice: '建议价',
    currentPrice: '现价',
    projectedSalvage: '预计挽回损耗',
    riskScore: '风险指数',
    allCategories: '全部品类',
    allUrgency: '全部状态',
    onlyNeedCheck: '仅看今日必检',
    showAllBatches: '显示全部批次',
    noResults: '没有匹配的批次记录',
  },
  en: {
    brandSub: 'AI Expiry Ops · Malaysia Mini-Mart',
    storeName: 'PJ Taman Megah Fresh Mini-Mart',
    navOverview: 'Overview',
    navMarkdown: 'AI Markdowns',
    navAudit: 'Fast Audit',
    navAnalytics: 'Waste Analytics',
    navInventory: 'Batch Ledger',
    quickAdd: 'Add Batch',
    searchPlaceholder: 'Search SKU, brand, barcode, shelf...',
    resetDemo: 'Reset Demo',
    exportCsv: 'Export Waste CSV',
    printLabels: 'Print Price Tags',
    applyMarkdown: 'Apply AI Price',
    applied: 'Discounted',
    batchApplyAll: 'Apply All AI Suggestions',
    markVerified: 'Verify OK',
    markSoldOut: 'Sold Out',
    logWaste: 'Log Waste',
    simulateBtn: 'Simulate',
    remaining: 'Left',
    stock: 'Stock',
    velocity: 'Velocity',
    unitsPerDay: '/day',
    units: 'pcs',
    batches: 'batches',
    originalPrice: 'Orig',
    suggestedPrice: 'AI Price',
    currentPrice: 'Now',
    projectedSalvage: 'Avoided Loss',
    riskScore: 'Risk Score',
    allCategories: 'All Categories',
    allUrgency: 'All Urgency',
    onlyNeedCheck: 'Priority Queue Only',
    showAllBatches: 'Show All Batches',
    noResults: 'No matching batches found',
  },
} as const;
