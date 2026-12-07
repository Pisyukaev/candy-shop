<div align="center">

<img src="src/assets/ui/logo.webp" alt="Dark Carnival" height="110" />

# Carnival Candy Shop — exchange calculator

**Paste a screenshot of the Dota 2 Dark Carnival candy shop — get the shortest way to the item you want.**

[![Open the calculator](https://img.shields.io/badge/%E2%96%B6_OPEN_THE_CALCULATOR-pisyukaev.github.io%2Fcandy--shop-c9a45c?style=for-the-badge&labelColor=2b1f3d)](https://pisyukaev.github.io/candy-shop/)

Free · runs in your browser · nothing to install · English & Russian

**English** · [Русский](README.ru.md)

<a href="https://pisyukaev.github.io/candy-shop/"><img src="docs/screenshots/overview-en.webp" alt="Carnival Candy Shop calculator: wanted items, priority path, exchange plan and the cauldron" width="900" /></a>

</div>

---

## Why

In the Dark Carnival candy shop every item costs a specific set of candies, and the weekly recipes let you
trade some candies for others. With five candy types, four recipes (some of them limited), a custom
"3 identical → 1 of any" recipe and up to three items on the shelf, it's hard to tell in your head:

- **Can I afford this item at all** with the candies I have?
- **Which exchanges, in which order**, get me there — without wasting candies on the wrong recipe?
- If I can't get it yet — **how close am I**, and what exactly is missing?

The calculator tries every possible chain of exchanges and answers all three in milliseconds.

## How it works

### 1. Paste a screenshot of the shop

Take a screenshot in the game and press <kbd>Ctrl</kbd>+<kbd>V</kbd> on the page (or drag the picture onto it).
The app finds your candies, this week's recipes, the item prices and even reads the item names.
You see exactly what was recognized before anything is applied.

<p align="center"><img src="docs/screenshots/import-en.webp" alt="Screenshot import: the recognized candies, recipes and items" width="860" /></p>

> Recognition runs entirely in your browser — the screenshot is never uploaded anywhere.

### 2. Mark the item you want with ★

The priority item gets its own panel: the **shortest sequence of exchanges** to collect it, and what you'll
have left afterwards. If it can't be collected, you'll see how to get as close as possible and which candies are still missing.

<p align="center"><img src="docs/screenshots/priority-en.webp" alt="Priority item: can be collected in 1 exchange" width="760" /></p>

### 3. Follow the plan

"What you can get" shows the best plan for everything on the shelf: each step, which recipe to use, and
your candies after every step. Press ▶ in the cauldron to make an exchange, or ✓ done in the plan to tick a step off —
the plan recalculates on the fly. Any mistake can be undone.

<p align="center"><img src="docs/screenshots/plan-en.webp" alt="Exchange plan: step-by-step recipes and purchases" width="760" /></p>

## Features

- 📸 **Screenshot recognition** — candies, recipes, prices and item names (OCR) filled in automatically
- 🧭 **Shortest path** to the priority item, or the closest you can get if it's out of reach
- 📋 **Full exchange plan** for up to three items, with the candies left after every step
- 🍬 **Game-like cauldron** — add/remove candies, make exchanges right in the calculator
- ⚙️ **Editable recipes**, limits, cauldron capacity and search depth (✎ Recipes)
- 🔗 **Share** — one link with your candies, recipes and items
- ↶ **Undo** for any change, data saved in your browser
- 🌐 **English and Russian** interface

<div align="center">

### [▶ Open the calculator](https://pisyukaev.github.io/candy-shop/)

</div>

---

## For developers

Vue 3 + TypeScript + Vite, no backend. Deployed to GitHub Pages on every push to `main`
([workflow](.github/workflows/deploy.yml)).

```powershell
npm install
npm run dev      # http://localhost:5173
npm test         # solver and recognition tests
npm run build    # build to dist/ (works on any static hosting)
```

### Project structure

- `src/domain/solver.ts` — search over states (candies + bought items + uses of limited recipes),
  BFS by the number of exchanges; runs in a Web Worker (`src/workers/solver.worker.ts`).
- `src/domain/screenshot.ts` — screenshot recognition: finds candy icons by template matching
  (normalized correlation, scale search) and parses the shop layout. Templates are cut from the reference
  screenshots in `src/assets/reference/` (`src/domain/references.ts`); runs in a Web Worker
  (`src/workers/screenshot.worker.ts`), entirely in the browser. Item names are read with OCR
  (Tesseract.js, `src/composables/itemNames.ts`); the engine and language models are loaded from the jsDelivr CDN
  on first recognition, the screenshot itself is never sent anywhere.
- `src/store.ts` — app state, persisted in `localStorage`.
- `src/share.ts` — the "Share" button: the state is compressed (deflate) and put into the link after `#s=`;
  opening such a link loads the data (asking first if the browser already has its own).
- `src/i18n.ts` — Russian and English texts.
- `src/components/` — item slots, priority panel, cauldron, recipes, plan.
- `legacy/` — the first version as a single HTML file.

---

<sub>Candy images and the logo are © Valve, obtained via the Liquipedia API. A fan-made tool, not affiliated with Valve.</sub>
