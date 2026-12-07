import { lookupProduct, searchProducts } from "./api/index.js";
import { startScanner, decodeFromFile, cameraSupported } from "./scanner.js";
import { SAMPLE_PRODUCTS } from "./products.js";
import { getHistory, addToHistory, clearHistory } from "./store.js";
import { evaluate, densityOf } from "./ui/grade.js";
import { renderLearn } from "./ui/learn.js";
import { renderSheet } from "./ui/sheet.js";
import { productRow, emptyState, esc } from "./ui/components.js";
import { icon } from "./ui/icons.js";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

/* ---------- product registry ---------- */

// Every product the UI can open, by id: samples, history and search results.
const registry = new Map();
const remember = (p) => { registry.set(p.id, p); return p; };
SAMPLE_PRODUCTS.forEach(remember);
getHistory().forEach(remember);

const fromOff = (p) => remember({ ...p, id: `off:${p.barcode}` });

/** Samples plus history, scored and ranked. Feeds Top Picks and alternatives. */
function rankedKnown() {
  const ids = new Set([...SAMPLE_PRODUCTS.map((p) => p.id), ...getHistory().map((p) => p.id)]);
  return [...ids]
    .map((id) => evaluate(registry.get(id)))
    .filter((ev) => ev.score != null)
    .sort((a, b) => b.score - a.score
      || (densityOf(b.product)?.pct ?? 0) - (densityOf(a.product)?.pct ?? 0)
      || a.product.name.localeCompare(b.product.name));
}

function alternativesFor(ev) {
  if (ev.score != null && ev.score >= 70) return [];
  return rankedKnown()
    .filter((alt) => alt.product.id !== ev.product.id && alt.score >= 75 && alt.score > (ev.score ?? -1))
    .slice(0, 6);
}

/* ---------- tabs ---------- */

let currentTab = "home";

function showTab(name) {
  currentTab = name;
  $$(".view").forEach((v) => v.classList.toggle("active", v.dataset.view === name));
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  if (name === "history") renderHistory();
  if (name === "picks") renderPicks();
  if (name === "learn" && !$("#learnList").innerHTML) $("#learnList").innerHTML = renderLearn();
  window.scrollTo({ top: 0 });
}

/* ---------- screens ---------- */

function renderQuickList() {
  $("#quickList").innerHTML = SAMPLE_PRODUCTS
    .map((p) => productRow(evaluate(p), { sub: p.blurb }))
    .join("");
}

function renderHistory() {
  const list = getHistory();
  $("#clearHistory").hidden = !list.length;
  $("#historyList").innerHTML = list.length
    ? `<div class="card list">${list.map((p) =>
        productRow(evaluate(registry.get(p.id) || remember(p)), { sub: `${p.brand || "Unknown brand"} · ${timeAgo(p.viewedAt)}` })
      ).join("")}</div>`
    : emptyState("clock", "No products yet", "Products you scan, search or open show up here so you can compare them later.");
}

function renderPicks() {
  const ranked = rankedKnown().slice(0, 10);
  $("#picksList").innerHTML = `<div class="card list">${ranked.map((ev, i) =>
    productRow(ev, { rank: i + 1, sub: pickReason(ev) })
  ).join("")}</div>`;
}

function pickReason({ result: r }) {
  const bits = [r.isLimited ? "Incomplete" : "Complete"];
  if (r.perServing) bits.push(`${r.perServing.leucineG.toFixed(1)} g leucine`);
  if (r.hasCollagen) bits.push("collagen padded");
  return bits.join(" · ");
}

/* ---------- score sheet ---------- */

const sheet = $("#sheet");

function openProduct(id) {
  const product = registry.get(id);
  if (!product) return;
  addToHistory(product);
  const ev = evaluate(product);

  sheet.innerHTML = renderSheet(ev, alternativesFor(ev));
  sheet.scrollTop = 0;
  if (!sheet.classList.contains("open")) {
    history.pushState({ sheet: true }, "");
    sheet.classList.add("open");
    sheet.setAttribute("aria-hidden", "false");
    document.body.classList.add("locked");
  }
  animateRing();
  if (currentTab === "history") renderHistory();
}

function closeSheet() {
  sheet.classList.remove("open");
  sheet.setAttribute("aria-hidden", "true");
  document.body.classList.remove("locked");
  if (currentTab === "history") renderHistory();
  if (currentTab === "picks") renderPicks();
}

