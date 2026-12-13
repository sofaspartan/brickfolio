# LEGO Collection Site — Documentation

This document is for maintainers and for new Cursor/chat sessions that need full context. It describes what the site is, how it works, what’s been implemented, and where to look when changing things.

---

## 1. What This Site Is

**My LEGO Collection** is a **static** (no backend) personal site that:

- Shows the owner’s **full sets**, **wishlist**, and **loose parts** in a browsable, filterable library.
- Uses **Google Sheets** as the main source of truth for collection data (full sets, wishlist, loose parts) so the owner can edit in a spreadsheet and have the site reflect it.
- Optionally shows **prices** on set cards (from the sheet and/or from **Brickset** API).
- Caches sheet data in **localStorage** so repeat visits load quickly, then revalidates in the background and refreshes the UI when the sheets change.
- Includes: Home (spotlight), Library (collection/wishlist/parts), About (stats + profile), Gallery (lightbox), FAQ.

**Tech:** Plain HTML, CSS, and JavaScript. No build step. No framework. Scripts run in the browser and fetch CSV/JSON and optional APIs.

---

## 2. Architecture Overview

### Data flow

1. **Google Sheets** (three tabs) are published as CSV. URLs are hardcoded in `data-loader.js`.
2. **data-loader.js** runs first (after `config.js`). It:
   - Tries to load **full sets** and **wishlist** from `localStorage` cache.
   - If cache exists, it parses and sets `window.MY_SETS`, `MY_SET_QUANTITIES`, `MY_SET_PIECES_OVERRIDE`, `MY_SET_NAME_OVERRIDE`, `MY_SET_PRICES`, `WISHLIST_SETS`, `LEGO_LOOSE_PARTS_URL`, and resolves `window.LEGO_DATA_READY` immediately.
   - It always fetches the sheet CSVs in the background. If the fetched content differs from what was cached, it updates the cache, reapplies the data to `window`, and dispatches the custom event **`lego-data-updated`**.
3. **Library page (script.js)** waits for `LEGO_DATA_READY`, then:
   - Fetches **sets.csv** (local catalog of all LEGO sets: set_num, name, year, num_parts, img_url, etc.) and filters it by `MY_SETS` and `WISHLIST_SETS` to build `sets` and `wishlistSets`.
   - Loads **loose parts** from the sheet URL (or from `localStorage` cache first, then revalidates in background; on change, dispatches `lego-data-updated`).
   - Optionally fills missing prices via **Brickset API** (see Pricing below).
   - Renders the grid (collection / wishlist / parts), filters, and stats.
4. When **`lego-data-updated`** fires (sheets or loose parts changed after a background revalidation), the library page runs **refreshFromSheets()**: reloads collection + parts, runs Brickset pricing again if needed, then re-renders.

### Key global variables (set by data-loader or config)

- `window.MY_SETS` — `{ setNum: theme }` for owned sets.
- `window.MY_SET_QUANTITIES` — `{ setNum: quantity }` (only entries where quantity ≠ 1).
- `window.MY_SET_PIECES_OVERRIDE` — `{ setNum: pieceCount }` when the catalog is wrong (e.g. 0).
- `window.MY_SET_NAME_OVERRIDE` — `{ setNum: name }` when the catalog name should be overridden.
- `window.MY_SET_PRICES` — `{ setNum: priceString }` from the sheet (and/or filled by Brickset in script.js in-memory for the session).
- `window.WISHLIST_SETS` — `{ setNum: theme }` for wishlist sets.
- `window.LEGO_LOOSE_PARTS_URL` — URL of the published loose-parts CSV.
- `window.LEGO_DATA_READY` — Promise that resolves when sheet-derived data is ready (from cache or network).
- `window.LEGO_CONFIG` — Optional, from `config.js`: `rebrickableApiKey`, `bricksetApiKey`.

---

## 3. File Structure and Roles

### HTML pages

- **index.html** — Home; spotlight slider, welcome card, profile snippet. Scripts: config, data-loader, reveal, splash-spotlight.
- **library.html** — Main collection UI: tabs (Full Sets / Wishlist / Loose Pieces), filters, search, grid. Scripts: config, data-loader, reveal, **script.js**.
- **about.html** — Profile, collection stats (total sets, pieces, wishlist count), gallery. Scripts: config, data-loader, reveal, about.js.
- **gallery.html** — Photo gallery and lightbox. Scripts: reveal, gallery.js (no data-loader).
- **faq.html** — FAQ. Scripts: config, data-loader, reveal.

### Core scripts

