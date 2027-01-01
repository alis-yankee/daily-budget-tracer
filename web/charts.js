import { sum, ofType } from "./ledger.js";

export const icon = name => `<svg class="icon" aria-hidden="true"><use href="icons.svg#${name}"/></svg>`;
export const money = value => (value < 0 ? "−" : "") + "৳" +
  (Math.abs(value) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
const $ = selector => document.querySelector(selector);
const colors = ["#319c80", "#ff966b", "#f6c25d", "#9186dd", "#6ca8df", "#acbabb"];
const kinds = ["Income", "Expense", "Investment"];
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function sparkline(rows, range, days, index) {
  if (!rows.length || range === "Day" || range === "All time") return "";
  const points = Array(range === "Month" ? Math.ceil(days / 3) : 12).fill(0);
  for (const row of rows) {
    const bucket = range === "Month" ? Math.floor((Number(row.date.slice(8)) - 1) / 3)
      : Number(row.date.slice(5, 7)) - 1;
    points[bucket] += row.amount;
  }
  const max = Math.max(...points);
  const positions = points.map((n, i) => [i * 100 / (points.length - 1), 35 - 31 * Math.sqrt(n / max)]);
  let d = "M0 " + positions[0][1];
  positions.slice(1).forEach(([x, y], index) => {
    const [px, py] = positions[index];
    const mid = (px + x) / 2;
    d += ` C${mid} ${py}, ${mid} ${y}, ${x} ${y}`;
  });
  const id = "spark-" + index;
  return `<svg class="spark" viewBox="0 0 100 44" aria-hidden="true">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    <path fill="url(#${id})" d="${d} L100 44 H0 Z"/><path fill="none" stroke="currentColor" stroke-width="2" d="${d}"/></svg>`;
}

export function summary(rows, prior, range, days, investmentCategories, balance, totalInvested) {
  const labels = ["Available balance", "Total income", "Total expenses", "Investments · All time"];
  const icons = ["Wallet", "ArrowDownLeft", "ArrowUpRight", "TrendingUp"];
  const investments = Boolean(investmentCategories);
  const cards = investmentCategories || labels;
  $("#summary").innerHTML = cards.map((title, i) => {
    const matches = item => investments ? item.category === title : item.type === kinds[i - 1];
    const items = rows.filter(matches);
    const isBalance = !investments && i === 0;
    const isPortfolio = !investments && i === 3;
    const amount = isBalance ? balance.closing : isPortfolio ? totalInvested : sum(items);
    const before = sum(prior.filter(matches));
    const change = before ? (amount - before) * 100 / Math.abs(before) : 0;
    const direction = change > 0 ? "↑" : "↓";
    const good = (change > 0) !== (!investments && i === 2);
    let caption = before ? `<b class="${good ? "positive" : "negative"}">${change ? direction : ""} ${Math.abs(change).toFixed(1)}%</b> vs last ${range.toLowerCase()}` :
      `${items.length} ${items.length === 1 ? "entry" : "entries"}`;
    if (isBalance) caption = `<button id="opening" aria-label="Edit opening balance">Opening ${money(balance.opening)} ${icon("Pencil")}</button>`;
    if (isPortfolio) caption = `${money(sum(items))} this ${range.toLowerCase()}`;
    const label = investments ? ["ChartNoAxesCombined", "House", "BriefcaseBusiness", "Coins"][i] : icons[i];
    return `<article class="metric m${i}">
      <div class="metric-title"><span class="symbol">${icon(label)}</span>${title}</div>
      <strong class="${money(amount).length > 11 ? "long" : ""}">${money(amount)}</strong>
      <div class="caption ${Math.abs(change) >= 100 ? "wide" : ""}">${caption}</div>
      ${i && !isPortfolio ? sparkline(items, range, days, i) : ""}
    </article>`;
  }).join("");
  if (!investments) insight(sum(ofType(rows, "Income")), sum(ofType(rows, "Expense")));
}

function insight(income, expenses) {
  const ratio = expenses / income;
  const quote = !income ? (expenses ? "Every expense tells a story. Add your income to see the whole picture." :
    "A clear picture of your money starts with a single entry.") :
    ratio > 1 ? "Spend a little less today to give tomorrow some breathing room." :
    ratio >= .8 ? "Before the next purchase, pause and ask what else that money could do." :
    ratio >= .5 ? "Balance is built one choice at a time. Leave a little room for tomorrow." :
    "Small savings today can grow into big possibilities tomorrow.";
  $("#insight").innerHTML = `<img src="sprout.svg" alt=""><div><strong>Money insight</strong>
    <p>“${quote}”</p></div>${income ? `<div class="ratio"><strong>${Number((ratio*100).toFixed(1))}%</strong> of income spent</div>` : ""}`;
}

function buckets(range, days, month) {
  if (range === "Day") return kinds.map(type => ({ label: type, match: row => row.type === type }));
  if (range === "Year") return months.map((label, i) => ({
    label, match: row => +row.date.slice(5, 7) === i + 1
  }));
  return Array.from({length: Math.ceil(days / 7)}, (_, i) => {
    const start = i * 7 + 1;
    const end = Math.min(days, start + 6);
    return {label: `${month} ${start}${end > start ? "–" + end : ""}`,
      match: row => +row.date.slice(8) >= start && +row.date.slice(8) <= end};
  });
}

function tick(value) {
  const amount = value / 100;
  if (amount >= 1000000) return +(amount / 1000000).toFixed(2) + "M";
  if (amount >= 1000) return +(amount / 1000).toFixed(2) + "k";
  return +amount.toFixed(2);
}

export function bars(rows, range, days, month, investmentCategories) {
  const series = investmentCategories ? ["Investment"] : ["Income", "Expense"];
  const groups = range === "All time"
    ? investmentCategories.map(label => ({label, match: row => row.category === label}))
    : buckets(range, days, months[month]);
  const data = groups.map(({label, match}) => ({
    label, amounts: series.map(type => sum(ofType(rows.filter(match), type)))
  })).filter(item => range !== "Day" || series.includes(item.label));
  const max = Math.max(...data.flatMap(item => item.amounts));
  const scale = 10 ** Math.floor(Math.log10((max || 1000000) / 4));
  const step = Math.max(1, Math.ceil(max / (4 * scale)) * scale || scale);
  $(".flow h2").textContent = investmentCategories ? "Investment activity" : "Cash flow";
  $("#series").innerHTML = series.map(type => `<span><i class="dot ${type}"></i>${type}</span>`).join("");
  const grid = Array.from({length: 5}, (_, i) =>
    `<div class="gridline" style="bottom:${i * 25}%"><span>${tick(step * i)}</span></div>`).join("");
  const columns = data.map(({label, amounts}) => {
    const tip = label + " · " + amounts.map((amount, i) => series[i] + " " + money(amount)).join(" · ");
    const columns = amounts.map((value, i) => range === "Day" && label !== series[i] ? "" :
      `<span class="bar ${series[i]}" style="height:${value * 25 / step}%"></span>`).join("");
    return `<div tabindex="0" data-tip="${tip}" aria-label="${tip}" class="group">${columns}<small>${label}</small></div>`;
  }).join("");
  $("#bars").innerHTML = `<div class="plot ${range}">${grid}${columns}</div>`;
}

export function pie(rows, kind) {
  $("#break-title").textContent = kind + " breakdown";
  const items = ofType(rows, kind);
  const total = sum(items);
  const grouped = new Map();
  for (const {category, amount} of items) grouped.set(category, (grouped.get(category) || 0) + amount);
  const parts = [...grouped].sort((a, b) => b[1] - a[1]);
  if (parts.length > 6) {
    const tail = parts.splice(5);
    parts.push(["Remaining", tail.reduce((n, part) => n + part[1], 0)]);
  }
  let cursor = 0;
  let circles = "";
  const labels = parts.map(([label, value], i) => {
    const pct = value / total * 100;
    const gap = parts.length === 1 ? 0 : Math.min(.55, pct / 4);
    circles += `<circle cx="100" cy="100" r="84" pathLength="100" stroke="${colors[i]}"
      stroke-dasharray="${pct - gap} ${100 - pct + gap}" stroke-dashoffset="${-cursor}"
      data-tip="${label} · ${money(value)}"/>`;
    cursor += pct;
    return `<div class="key" tabindex="0" data-tip="${label} · ${money(value)}"><i class="dot" style="background:${colors[i]}"></i>
      ${label}<b>${pct < .5 ? "&lt;1" : Math.round(pct)}%</b></div>`;
  }).join("");
  $("#pie").innerHTML = `<div class="ring">
      <svg viewBox="0 0 200 200" fill="none" stroke-width="31" transform="rotate(-90)">
      ${circles || '<circle cx="100" cy="100" r="84" stroke="#edf1ef"/>'}</svg>
      <div><small>Total</small><strong style="font-size:${Math.min(1.45, 10 / money(total).length)}rem">${money(total)}</strong></div>
    </div><div class="legend">${labels || "No entries for this period"}</div>`;
}