function animateRing() {
  const arcs = [...sheet.querySelectorAll(".ring-arc")];
  // Two frames so the starting dashoffset is painted before it transitions.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    arcs.forEach((arc) => { arc.style.strokeDashoffset = arc.dataset.target; });
  }));
  for (const num of sheet.querySelectorAll("[data-count]")) {
    const target = Number(num.dataset.count);
    if (num.dataset.count === "" || !Number.isFinite(target)) continue;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / 900, 1);
      num.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

/** Switch the score sheet's section tabs, keeping the tab bar in view. */
function showSheetTab(name) {
  sheet.querySelectorAll(".seg-btn").forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
  });
  sheet.querySelectorAll(".panel").forEach((p) => { p.hidden = p.dataset.panel !== name; });
  const seg = sheet.querySelector(".seg");
  const barHeight = sheet.querySelector(".sheet-bar").offsetHeight;
  if (seg && sheet.scrollTop > seg.offsetTop - barHeight) sheet.scrollTop = seg.offsetTop - barHeight;
}

/** Close the sheet and open one Learn article. */
function openLearn(topic) {
  if (sheet.classList.contains("open")) history.back();
  showTab("learn");
  const article = document.getElementById(`learn-${topic}`);
  if (!article) return;
  article.open = true;
  requestAnimationFrame(() => article.scrollIntoView({ behavior: "smooth", block: "start" }));
}

sheet.addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]");
  if (action?.dataset.action === "close") return history.back();
  if (action?.dataset.action === "tab") return showSheetTab(action.dataset.tab);
  if (action?.dataset.action === "learn") return openLearn(action.dataset.topic);
  if (action?.dataset.action === "toggle") {
    const open = action.getAttribute("aria-expanded") !== "true";
    action.setAttribute("aria-expanded", String(open));
    action.parentElement.classList.toggle("open", open);
    return;
  }
  const alt = event.target.closest("[data-pid]");
  if (alt) openProduct(alt.dataset.pid);
});

window.addEventListener("popstate", () => {
  if (sheet.classList.contains("open")) closeSheet();
});

/* ---------- search ---------- */

let searchAbort = null;

function renderLocalMatches(query) {
  const q = query.toLowerCase();
  const local = [...new Map([...SAMPLE_PRODUCTS, ...getHistory()].map((p) => [p.id, p])).values()]
    .filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(q));
  return local.length
    ? `<div class="card list">${local.map((p) => productRow(evaluate(registry.get(p.id) || p))).join("")}</div>`
    : "";
}

function showSearch(query, bodyHtml) {
  const box = $("#searchResults");
  box.hidden = false;
  $("#homeFeed").hidden = true;
  box.innerHTML = `
    <div class="group-head">
      <h3 class="group-title">Results for “${esc(query)}”</h3>
    </div>
    ${renderLocalMatches(query)}
    ${bodyHtml}`;
}

function resetSearch() {
  searchAbort?.abort();
  $("#searchInput").value = "";
  $("#searchClear").hidden = true;
  $("#searchResults").hidden = true;
  $("#searchResults").innerHTML = "";
  $("#homeFeed").hidden = false;
}

async function runSearch(query) {
  searchAbort?.abort();
  searchAbort = new AbortController();
  showSearch(query, `<div class="loading"><span class="spin"></span>Searching Open Food Facts…</div>`);
  try {
    const results = await searchProducts(query, { signal: searchAbort.signal });
    const rows = results.map((p) => productRow(evaluate(fromOff(p))));
    showSearch(query, rows.length
      ? `<h3 class="group-title sub-title">From Open Food Facts</h3><div class="card list">${rows.join("")}</div>`
      : emptyState("search", "Nothing found", "Try a brand name, or scan the barcode instead."));
  } catch (error) {
    if (error.name === "AbortError") return;
    showSearch(query, emptyState("search", "Search is unavailable", "Open Food Facts didn't respond. Check your connection, or scan the barcode instead."));
  }
}

$("#searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const query = $("#searchInput").value.trim();
  $("#searchInput").blur();
  if (query) runSearch(query);
});

$("#searchInput").addEventListener("input", (event) => {
  const query = event.target.value.trim();
  $("#searchClear").hidden = !query;
  if (!query) return resetSearch();
  searchAbort?.abort();
  showSearch(query, `<p class="hint-line">Press search to look through Open Food Facts.</p>`);
});

$("#searchClear").addEventListener("click", resetSearch);

/* ---------- scanning ---------- */

const scannerEl = $("#scanner");
let scanner = null;
let lookingUp = false;

