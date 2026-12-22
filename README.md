# FreshSense — Food Expiry & Markdown Manager

A clean web management app built for Malaysian mini-marts selling daily fresh **milk, bread, yogurt, and packaged goods** in MYR (RM, with Bank Negara 5-sen retail rounding).

> **Live Demo**: https://sansy02.github.io/freshsense/

## What It Solves

| Store Pain Point | How FreshSense Solves It |
| --- | --- |
| **Expiring items found too late** | **Today's Queue** automatically sorts active batches by expiry (FEFO), surfacing expired and near-expiry batches first. |
| **Markdowns applied too late** | **Markdown Engine** computes optimal MYR 5-sen rounded discounts from remaining shelf life, stock, velocity, and category elasticity — with one-click apply, a live price slider drawer, and printable clearance shelf tags. |
| **Owner doesn't know what wastes most** | **Waste Report** charts 14-day waste cost vs. markdown recovery, breaks down waste by category, ranks top wasted SKUs with root-cause attribution and order-reduction guidance, and exports Excel-ready CSVs. |
| **Manual shelf checks take too long** | Barcode/shelf quick search, demo scan shortcuts, shift verification progress tracking, and single-click batch actions cut daily shelf checks to minutes. |

## Open-Source Stack

- **UI Primitives**: [Radix UI](https://www.radix-ui.com/) (`Dialog`, `Select`, `Slider`, `DropdownMenu`) + `class-variance-authority` + Tailwind CSS v4
- **Charts**: [Recharts](https://recharts.org/)
- **Notifications**: [Sonner](https://sonner.emilkowal.ski/)
- **Core**: React 19, TypeScript (strict), Vite 8, Vitest

## Local Development

```bash
npm install
npm run dev      # Start dev server
npm run check    # TypeScript check + Vitest unit tests
npm run build    # Production bundle
```
