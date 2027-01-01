// Amounts are integer poisha. Dates are stored as YYYY-MM-DD.
export const sum = rows => rows.reduce((total, row) => total + row.amount, 0);
export const ofType = (rows, kind) => rows.filter(row => row.type === kind);

export function investmentSource(row) {
  // Entries saved before funding was introduced never reduced cash.
  return row.funding === "balance" ? "Investment from balance" : "Initial investment";
}

export function cashChange(row) {
  if (row.type === "Income" || row.type === "Adjustment") return row.amount;
  if (row.type === "Expense") return -row.amount;
  if (row.type === "Investment" && row.funding === "balance") return -row.amount;
  return 0; // Initial holdings and card settlements have no cash effect.
}

export function periodPrefix(date, range) {
  return date.slice(0, {"All time": 0, Year: 4, Month: 7, Day: 10}[range]);
}

export function balanceFor(entries, date, range) {
  const prefix = periodPrefix(date, range);
  const start = {Year: date.slice(0, 4) + "-01-01", Month: date.slice(0, 7) + "-01", Day: date}[range];
  let carried = 0;
  let movement = 0;
  let correction;
  for (const entry of entries) {
    if (entry.date < start) {
      carried += cashChange(entry);
    } else if (entry.date === start && entry.type === "Adjustment") {
      correction = entry;
    } else if (entry.date.startsWith(prefix)) {
      movement += cashChange(entry);
    }
  }
  const opening = carried + (correction?.amount ?? 0);
  return {start, carried, correction, opening, closing: opening + movement};
}
