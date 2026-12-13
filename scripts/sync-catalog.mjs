import { gunzipSync } from "node:zlib";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const SOURCE = "https://cdn.rebrickable.com/media/downloads/sets.csv.gz";
const REQUIRED = ["set_num", "name", "year", "theme_id", "num_parts", "img_url"];

const response = await fetch(SOURCE);
if (!response.ok) {
  throw new Error("Could not download the Rebrickable set catalog (" + response.status + ")");
}

const csv = gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8");
const lines = csv.split(/\r?\n/).filter(Boolean);
const header = (lines[0] || "").split(",");
for (const column of REQUIRED) {
  if (!header.includes(column)) {
    throw new Error("Downloaded catalog is missing column " + column);
  }
}
if (lines.length < 1000) {
  throw new Error("Downloaded catalog looks incomplete (" + lines.length + " lines)");
}

const next = csv.endsWith("\n") ? csv : csv + "\n";
const previous = existsSync("sets.csv") ? readFileSync("sets.csv", "utf8") : "";
if (previous === next) {
  console.log("sets.csv is already current (" + (lines.length - 1) + " sets)");
} else {
  writeFileSync("sets.csv", next);
  console.log("Updated sets.csv with " + (lines.length - 1) + " sets");
}

writeFileSync(
  "data/catalog-meta.json",
  JSON.stringify(
    {
      source: SOURCE,
      updatedAt: new Date().toISOString(),
      sets: lines.length - 1,
    },
    null,
    2
  ) + "\n"
);