const setScanStatus = (html) => { $("#scanStatus").innerHTML = html; };

async function openScanner() {
  scannerEl.classList.add("open");
  scannerEl.setAttribute("aria-hidden", "false");
  scannerEl.classList.remove("live");
  document.body.classList.add("locked");

  if (!cameraSupported()) {
    return setScanStatus("This browser won't open the camera here. On a phone the page must be served over HTTPS. Upload a photo of the barcode instead.");
  }
  setScanStatus("Starting camera…");
  try {
    scanner = await startScanner(
      $("#video"),
      (code) => handleBarcode(code),
      (error) => console.warn("scanner:", error)
    );
    if (!scannerEl.classList.contains("open")) return stopCamera();
    scannerEl.classList.add("live");
    setScanStatus("Point the camera at a barcode");
  } catch (error) {
    setScanStatus(`Couldn't start the camera (${esc(error.message)}). Upload a photo of the barcode instead.`);
  }
}

function stopCamera() {
  if (scanner) { scanner.stop(); scanner = null; }
  scannerEl.classList.remove("live");
}

function closeScanner() {
  stopCamera();
  scannerEl.classList.remove("open");
  scannerEl.setAttribute("aria-hidden", "true");
  if (!sheet.classList.contains("open")) document.body.classList.remove("locked");
}

async function handleBarcode(barcode) {
  if (lookingUp) return;
  lookingUp = true;
  stopCamera();
  if (!scannerEl.classList.contains("open")) openScannerShell();
  setScanStatus(`<span class="spin"></span>Found ${esc(barcode)}. Looking it up…`);
  try {
    const product = await lookupProduct(barcode);
    closeScanner();
    if (!product) return toast(`Barcode ${barcode} isn't in Open Food Facts yet.`);
    openProduct(fromOff(product).id);
  } catch (error) {
    closeScanner();
    toast(`Lookup failed: ${error.message}`);
  } finally {
    lookingUp = false;
  }
}

function openScannerShell() {
  scannerEl.classList.add("open");
  scannerEl.setAttribute("aria-hidden", "false");
  document.body.classList.add("locked");
}

$("#photoInput").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  stopCamera();
  openScannerShell();
  setScanStatus(`<span class="spin"></span>Reading the barcode…`);
  try {
    const code = await decodeFromFile(file);
    await handleBarcode(code);
  } catch {
    setScanStatus("Couldn't find a barcode in that photo. Fill the frame with the barcode, straight on, in even light.");
  }
});

// Runs the scan animation, then opens a random sample. Handy on a desktop
// without a camera, and clearly labelled as a demo.
$("#demoScan").addEventListener("click", () => {
  stopCamera();
  setScanStatus(`<span class="spin"></span>Demo scan…`);
  scannerEl.classList.add("demo");
  setTimeout(() => {
    scannerEl.classList.remove("demo");
    closeScanner();
    const pick = SAMPLE_PRODUCTS[Math.floor(Math.random() * SAMPLE_PRODUCTS.length)];
    openProduct(pick.id);
  }, 1400);
});

$("#scannerClose").addEventListener("click", closeScanner);
$("#heroScan").addEventListener("click", openScanner);

/* ---------- navigation and lists ---------- */

$("#fab").addEventListener("click", openScanner);
$$(".tab").forEach((t) => t.addEventListener("click", () => showTab(t.dataset.tab)));

document.querySelector(".app").addEventListener("click", (event) => {
  if (event.target.closest("#sheet")) return;
  const row = event.target.closest(".prow[data-pid]");
  if (row) openProduct(row.dataset.pid);
});

$("#clearHistory").addEventListener("click", () => {
  clearHistory();
  renderHistory();
  toast("History cleared");
});

/* ---------- helpers ---------- */

let toastTimer;
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3500);
}

function timeAgo(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

// Fill static icon slots in the HTML.
$$("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon); });

window.addEventListener("pagehide", stopCamera);
renderQuickList();
showTab({ "#history": "history", "#picks": "picks", "#learn": "learn" }[location.hash] || "home");

// Deep link to a sample's score sheet, optionally on one tab, e.g.
// #product=sample:collagen or #product=sample:collagen/protein
const [, linked = "", linkedTab] = decodeURIComponent(location.hash).match(/^#product=([^/]+)(?:\/(\w+))?$/) || [];
if (registry.has(linked)) {
  openProduct(linked);
  if (linkedTab) showSheetTab(linkedTab);
}
