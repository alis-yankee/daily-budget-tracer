import { bars, pie, summary, icon, money } from "./charts.js";
import { balanceFor, investmentSource, ofType, periodPrefix, sum } from "./ledger.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const cardPayment = "Card Payment";
const settlement = "Pay a card bill";
const types = ["Income", "Expense", "Investment", "Settlement", "Adjustment"];
const pad = number => String(number).padStart(2, "0");
const isoDate = date => [date.getFullYear(), pad(date.getMonth()+1), pad(date.getDate())].join("-");
const localDate = value => new Date(value + "T12:00:00");
const reverseDate = value => value.split("-").reverse().join("-");
const escapeText = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
let selected = isoDate(new Date());
let range = "Month";
let cashRange = "Month";
let cashDate;
let breakdown = "Expense";
let ledger;
let editing;
let entryType;
let timer;
let saving = false;

// Text fields keep a consistent date order across regional browser settings.
// The native calendar and the ledger both use ISO dates.
function setDate(input, value) {
  input.value = reverseDate(value);
  input.setCustomValidity("");
  input.parentElement.querySelector("input[type=date]").value = value;
}

for (const field of $$(".date-field")) {
  const input = field.querySelector("input[id]");
  const calendar = field.querySelector("input[type=date]");
  input.oninput = () => {
    if (/^\d{8}$/.test(input.value)) {
      input.value = input.value.replace(/^(\d{2})(\d{2})(\d{4})$/, "$1-$2-$3");
    }
    const iso = reverseDate(input.value);
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= calendar.min &&
      iso <= calendar.max && isoDate(localDate(iso)) === iso;
    input.setCustomValidity(valid ? "" : "Enter a valid date in DD-MM-YYYY format, from 1900 onwards.");
    calendar.value = valid ? iso : "";
  };
  calendar.onchange = () => setDate(input, calendar.value);
}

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
  const prefix = periodPrefix(value, range);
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
  const prior = range === "All time" ? [] : getRows(shift(-1));
  const days = new Date(date.getFullYear(), date.getMonth()+1, 0).getDate();
  const investments = page() === "investments";
  const overview = page() === "overview";
  $("h1").textContent = {overview:"Financial overview", investments:"Investments", transactions:"Transactions"}[page()];
  for (const link of $$("nav a")) link.classList.toggle("active", link.hash === "#" + page());
  $("#allTime").hidden = !investments;
  $("#add span").textContent = investments ? "Add investment" : "Add entry";
  activate("#range", range);
  $(".date-nav").hidden = range === "All time";
  $("#pick span").textContent = range === "Day" ? reverseDate(selected) :
    date.toLocaleDateString("en-GB", {year:"numeric", month:range === "Year" ? undefined : "long"});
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
  const allInvestments = ofType(ledger.entries, "Investment");
  const scoped = items => investments ? ofType(items, "Investment") : items;
  const categories = investments ? Object.keys(ledger.categories.Investment) : null;
  const balance = investments ? null : balanceFor(ledger.entries, selected, range);
  summary(scoped(rows), scoped(prior), range, days, categories, balance, sum(allInvestments));
  if (balance) $("#opening").onclick = () => openBalance(balance);
  bars(rows, range, days, date.getMonth(), categories);
  if (!investments && breakdown === "Investment") {
    pie(allInvestments, "Investment");
    $("#break-title").textContent = "Investments · All time";
  } else {
    pie(rows, investments ? "Investment" : breakdown);
  }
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
      [item.description, item.category, item.detail, item.method, item.date, reverseDate(item.date), item.type,
        item.type === "Investment" ? investmentSource(item) : ""]
        .join(" ").toLowerCase().includes(query);
  });
  const list = rows.map(item => {
    const {type, amount, date, detail, method, description} = item;
    const symbol = symbols[item.category] || (type === "Investment" ? "Coins" : "ReceiptText");
    const source = type === "Investment" ? investmentSource(item) : "";
    const sign = type === "Income" || (type === "Adjustment" && amount > 0) ? "+" : type === "Expense" ? "−" : "";
    return `<button class="row" data-id="${item.id}">
      <span class="item"><span class="symbol ${type}">${icon(symbol)}</span><span>${item.category}
      <small>${[source, escapeText(description) || detail].filter(Boolean).join(" · ") || type}</small></span></span>
      <span class="row-date">${reverseDate(date)}</span>
      <span class="method">${[detail,method].filter(Boolean).join(" · ") || (type === "Settlement" ? "Excluded from expenses" : "—")}</span>
      <span class="badge ${type}">${type}</span><strong class="${type}">${sign}${money(amount)}</strong>
      ${icon("Pencil")}</button>`;
  }).join("");
  $("#rows").innerHTML = list || '<p class="empty">No transactions match this view.</p>';
}

function filters() {
  const kind = page() === "investments" ? "Investment" : $("#kind").value;
  const groups = types.includes(kind) ? [kind] : types;
  const items = groups.flatMap(type => type === "Adjustment" ? ["Opening balance"] : Object.keys(ledger.categories[type]));
  if (kind === "Expense") items.push(cardPayment);
  options("#categoryFilter", ["All categories", ...new Set(items)]);
}

