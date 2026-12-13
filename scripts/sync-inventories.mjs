import { gunzipSync } from "node:zlib";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { rowsAsObjects, parseCSV } from "./csv.mjs";

const FULL_SETS_CSV =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSBkxErg4cdDX-5ky3I7IP--P7odoE2f-ddiJscZXPUJpm5wwXBeDQYLEiOEV8322ozlfNepC5z7GJp/pub?gid=1550040090&single=true&output=csv";

async function download(name) {
  const url = "https://cdn.rebrickable.com/media/downloads/" + name + ".csv.gz";
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not download " + name + " (" + response.status + ")");
  return gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8");
}

function baseNum(value) {
  return String(value || "").split("-")[0].trim();
}

function chooseInventory(candidates, requested) {
  if (!candidates.length) return null;
  const exact = candidates.find((item) => item.set_num === requested);
  if (exact) return exact;
  const preferred = candidates.find((item) => item.set_num === baseNum(requested) + "-1");
  if (preferred) return preferred;
  return candidates.slice().sort((a, b) => Number(a.version) - Number(b.version) || a.set_num.localeCompare(b.set_num))[0];
}

const sheetResponse = await fetch(FULL_SETS_CSV);
if (!sheetResponse.ok) throw new Error("Could not read the published Full Sets sheet");
const sheetRows = parseCSV(await sheetResponse.text());
const header = (sheetRows[0] || []).map((name) => name.trim().toLowerCase());
const setIdx = header.indexOf("set_num");
const qtyIdx = header.indexOf("quantity");
if (setIdx < 0) throw new Error("Full Sets sheet is missing set_num");

const owned = [];
for (const row of sheetRows.slice(1)) {
  const setNum = String(row[setIdx] || "").trim();
  if (!setNum) continue;
  const quantity = parseInt(row[qtyIdx], 10);
  owned.push({ setNum, quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1 });
}

const [inventoryText, partText, colorText, categoryText, inventoryPartText, inventorySetText, inventoryFigText] =
  await Promise.all([
    download("inventories"),
    download("parts"),
    download("colors"),
    download("part_categories"),
    download("inventory_parts"),
    download("inventory_sets"),
    download("inventory_minifigs"),
  ]);

const inventoriesBySet = new Map();
const inventoryById = new Map();
for (const item of rowsAsObjects(inventoryText)) {
  inventoryById.set(item.id, item);
  if (!inventoriesBySet.has(item.set_num)) inventoriesBySet.set(item.set_num, []);
  inventoriesBySet.get(item.set_num).push(item);
}

const inventoriesByBase = new Map();
for (const item of inventoryById.values()) {
  const base = baseNum(item.set_num);
  if (!inventoriesByBase.has(base)) inventoriesByBase.set(base, []);
  inventoriesByBase.get(base).push(item);
}

const categories = new Map(rowsAsObjects(categoryText).map((item) => [item.id, item.name]));
const parts = new Map(
  rowsAsObjects(partText).map((item) => [
    item.part_num,
    { name: item.name, category: categories.get(item.part_cat_id) || "" },
  ])
);
const colors = new Map(rowsAsObjects(colorText).map((item) => [item.id, item.name]));

const partsByInventory = new Map();
for (const item of rowsAsObjects(inventoryPartText)) {
  if (!partsByInventory.has(item.inventory_id)) partsByInventory.set(item.inventory_id, []);
  partsByInventory.get(item.inventory_id).push(item);
}

const setsByInventory = new Map();
for (const item of rowsAsObjects(inventorySetText)) {
  if (!setsByInventory.has(item.inventory_id)) setsByInventory.set(item.inventory_id, []);
  setsByInventory.get(item.inventory_id).push(item);
}

const figsByInventory = new Map();
for (const item of rowsAsObjects(inventoryFigText)) {
  if (!figsByInventory.has(item.inventory_id)) figsByInventory.set(item.inventory_id, []);
  figsByInventory.get(item.inventory_id).push(item);
}

function inventoryFor(setNum) {
  const direct = inventoriesBySet.get(setNum) || inventoriesBySet.get(baseNum(setNum));
  if (direct && direct.length) return chooseInventory(direct, setNum);
  return chooseInventory(inventoriesByBase.get(baseNum(setNum)) || [], setNum);
}

function collect(inventoryId, multiplier, seen, bag) {
  if (!inventoryId || seen.has(inventoryId)) return;
  seen.add(inventoryId);
  for (const item of partsByInventory.get(inventoryId) || []) {
    const quantity = (parseInt(item.quantity, 10) || 0) * multiplier;
    if (!quantity) continue;
    const key = [item.part_num, item.color_id, item.is_spare === "True" || item.is_spare === "t" ? "1" : "0"].join("|");
    const existing = bag.get(key);
    if (existing) existing.quantity += quantity;
    else {
      bag.set(key, {
        part: item.part_num,
        colorId: item.color_id,
        quantity,
        spare: item.is_spare === "True" || item.is_spare === "t",
        image: item.img_url || "",
      });
    }
  }
  for (const nested of setsByInventory.get(inventoryId) || []) {
    const child = inventoryFor(nested.set_num);
    if (child) collect(child.id, multiplier * (parseInt(nested.quantity, 10) || 1), new Set(seen), bag);
  }
  for (const fig of figsByInventory.get(inventoryId) || []) {
    const child = inventoryFor(fig.fig_num);
    if (child) collect(child.id, multiplier * (parseInt(fig.quantity, 10) || 1), new Set(seen), bag);
  }
}

const usedParts = {};
const sets = {};
let imported = 0;

for (const entry of owned) {
  const inventory = inventoryFor(entry.setNum);
  if (!inventory) {
    sets[entry.setNum] = { status: "missing", inventory: "", items: [] };
    continue;
  }
  const bag = new Map();
  collect(inventory.id, 1, new Set(), bag);
  const items = Array.from(bag.values()).map((item) => {
    const info = parts.get(item.part) || { name: item.part, category: "" };
    usedParts[item.part] = info;
    return [item.part, colors.get(item.colorId) || "Unknown", item.quantity, item.spare ? 1 : 0, item.image];
  });
  sets[entry.setNum] = {
    status: items.length ? "ok" : "empty",
    inventory: inventory.set_num,
    items,
  };
  if (items.length) imported++;
}

const payload = {
  generatedAt: new Date().toISOString(),
  source: "rebrickable",
  owned: owned.length,
  imported,
  parts: usedParts,
  sets,
};

mkdirSync("data", { recursive: true });
const next = JSON.stringify(payload);
const previousPath = "data/set-inventories.json";
if (existsSync(previousPath)) {
  try {
    const previous = JSON.parse(readFileSync(previousPath, "utf8"));
    previous.generatedAt = payload.generatedAt;
    if (JSON.stringify(previous) === next) {
      console.log("Set inventories are already current");
      process.exit(0);
    }
  } catch (error) {}
}
writeFileSync(previousPath, next);
console.log("Wrote inventories for " + imported + " of " + owned.length + " owned sets");
