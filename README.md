# FreshSense — AI 食物临期管理系统 (AI Food Expiry Management System)

专为**马来西亚小型生鲜便利超市**打造的网页版 AI 食物临期管理系统，覆盖每日销售的**牛奶、面包、酸奶与包装食品**，以马来西亚林吉特（RM，支持 5 仙零售取整规则）与门店真实陈列动线设计。

> 🌐 **Live Demo (GitHub Pages)**: https://sansy02.github.io/freshsense/

---

## 核心痛点与解决方案

| 门店原有痛点 | FreshSense 解决方案 |
| --- | --- |
| **食品快过期了才发现** | **实时临期雷达 & FEFO 排序**：按剩余小时/天数自动划分为「已过期 / 紧急 ≤24h / 临期 2–3天 / 关注 4–7天 / 新鲜」五级预警，顶部主动提醒需立即处理的批次。 |
| **降价太晚，商品最后被丢弃** | **AI 智能降价引擎**：基于剩余保质期、实时库存、日均销量与品类价格弹性，自动计算最优折扣与马来西亚 5 仙取整特价；支持三种策略（保利润 / AI 平衡 / 零浪费）、**调价弹性模拟器**与**货架特价贴纸打印**。 |
| **店主不知道哪些食品浪费最多** | **损耗与挽回分析看板**：14 天「报损成本 vs 降价挽回」趋势图、品类损耗占比环形图、**高损耗单品 TOP 排行榜与 AI 下周订货减量建议**，支持一键导出 UTF-8 Excel CSV 报表。 |
| **员工检查库存耗时** | **极速巡检 & 扫码盘点模式**：按冷柜 A1 / 烘焙 B1 / 酸奶 A2 / 货架 C1 走动动线分组，仅推送今日必检临期批次，支持扫码枪 / 模拟扫码秒查与「正常 / AI降价 / 已售罄 / 下架报损」一键操作。 |

---

## 技术栈与架构亮点

- **Frontend**: React 19 + TypeScript (Strict) + Tailwind CSS v4 + Vite
- **Zero-Bloat Performance**: 纯手工 SVG 响应式数据可视化（无重型图表库依赖），单遍 $O(n)$ 聚合计算 + `useMemo` 缓存，构建产物体积极小、渲染零卡顿。
- **Explainable AI Engine** (`src/engine/expiryEngine.ts`): 确定性需求衰减 + 价格弹性清仓模型，内置马来西亚 5 仙取整规则与 Vitest 单元测试。
- **Dynamic Seed Data** (`src/data/malaysiaSeedData.ts`): 基于当前时间动态锚定真实马来西亚超市品牌批次（Farm Fresh、Dutch Lady、Gardenia、Massimo、Marigold、Lactel、Julie's、Maggi、Milo 等），随时打开皆为真实临期演练场景；本地操作自动持久化至 `localStorage`。
- **Clean Motion**: 克制简洁的 180–240ms 过渡动效，自动遵循 `prefers-reduced-motion`。
- **Bilingual**: 一键切换 **中文 / English**。

---

## 本地运行与测试

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run check    # TypeScript 类型检查 + Vitest 单元测试
npm run build    # 构建生产包 (dist/)
```