function route() {
  if (!ledger) return;
  if (page() === "investments") {
    cashDate = selected;
  } else if (cashDate) {
    selected = cashDate;
    cashDate = null;
  }
  range = page() === "investments" ? "All time" : cashRange;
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

function explainFunding() {
  $("#fundingNote").textContent = $("#funding").value === "balance"
    ? "Deducts this amount from available cash on the investment date."
    : "Records an existing holding without deducting cash.";
}

function setType(type, item) {
  entryType = type;
  $("#fundingLabel").hidden = type !== "Investment";
  if (type === "Investment") {
    $("#funding").value = editing?.type === "Investment" ? editing.funding ?? "initial" : "balance";
    explainFunding();
  }
  $("#saveNew").hidden = !editing || type !== "Investment";
  activate("#types", type);
  const categories = Object.keys(ledger.categories[type]);
  if (type === "Expense") categories.push(cardPayment);
  options("#category", categories, item?.category);
  options("#card", [settlement, ...Object.keys(ledger.categories.Expense)]);
  $("#method").value = item?.method || "Cash";
  categoryFields(item?.detail);
}

function openEntry(item) {
  if (item?.type === "Adjustment") {
    openBalance(balanceFor(ledger.entries, item.date, "Day"));
    return;
  }
  editing = item;
  $("#entry").reset();
  $("#editor h2").textContent = item ? "Edit entry" : "Add entry";
  $("#save").textContent = item ? "Save changes" : "Save entry";
  $("#delete").hidden = !item;
  const defaultDate = range === "All time" ? isoDate(new Date()) : selected;
  setDate($("#entryDate"), item?.date || defaultDate);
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
    date: reverseDate($("#entryDate").value),
    amount: Math.round($("#amount").valueAsNumber * 100),
    type, category: viaCard && !isBill ? $("#card").value : $("#category").value,
    ...(type === "Investment" ? {funding: $("#funding").value} : {}),
    detail: $("#detail").value, method: type === "Expense" ? method : "",
    description: $("#description").value.trim()
  };
}

function openBalance({start, carried, correction, opening}) {
  const dialog = $("#balanceDialog");
  const input = $("#openingAmount");
  $("#carryInfo").textContent = `Carried into ${reverseDate(start)}: ${money(carried)}`;
  input.value = (opening / 100).toFixed(2);
  showError("#balanceError");
  $("#resetBalance").hidden = !correction;
  $("#resetBalance").onclick = () => persist({action: "delete", id: correction.id}, dialog);
  $("#balanceForm").onsubmit = event => {
    event.preventDefault();
    const amount = Math.round(input.valueAsNumber * 100) - carried;
    if (!amount) {
      if (correction) $("#resetBalance").click();
      else dialog.close();
      return;
    }
    const entry = {
      date: start, type: "Adjustment", amount, category: "Opening balance",
      detail: "", method: "", description: "Manual correction"
    };
    if (correction) entry.id = correction.id;
    persist({action: correction ? "update" : "create", entry}, dialog);
  };
  dialog.showModal();
  input.select();
}

async function persist(payload, dialog = $("#editor")) {
  if (saving) return;
  saving = true;
  const controls = dialog.querySelectorAll("button");
  controls.forEach(button => button.disabled = true);
  try {
    ledger = await api(payload);
    if (payload.entry && dialog === $("#editor")) {
      selected = payload.entry.date;
      if (page() === "investments" && payload.entry.type !== "Investment") {
        cashDate = selected;
        location.hash = "transactions";
      }
      $("#kind").selectedIndex = 0;
      $("#search").value = "";
      filters();
    }
    dialog.close();
    render();
    $("#toast").textContent = payload.entry ? "Entry saved" : "Entry deleted";
    $("#toast").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => $("#toast").hidden = true, 2400);
  } catch (error) {
    showError(dialog === $("#editor") ? "#formError" : "#balanceError",
      error.message || "Unable to save. Check that the server is running.");
  } finally {
    saving = false;
    controls.forEach(button => button.disabled = false);
  }
}

function submit(event) {
  event.preventDefault();
  const entry = readEntry();
  const update = editing && event.submitter !== $("#saveNew");
  if (update) entry.id = editing.id;
  const payload = {action: update ? "update" : "create", entry};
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
    warning.querySelector("button:last-child").onclick = () => persist(payload);
    return;
  }
  persist(payload);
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
$("#funding").onchange = explainFunding;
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
  if (page() !== "investments") cashRange = range;
  render();
};
$("#prev").onclick = () => { selected = shift(-1); render(); };
$("#next").onclick = () => { selected = shift(1); render(); };
$("#pick").onclick = () => {
  setDate($("#datePick"), selected);
  $("#calendar").showModal();
};
$("#choose").onsubmit = event => {
  event.preventDefault();
  selected = reverseDate($("#datePick").value);
  $("#calendar").close();
  render();
};
$("#today").onclick = () => {
  setDate($("#datePick"), isoDate(new Date()));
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