- **config.js** — Optional. Sets `window.LEGO_CONFIG` with API keys. Not committed (see `.gitignore`). Copy from `config.example.js` and add keys.
- **data-loader.js** — Fetches (or reads from cache) the full-sets and wishlist CSVs from Google Sheets; parses them; sets all `window.MY_*` and `WISHLIST_SETS`, `LEGO_LOOSE_PARTS_URL`; exposes `LEGO_DATA_READY`; revalidates in background and dispatches `lego-data-updated` when data changes.
- **script.js** — Library page only. Depends on `LEGO_DATA_READY`. Loads sets.csv + sheet-derived lists to build `sets` and `wishlistSets`; loads loose parts (with cache + background revalidation); runs Brickset price fetch for sets missing price; handles filters, search, tabs, render; listens for `lego-data-updated` and calls **refreshFromSheets()**.
- **about.js** — About page. Waits for `LEGO_DATA_READY`, then fetches sets.csv and loose-parts URL to compute total sets, total pieces, wishlist count and writes them into the DOM. Also contains gallery lightbox logic.
- **reveal.js** — Scroll / animation “reveal” effects (shared).
- **splash-spotlight.js** — Home page spotlight slider and set slides.
- **gallery.js** — Gallery lightbox and click handlers.

### Data files (in repo)

- **sets.csv** — Large catalog of LEGO sets (set_num, name, year, theme_id, num_parts, img_url). Used to look up names, years, piece counts, and images for set numbers that appear in the sheet. Not edited by the user; can be updated from an external source (e.g. Rebrickable).
- **loose_parts.csv** — Local copy of loose parts (Scan, Part, PartName, Color, Quantity). The live source is the Google Sheet; this file is legacy/reference. See `templates/loose_parts_template.csv`.
- **set-images.json** / **set-images-overrides.json** — Optional image URLs keyed by set number when the catalog image isn’t used.

### Templates (for Google Sheets)

- **templates/full_sets_template.csv** — Column headers + example rows for “full sets” sheet (set_num, theme, quantity, name_override, pieces_override, price).
- **templates/wishlist_template.csv** — Same structure for “wishlist” sheet.
- **templates/loose_parts_template.csv** — Headers + one row for loose parts (Scan, Part, PartName, Color, Quantity).
- **templates/README.md** — Explains each column and that the site reads from published CSV URLs.

### Other

- **data.js** — Legacy: used to define `MY_SETS`, `WISHLIST_SETS`, etc. **No longer loaded.** The site uses `data-loader.js` and the Google Sheet URLs. Kept in repo as reference/fallback.
- **.gitignore** — Excludes `config.js` so API keys aren’t committed.

---

## 4. Google Sheets Integration

- One Google Sheet with (at least) three tabs: **full sets**, **wishlist**, **loose parts**.
- Each tab is published to the web as CSV (File → Share → Publish to web → Comma-separated values).
- The **published CSV URLs** are hardcoded in **data-loader.js** (FULL_SETS_CSV, WISHLIST_CSV, LOOSE_PARTS_CSV). They include a `gid` per tab.
- Changing the sheet (add/remove rows, edit theme, price, etc.) is reflected after:
  - A background revalidation (same visit), which may fire `lego-data-updated` and refresh the library, or
  - The next page load, which may use the updated cache or fresh fetch.

To point the site at a different sheet: replace the three URL constants in `data-loader.js` with the new published CSV URLs (with correct `gid` for each tab).

---

## 5. Caching and Revalidation

- **Full sets + wishlist:** Cached under the key **`lego_sheets_cache`** in localStorage. Value: `{ fullSetsCsv, wishlistCsv, cachedAt }`. On load, if this exists, data-loader parses it and resolves `LEGO_DATA_READY` immediately, then fetches the sheet URLs in the background; if the response differs from cache, it updates cache, reapplies data, and dispatches `lego-data-updated`.
- **Loose parts:** Cached under **`lego_loose_parts_cache`** in script.js. Value: `{ csv, cachedAt }`. Same pattern: use cache for immediate display, fetch in background, update cache and dispatch `lego-data-updated` when the CSV content changes.
- **Brickset prices:** Cached under **`lego_brickset_prices`**. Value: object with `setNum → price` and `_cachedAt`. Used to avoid re-hitting the Brickset API; cache is treated as valid for **7 days** (see script.js constants).

No cache TTL is applied for “use cache first” for sheets or loose parts: any existing cache is used for fast load; freshness is determined by the background fetch comparison.

---

## 6. Pricing

