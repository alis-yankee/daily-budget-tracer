import { bars, pie, summary, icon, money, ofType } from "./charts.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const cardPayment = "Card Payment";
const settlement = "Pay a card bill";
const types = ["Income", "Expense", "Investment", "Settlement"];
const pad = number => String(number).padStart(2, "0");
const isoDate = date => [date.getFullYear(), pad(date.getMonth()+1), pad(date.getDate())].join("-");
const localDate = value => new Date(value + "T12:00:00");
const format = (date, options) => date.toLocaleDateString("en-US", options);
const escapeText = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
let selected = isoDate(new Date());
let range = "Month";
let breakdown = "Expense";
let ledger;
let editing;
let entryType;
let timer;
let saving = false;

function options(selector, items, value) {
  $(selector).replaceChildren(...items.map(text => new Option(text, text)));
  if (items.includes(value)) $(selector).value = value;
}

function activate(selector, active) {
  for (const button of $$(selector + " button")) {
    button.setAttribute("aria-pressed", button.textContent === active);
  }
}

function showError(target, message = "") {
  $(target).textContent = message;
  $(target).hidden = !message;
}

async function api(payload) {
  const response = await fetch("/api/ledger", payload ? {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({...payload, revision: ledger.revision})
  } : {});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function shift(delta) {
  const date = localDate(selected);
  const day = date.getDate();
  if (range === "Day") date.setDate(day + delta);
  else {
    date.setDate(1);
    date.setMonth(date.getMonth() + delta * (range === "Year" ? 12 : 1));
    const last = new Date(date.getFullYear(), date.getMonth()+1, 0).getDate();
    date.setDate(Math.min(last, day));
  }
  return isoDate(date);
}

function getRows(value) {
  const prefix = value.slice(0, {Year:4, Month:7, Day:10}[range]);
  return ledger.entries.filter(item => item.date.startsWith(prefix))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function page() {
  return ["transactions", "investments"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "overview";
}

function render() {
  if (!ledger) return;
  const date = localDate(selected);
  const rows = getRows(selected);
  const prior = getRows(shift(-1));
  const days = new Date(date.getFullYear(), date.getMonth()+1, 0).getDate();
  const investments = page() === "investments";
  const overview = page() === "overview";
  $("h1").textContent = {overview:"Financial overview", investments:"Investments", transactions:"Transactions"}[page()];
  for (const link of $$("nav a")) link.classList.toggle("active", link.hash === "#" + page());
  activate("#range", range);
  $("#pick span").textContent = format(date, {year:"numeric", month:range === "Year" ? undefined : "long",
    day:range === "Day" ? "numeric" : undefined});
  $("#prev").disabled = shift(-1) < "1900-01-01";
  $("#next").disabled = shift(1).length > 10;
  $("#visuals").hidden = page() === "transactions";
  $("#break-filter").hidden = investments;
  $("#insight").hidden = !overview;
  $("#filters").hidden = overview;
  $("#kind").hidden = investments;
  $("#all").hidden = !overview;
  $("#storage").textContent = ledger.preview ? "Preview with sample data · Saved separately from your local ledger" :
    "Saved locally · data/ledger.sqlite3";
  $("#list-title").textContent = overview ? "Recent transactions" : investments ? "Investment history" : "All transactions";
  const scoped = items => investments ? ofType(items, "Investment") : items;
  summary(scoped(rows), scoped(prior), range, days, investments);
  bars(rows, range, days, date.getMonth(), investments);
  pie(rows, investments ? "Investment" : breakdown);
  showRows();
}

const symbols = {
  "Food and Drinks":"Utensils", Clothing:"Shirt", Shopping:"ShoppingBag", "Local Transport":"Bus",
  "Travel Expense":"Plane", "Medical Expense":"Stethoscope", "Parental Cost":"HeartHandshake",
  Utility:"Zap", Entertainment:"Clapperboard", Learning:"GraduationCap", Salary:"BriefcaseBusiness",
  "Business Profit":"Building2", "Card Payment":"CreditCard", Share:"TrendingUp", Housing:"House"
};

function showRows() {
  const overview = page() === "overview";
  const kind = page() === "investments" ? "Investment" : $("#kind").value;
  const query = $("#search").value.trim().toLowerCase();
  const category = $("#categoryFilter").value;
  let rows = getRows(selected);
  if (overview) rows = rows.slice(0, 5);
  else rows = rows.filter(item => {
    const matches = category === "All categories" || item.category === category ||
      (category === cardPayment && item.method === "Credit card");
    return matches && (kind === "All types" || item.type === kind) &&
      [item.description, item.category, item.detail, item.method, item.date, item.type]
        .join(" ").toLowerCase().includes(query);
  });
  const list = rows.map(item => {
    const {type, amount, date, detail, method, description} = item;
    const symbol = symbols[item.category] || (type === "Investment" ? "Coins" : "ReceiptText");
    const sign = type === "Income" ? "+" : type === "Expense" ? "−" : "";
    return `<button class="row" data-id="${item.id}">
      <span class="item"><span class="symbol ${type}">${icon(symbol)}</span><span>${item.category}
      <small>${escapeText(description) || detail || type}</small></span></span>
      <span class="row-date">${format(localDate(date), {day:"numeric", month:"short",year:"numeric"})}</span>
      <span class="method">${[detail,method].filter(Boolean).join(" · ") || (type === "Settlement" ? "Excluded from expenses" : "—")}</span>
      <span class="badge ${type}">${type}</span><strong class="${type}">${sign}${money(amount)}</strong>
      ${icon("Pencil")}</button>`;
  }).join("");
  $("#rows").innerHTML = list || '<p class="empty">No transactions match this view.</p>';
}

function filters() {
  const kind = page() === "investments" ? "Investment" : $("#kind").value;
  const groups = types.includes(kind) ? [kind] : types;
  const items = groups.flatMap(type => Object.keys(ledger.categories[type]));
  if (kind === "Expense") items.push(cardPayment);
  options("#categoryFilter", ["All categories", ...new Set(items)]);
}

function route() {
  if (!ledger) return;
  $("#search").value = "";
  $("#kind").selectedIndex = 0;
  filters();
  render();
  window.scrollTo(0,0);
}

function categoryFields(detail) {
  const viaCard = $("#category").value === cardPayment;
  const isBill = viaCard && $("#card").value === settlement;
  const category = viaCard ? $("#card").value : $("#category").value;
  const details = ledger.categories[entryType][category] || [];
  $("#cardLabel").hidden = !viaCard;
  $("#detailLabel").hidden = !details.length;
  options("#detail", details, detail);
  $("#methodLabel").hidden = viaCard || entryType !== "Expense";
  const isCredit = viaCard || $("#method").value === "Credit card";
  $("#cardNote").hidden = entryType !== "Expense" || !isCredit;
  $("#cardNote").textContent = isBill ? "Bill settlements are recorded separately and excluded from expenses." :
    "Counted once under " + category + ". You can also find it under Card Payment.";
}

function setType(type, item) {
  entryType = type;
  activate("#types", type);
  const categories = Object.keys(ledger.categories[type]);
  if (type === "Expense") categories.push(cardPayment);
  options("#category", categories, item?.category);
  options("#card", [settlement, ...Object.keys(ledger.categories.Expense)]);
  $("#method").value = item?.method || "Cash";
  categoryFields(item?.detail);
}

function openEntry(item) {
  editing = item;
  $("#entry").reset();
  $("#editor h2").textContent = item ? "Edit entry" : "Add entry";
  $("#save").textContent = item ? "Save changes" : "Save entry";
  $("#delete").hidden = !item;
  $("#entryDate").value = item?.date || selected;
  $("#amount").value = item ? item.amount / 100 : "";
  $("#description").value = item?.description || "";
  resetNotice();
  const kind = item?.type || (page() === "investments" ? "Investment" : "Expense");
  setType(kind === "Settlement" ? "Expense" : kind, item);
  $("#editor").showModal();
  $("#amount").focus();
}

function resetNotice() {
  $("#count").textContent = $("#description").value.length + " / 100";
  $("#duplicate").hidden = true;
  showError("#formError");
}

function readEntry() {
  const viaCard = $("#category").value === cardPayment;
  const isBill = viaCard && $("#card").value === settlement;
  const type = isBill ? "Settlement" : entryType;
  const method = viaCard ? "Credit card" : $("#method").value;
  return {
    id: editing?.id || crypto.randomUUID(), date: $("#entryDate").value,
    amount: Math.round($("#amount").valueAsNumber * 100),
    type, category: viaCard && !isBill ? $("#card").value : $("#category").value,
    detail: $("#detail").value, method: type === "Expense" ? method : "",
    description: $("#description").value.trim()
  };
}

async function persist(payload) {
  if (saving) return;
  saving = true;
  $("#save").disabled = $("#delete").disabled = true;
  try {
    ledger = await api(payload);
    if (payload.entry) {
      selected = payload.entry.date;
      if (page() === "investments" && payload.entry.type !== "Investment") location.hash = "transactions";
      $("#kind").selectedIndex = 0;
      $("#search").value = "";
      filters();
    }
    $("#editor").close();
    render();
    $("#toast").textContent = payload.entry ? "Entry saved" : "Entry deleted";
    $("#toast").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => $("#toast").hidden = true, 2400);
  } catch (error) {
    showError("#formError", error.message || "Unable to save. Check that the server is running.");
  } finally {
    saving = false;
    $("#save").disabled = $("#delete").disabled = false;
  }
}

function submit(event) {
  event.preventDefault();
  const entry = readEntry();
  const duplicate = ledger.entries.find(row => entry.id !== row.id &&
    ["date", "amount", "category", "detail", "type"].every(key => row[key] === entry[key]) &&
    [entry.method, row.method].includes("Credit card"));
  if (duplicate) {
    const warning = $("#duplicate");
    warning.hidden = false;
    warning.innerHTML = `A matching ${entry.detail || entry.category} purchase already exists on this date
      (${money(entry.amount)}, ${duplicate.method}). Open it to update the payment method.
      <div><button type="button">Open existing</button><button type="button">Save as separate purchase</button></div>`;
    warning.querySelector("button").onclick = () => openEntry(duplicate);
    warning.querySelector("button:last-child").onclick = () => persist({action:"save", entry});
    return;
  }
  persist({action:"save", entry});
}

function tooltip(event) {
  const target = event.target.closest("[data-tip]");
  $("#tooltip").hidden = !target;
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const tip = $("#tooltip");
  tip.textContent = target.dataset.tip;
  const x = event.clientX || rect.left + rect.width/2;
  const y = event.clientY || rect.top;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x - tip.offsetWidth/2)) + "px";
  tip.style.top = Math.max(8, y - tip.offsetHeight - 12) + "px";
}

