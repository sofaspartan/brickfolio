export function parseCSV(text) {
  const rows = [];
  let row = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i++;
        } else quoted = false;
      } else current += c;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(current);
      current = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(current);
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      current = "";
    } else current += c;
  }
  if (current || row.length) {
    row.push(current);
    if (row.some((cell) => cell !== "")) rows.push(row);
  }
  return rows;
}

export function rowsAsObjects(text) {
  const rows = parseCSV(text);
  const header = rows[0] || [];
  return rows.slice(1).map((row) => {
    const item = {};
    header.forEach((name, i) => {
      item[name] = row[i] == null ? "" : row[i];
    });
    return item;
  });
}
