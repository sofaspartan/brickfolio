#!/usr/bin/env node
/**
 * Generates set-images.json from files in the "set images" folder.
 * Collects ALL images per set number (leading digits in the filename).
 * Run when you add new set images: node generate-set-images.js
 *
 * Naming tip: 71426_alt1.webp, 71426_box.png, 71426_2.jpg → all map to set 71426
 */

const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "set images");
if (!fs.existsSync(dir)) {
  console.error('Folder "set images" not found');
  process.exit(1);
}

const files = fs
  .readdirSync(dir)
  .filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f))
  .filter((f) => !/^profile_image\./i.test(f) && !/^lego_hit_cool\./i.test(f))
  .sort();

function isBoxFile(name) {
  return (
    /boxprod/i.test(name) ||
    /(?:^|[\/_\-])box(?:prod|art)?(?:[\/_\-.]|$)/i.test(name) ||
    /_Box\d/i.test(name) ||
    /(?:^|[\/_\-])prod(?:[\/_\-.]|$)/i.test(name)
  );
}

const manifest = {};

for (const file of files) {
  const base = file.match(/^(\d+)/)?.[1];
  if (!base) continue;
  if (!manifest[base]) manifest[base] = [];
  manifest[base].push(`set images/${file}`);
}

// Prefer packaging/box filenames first within each set.
for (const base of Object.keys(manifest)) {
  manifest[base].sort((a, b) => {
    const aBox = isBoxFile(a) ? 0 : 1;
    const bBox = isBoxFile(b) ? 0 : 1;
    if (aBox !== bBox) return aBox - bBox;
    return a.localeCompare(b);
  });
}

const outPath = path.join(__dirname, "set-images.json");
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));
const total = Object.values(manifest).reduce((n, arr) => n + arr.length, 0);
console.log(
  `Wrote ${Object.keys(manifest).length} sets (${total} images) to set-images.json`
);
