# Brickfolio automation

GitHub Actions keeps the LEGO catalog and owned-set inventories current.

## What updates automatically

- `sets.csv` is refreshed from Rebrickable's public set catalog.
- `data/set-inventories.json` is rebuilt from the published Full Sets sheet.
- Adding a set to the Full Sets sheet is picked up on the next scheduled run, currently once a day, or immediately with **Run workflow**.

## GitHub setup

1. Push this project to `https://github.com/sofaspartan/brickfolio`.
2. In the repository, open **Settings → Actions → General** and allow workflows to read and write repository contents.
3. Open **Settings → Pages** and set the source to **GitHub Actions**.
4. Run **Sync LEGO catalog** once from the Actions tab if you want an immediate refresh.

`config.js` stays local and is not committed, because it can contain API keys.

## Local refresh

```bash
node scripts/sync-catalog.mjs
node scripts/sync-inventories.mjs
```