- **Sheet price:** The full-sets and wishlist sheets have a **price** column. If set, that value is shown on the set card under the name (formatted as currency when numeric). Sheet price always wins.
- **Brickset (automatic):** For sets with **no** price in the sheet, **script.js** can fill price from the **Brickset API** (US retail). Requires **`config.bricksetApiKey`** in `config.js`. Get a key at: https://brickset.com/tools/webservices/requestkey. Brickset responses are cached in localStorage for 7 days; requests are throttled (one set every 600 ms) to respect rate limits.
- **Rebrickable:** The site has a **Rebrickable API key** in config (`rebrickableApiKey`). Rebrickable’s API does **not** expose pricing; the key is stored for possible future use (e.g. set details, part lists).
- **Brick Owl:** The user previously asked about using Brick Owl for pricing. The codebase currently uses **Brickset** only. Brick Owl has an API (e.g. catalog/availability, id_lookup) that could be integrated similarly if desired; that would require adding Brick Owl config and fetch logic and possibly replacing or complementing the Brickset flow.

Price display on cards is in **script.js** (renderCard): a **card__price** block under the title, above the rule, when `s.price` is set. Styling is in **styles.css** (e.g. `.card--set .card__price`).

---

## 7. What’s Been Done (Summary for New Sessions)

- **Data source:** Switched from hardcoded `data.js` to **Google Sheets** via published CSV URLs in **data-loader.js**.
- **Templates:** Added CSV templates and `templates/README.md` for full sets, wishlist, and loose parts so the sheet structure is documented and reusable.
- **Price column:** Sheet columns and UI support a **price** field; it’s shown on set cards (under the name, above the rule).
- **Auto pricing:** Integrated **Brickset API** to fill prices when the sheet has none; cache and throttle are in **script.js**.
- **Caching:** Full sets + wishlist cached in **data-loader.js**; loose parts cached in **script.js**. Both use “cache first, then revalidate in background” and dispatch **`lego-data-updated`** when the sheet data changes so the library can refresh without a full reload.
- **Config:** **config.js** (gitignored) and **config.example.js** for `rebrickableApiKey` and `bricksetApiKey`; **config.js** is loaded before data-loader on all pages that need it.
- **Script order:** On library, about, index, faq: `config.js` → `data-loader.js` → then page-specific scripts. Library also depends on `LEGO_DATA_READY` before calling loadCollection/loadParts.

---

## 8. Things to Watch When Making Changes

- **Script order:** Anything that uses `MY_SETS`, `WISHLIST_SETS`, or `LEGO_DATA_READY` must run after **data-loader.js**. The library page must wait for **LEGO_DATA_READY** before building the collection.
- **CORS:** Google Sheets published CSV URLs are public and generally work from the browser. Brickset may or may not allow CORS; if Brickset fetch fails in the browser, consider a small proxy or serverless function that calls Brickset and is called by the site.
- **Local development:** Open the site over **HTTP** (e.g. `python3 -m http.server 3000` or `npx serve .`). Opening from `file://` can cause CORS or fetch issues.
- **config.js missing:** If **config.js** is not present (e.g. fresh clone), the script tag will 404. The app is written to tolerate missing `LEGO_CONFIG` (optional keys). To avoid 404, either add an empty **config.js** that sets `window.LEGO_CONFIG = {}` or keep the optional loader pattern.
- **about.js:** Does not use the loose-parts localStorage cache; it fetches the loose-parts URL directly for the total count. Only the library page uses the loose-parts cache and dispatches `lego-data-updated` for it.

---

## 9. Running the Site Locally

```bash
cd /path/to/lego-collection-site
python3 -m http.server 3000
```

Then open e.g. **http://localhost:3000/index.html** and **http://localhost:3000/library.html**.

Optional: copy **config.example.js** to **config.js** and add your API keys so Brickset pricing and any future Rebrickable features work.

---

## 10. Quick Reference for New Cursor Sessions

- **Collection/wishlist/loose parts source:** Google Sheets → published CSV URLs in **data-loader.js**.
- **Catalog (names, years, images):** **sets.csv** + **set-images.json** / **set-images-overrides.json**.
- **Who sets `MY_SETS`, `WISHLIST_SETS`, `MY_SET_PRICES`, etc.:** **data-loader.js** (from sheet CSVs or cache).
- **Who builds the visible `sets` / `wishlistSets` arrays:** **script.js** (filtering sets.csv by those globals).
- **Who fetches loose parts and caches them:** **script.js** (library page); **about.js** only fetches for the total count.
- **Who fetches Brickset prices:** **script.js** (fetchBricksetPrice / fetchBricksetPricesIfNeeded).
- **Event to refresh after sheet/parts update:** **`lego-data-updated`**; listener in **script.js** calls **refreshFromSheets()**.
- **Price on card:** Sheet price first; if missing, Brickset (if key set); display in **script.js** renderCard, styles in **styles.css** (`.card__price`, `.card__title-block`).
- **Brick Owl:** Not implemented; Brickset is the current auto-pricing source. Brick Owl API could be added or swapped in with a similar pattern (config key, cache, throttle).

This file should give a new chat session enough context to work on the codebase without prior conversation history.
