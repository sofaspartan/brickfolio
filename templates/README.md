# CSV templates for Google Sheets

Use these as the header + structure when you create sheets. You can paste your existing data into sheets that match these columns, then publish each sheet as CSV for the site to consume.

## Full sets (`full_sets_template.csv`)

| Column | Required | Notes |
|--------|----------|--------|
| `set_num` | Yes | LEGO set number (e.g. 31379) |
| `theme` | Yes | Theme name (e.g. Creator, LEGO Ideas) |
| `quantity` | No | Default 1 if empty |
| `name_override` | No | Override the set name from the library |
| `pieces_override` | No | Override piece count (e.g. when CSV shows 0) |
| `price` | No | Shown on the set card under the name (e.g. 49.99 or $49.99) |

## Wishlist (`wishlist_template.csv`)

Same columns as full sets:

| Column | Required | Notes |
|--------|----------|--------|
| `set_num` | Yes | LEGO set number |
| `theme` | Yes | Theme name |
| `quantity` | No | Default 1 if empty (e.g. how many you want) |
| `name_override` | No | Override the set name from the library |
| `pieces_override` | No | Override piece count (e.g. when CSV shows 0) |
| `price` | No | Shown on the wishlist card under the name (e.g. target or actual price) |

## Loose pieces (`loose_parts_template.csv`)

Same structure as your existing `loose_parts.csv`. You can **copy your current `loose_parts.csv` into a Google Sheet as-is** (same columns: `Scan`, `Part`, `PartName`, `Color`, `Quantity`). This template is just a one-row example if you prefer to start from a blank sheet.

---

After you create the sheets and publish them as CSV, the site can be updated to read from those URLs (or from exported CSV files in a build step).
