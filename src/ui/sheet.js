import { AA_ORDER, AA_NAMES } from "../scoring/index.js";
import { metrics } from "./grade.js";
import { icon } from "./icons.js";
import { esc, thumb, ring, scoreBadge } from "./components.js";

const STATUS = {
  good: { color: "#10B981", label: "Good" },
  mid:  { color: "#F59E0B", label: "Fair" },
  bad:  { color: "#EF4444", label: "Poor" },
  na:   { color: "#CBD5E1", label: "No data" }
};

/** The full score sheet for one evaluated product. */
export function renderSheet(ev, alternatives) {
  const p = ev.product;
  const r = ev.result;
  const b = ev.band;

  return `
  <div class="sheet-bar">
    <button type="button" class="iconbtn" data-action="close" aria-label="Back">${icon("chevronLeft", 24, 2.2)}</button>
    <span>Score sheet</span>
    <span class="iconbtn-spacer"></span>
  </div>

  <div class="sheet-body">
    <section class="card head">
      <div class="head-id">
        ${thumb(p, b, "lg")}
        <div>
          <div class="head-brand">${esc(p.brand || "Unknown brand")}</div>
          <h2 class="head-name">${esc(p.name || "Unnamed product")}</h2>
          ${p.barcode ? `<div class="head-meta">${esc(p.barcode)}${p.servingSize ? ` · serving ${esc(p.servingSize)}` : ""}</div>` : ""}
        </div>
      </div>
      <div class="head-score">
        ${ring(ev)}
        <div class="head-verdict">
          <div class="verdict" style="color:${b.ink}"><i class="dot dot-lg" style="background:${b.color}"></i>${ev.score == null ? "Not scored" : `${ev.score}/100 — ${b.label}`}</div>
          <div class="verdict-sub">${r.ok ? rangeText(ev) : esc(unscoredText(r))}</div>
          ${r.ok ? `<div class="verdict-sub">Protein Quality Score = PDCAAS × 100</div>` : ""}
        </div>
      </div>
    </section>

    ${pills(ev)}
    ${r.ok ? breakdown(ev) : ""}
    ${alternatives.length ? altCarousel(alternatives) : ""}
    ${r.ok ? details(ev) : ""}
  </div>`;
}

function rangeText({ result: r, range: [lo, hi] }) {
  if (r.sources.length < 2) return "Single protein source, no blend uncertainty";
  if (hi === lo) return hi >= 100 ? "Caps at 100 under every blend assumption" : "Stable under every blend assumption";
  return `Range ${lo}–${hi}, depending on blend proportions`;
}

function unscoredText(r) {
  return r.reason === "no-ingredients"
    ? "This product has no ingredient list in the database yet, so its protein can't be assessed."
    : "None of the ingredients matched a protein source the app knows, so it won't guess.";
}

function pills({ product: p, result: r }) {
  const per100 = p.perServing === false;
  const pill = (label, value, sub) => `
    <div class="pill"><div class="pill-v">${value}</div><div class="pill-l">${label}${sub ? `<small>${sub}</small>` : ""}</div></div>`;
  const usable = r.ok && r.perServing
    ? `<p class="usable">${icon("info", 16)}<span>About <b>${r.perServing.correctedProteinG.toFixed(1)} g</b> of the ${r.perServing.proteinG.toFixed(1)} g is usable protein after quality correction${per100 ? " (per 100 g)" : ""}.</span></p>`
    : "";
  return `
  <section class="pills">
    ${pill("Protein", p.proteinG != null ? `${round1(p.proteinG)} g` : "—", per100 ? "per 100 g" : "")}
    ${pill("Calories", p.calories != null ? Math.round(p.calories) : "—", per100 ? "per 100 g" : "")}
    ${pill("PDCAAS", r.ok ? r.pdcaas.toFixed(2) : "—")}
  </section>
  ${usable}`;
}

function breakdown(ev) {
  const rows = metrics(ev);
  const groups = [
    ["Negatives", rows.filter((m) => m.status === "bad" || m.status === "mid")],
    ["Positives", rows.filter((m) => m.status === "good")],
    ["Not enough data", rows.filter((m) => m.status === "na")]
  ].filter(([, list]) => list.length);

  return groups.map(([title, list]) => `
    <section class="group">
      <h3 class="group-title">${title}</h3>
      <div class="card list">${list.map(metricRow).join("")}</div>
    </section>`).join("");
}

function metricRow(m) {
  const st = STATUS[m.status];
  const tint = { good: "#ECFDF5", mid: "#FFFBEB", bad: "#FEF2F2", na: "#F1F5F9" }[m.status];
  return `
  <div class="metric">
    <button type="button" class="metric-head" data-action="toggle" aria-expanded="false">
      <span class="metric-ico" style="background:${tint};color:${st.color}">${icon(m.icon, 20)}</span>
      <span class="metric-txt">
        <span class="metric-title">${m.title}</span>
        <span class="metric-val">${esc(m.value)}</span>
      </span>
      <i class="dot" style="background:${st.color}" title="${st.label}"></i>
      <span class="chev">${icon("chevronDown", 18)}</span>
    </button>
    <div class="metric-body"><p>${esc(m.detail)}</p></div>
  </div>`;
}

function altCarousel(alts) {
  return `
  <section class="group">
    <h3 class="group-title">Better alternatives</h3>
    <div class="carousel">
      ${alts.map((ev) => `
        <button type="button" class="alt" data-pid="${esc(ev.product.id)}">
          ${thumb(ev.product, ev.band, "lg")}
          <div class="alt-name">${esc(ev.product.name)}</div>
          ${scoreBadge(ev)}
        </button>`).join("")}
    </div>
  </section>`;
}

function details({ result: r }) {
  const bars = AA_ORDER.map((aa) => {
    const ratio = r.ratios[aa];
    const width = Math.min(ratio / 1.5, 1) * 100;
    const low = ratio < 1;
    return `
      <div class="aa-row${aa === r.limiting && r.isLimited ? " aa-lim" : ""}">
        <span class="aa-name">${AA_NAMES[aa]}</span>
        <span class="aa-track"><span class="aa-fill" style="width:${width.toFixed(1)}%;background:${low ? "#EF4444" : "#10B981"}"></span><span class="aa-ref"></span></span>
        <span class="aa-v">${ratio.toFixed(2)}</span>
      </div>`;
  }).join("");

  const sources = r.sources.map((s) => `
    <div class="src">
      <div><b>${esc(s.name)}</b><small>limited by ${AA_NAMES[s.limiting].toLowerCase()}</small></div>
      <div class="src-num"><span>${Math.round(s.share * 100)}%</span><small>PDCAAS ${s.pdcaas.toFixed(2)}</small></div>
    </div>`).join("");

  return `
  <section class="group">
    <details class="card more">
      <summary>${icon("flask", 20)}<span>Under the hood</span><span class="chev">${icon("chevronDown", 18)}</span></summary>
      <h4>Protein sources detected</h4>
      ${sources}
      <p class="fine">Share is estimated from label order, not measured. A blend can beat each of its sources when they are limited by different amino acids.</p>
      <h4>Amino acids vs. reference pattern</h4>
      <div class="aa">${bars}</div>
      <p class="fine">The line marks 1.00, the FAO/WHO 1985 reference pattern. The lowest bar, multiplied by digestibility (${r.digestibility.toFixed(2)}), gives the PDCAAS, capped at 1.00.</p>
      <p class="fine">Amino acid profiles are representative literature values per protein source, not lab data for this product. Treat the score as a grounded estimate within its range.</p>
    </details>
  </section>`;
}

const round1 = (n) => Math.round(n * 10) / 10;