$$("[data-icon]").forEach(node => node.outerHTML = icon(node.dataset.icon));
options("#kind", ["All types", ...types]);
window.addEventListener("hashchange", route);
$("#search").oninput = $("#categoryFilter").onchange = showRows;
$("#kind").onchange = () => { filters(); showRows(); };
$("#rows").onclick = event => {
  const id = event.target.closest("[data-id]")?.dataset.id;
  if (id) openEntry(ledger.entries.find(item => item.id === id));
};
$("#add").onclick = () => openEntry();
$("#entry").onsubmit = submit;
$("#entry").oninput = resetNotice;
$("#delete").onclick = () => {
  if (confirm("Delete this entry permanently?")) persist({action:"delete", id:editing.id});
};
$("#category").onchange = $("#card").onchange = $("#method").onchange = event =>
  categoryFields(event.target.id === "method" ? $("#detail").value : "");
for (const button of $$("#types button")) button.onclick = () => {
  resetNotice();
  if (entryType !== button.textContent) setType(button.textContent);
};
for (const button of $$("[data-close]")) button.onclick = () => button.closest("dialog").close();
for (const button of $$("#range button")) button.onclick = () => {
  range = button.textContent;
  render();
};
$("#prev").onclick = () => { selected = shift(-1); render(); };
$("#next").onclick = () => { selected = shift(1); render(); };
$("#pick").onclick = () => {
  $("#datePick").value = selected;
  $("#calendar").showModal();
};
$("#choose").onsubmit = event => {
  event.preventDefault();
  selected = $("#datePick").value;
  $("#calendar").close();
  render();
};
$("#today").onclick = () => {
  $("#datePick").value = isoDate(new Date());
  $("#choose").requestSubmit();
};
document.addEventListener("click", event => {
  $("#menu").hidden = !event.target.closest("#break-filter") || !$("#menu").hidden;
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") $("#menu").hidden = true;
});
for (const button of $$("#menu button")) button.onclick = () => {
  breakdown = button.textContent;
  render();
};
document.addEventListener("pointermove", tooltip);
document.addEventListener("focusin", tooltip);
document.addEventListener("focusout", () => $("#tooltip").hidden = true);
window.addEventListener("scroll", () => $("#tooltip").hidden = true);
async function load() {
  try {
    ledger = await api();
    $("#add").disabled = false;
    showError("#error");
    route();
  } catch (error) {
    showError("#error", "Cannot open the ledger. Start the server and reload. " + error.message);
  }
}
load();
