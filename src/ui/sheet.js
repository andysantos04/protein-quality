import { AA_ORDER, AA_NAMES, LEUCINE_THRESHOLD_G } from "../scoring/index.js";
import { metrics, densityOf, verdictLine, bandFor } from "./grade.js";
import { SOURCE_INFO } from "./sourceInfo.js";
import { icon } from "./icons.js";
import { esc, thumb, ring, scoreBadge } from "./components.js";

const STATUS = {
  good: { color: "#10B981", tint: "#ECFDF5", label: "Good" },
  mid:  { color: "#F59E0B", tint: "#FFFBEB", label: "Fair" },
  bad:  { color: "#EF4444", tint: "#FEF2F2", label: "Poor" },
  na:   { color: "#CBD5E1", tint: "#F1F5F9", label: "No data" }
};

// Which Learn article explains each breakdown row.
const LEARN_FOR = { aa: "complete", leu: "leucine", density: "quantity", filler: "collagen" };

const TABS = [
  ["overview", "Overview"],
  ["protein", "Protein"],
  ["amino", "Amino acids"],
  ["ingredients", "Ingredients"]
];

/** The full score sheet for one evaluated product. */
export function renderSheet(ev, alternatives) {
  const p = ev.product;
  const r = ev.result;
  const density = densityOf(p);
  // Protein and amino acid tabs need a score to say anything.
  const tabs = r.ok ? TABS : TABS.filter(([key]) => key === "overview" || key === "ingredients");

  return `
  <div class="sheet-bar">
    <button type="button" class="iconbtn" data-action="close" aria-label="Back">${icon("chevronLeft", 24, 2.2)}</button>
    <span>Score sheet</span>
    <span class="iconbtn-spacer"></span>
  </div>

  <div class="sheet-body">
    ${head(ev, density)}

    <nav class="seg" role="tablist" aria-label="Product details">
      ${tabs.map(([key, label], i) => `
        <button type="button" role="tab" class="seg-btn${i === 0 ? " active" : ""}" data-action="tab" data-tab="${key}"
          aria-selected="${i === 0}">${label}</button>`).join("")}
    </nav>

    <div class="panel" data-panel="overview">${overview(ev, density, alternatives)}</div>
    ${r.ok ? `<div class="panel" data-panel="protein" hidden>${proteinPanel(ev)}</div>` : ""}
    ${r.ok ? `<div class="panel" data-panel="amino" hidden>${aminoPanel(ev)}</div>` : ""}
    <div class="panel" data-panel="ingredients" hidden>${ingredientsPanel(ev)}</div>
  </div>`;
}

/* ---------- header: identity, two headline scores, verdict ---------- */

function head(ev, density) {
  const p = ev.product;
  const r = ev.result;
  const b = ev.band;
  const verdict = verdictLine(ev, density);

  return `
  <section class="card head">
    <div class="head-id">
      ${thumb(p, b, "lg")}
      <div>
        <div class="head-brand">${esc(p.brand || "Unknown brand")}</div>
        <h2 class="head-name">${esc(p.name || "Unnamed product")}</h2>
        ${p.barcode ? `<div class="head-meta">${esc(p.barcode)}${p.servingSize ? ` · serving ${esc(p.servingSize)}` : ""}</div>` : ""}
      </div>
    </div>

    <div class="scores">
      <div class="score-card">
        ${ring({ value: ev.score, color: b.color, range: ev.range, size: 112 })}
        <div class="score-name">Protein quality</div>
        <div class="score-label" style="color:${b.ink}"><i class="dot" style="background:${b.color}"></i>${b.label}</div>
      </div>
      <div class="score-card">
        ${density
          ? ring({ value: density.pct, color: density.color, suffix: "% cal", size: 112 })
          : ring({ value: null, color: "#CBD5E1", suffix: "no data", size: 112 })}
        <div class="score-name">Protein density</div>
        <div class="score-label" style="color:${density ? density.ink : "#475569"}">
          <i class="dot" style="background:${density ? density.color : "#CBD5E1"}"></i>${density ? density.label : "Unknown"}
        </div>
      </div>
    </div>

    <p class="verdict-line">${esc(verdict || unscoredText(r))}</p>
    <div class="head-foot">
      ${r.ok ? `<span>${rangeText(ev)}</span>` : ""}
      <button type="button" class="linkish" data-action="learn" data-topic="score">How is this scored?</button>
    </div>
  </section>`;
}

function rangeText({ result: r, range: [lo, hi] }) {
  if (r.sources.length < 2) return "Single protein source";
  if (hi === lo) return "Same under every blend estimate";
  return `Quality range ${lo}–${hi}`;
}

function unscoredText(r) {
  return r.reason === "no-ingredients"
    ? "This product has no ingredient list in the database yet, so its protein quality can't be assessed."
    : "None of the ingredients matched a protein source the app knows, so it won't guess.";
}

/* ---------- Overview tab ---------- */

function overview(ev, density, alternatives) {
  const p = ev.product;
  const r = ev.result;
  const per100 = p.perServing === false;
  const unit = per100 ? "per 100 g" : "per serving";
  const pill = (label, value) => `
    <div class="pill"><div class="pill-v">${value}</div><div class="pill-l">${label}</div></div>`;
  const usable = r.ok && r.perServing ? `${r.perServing.correctedProteinG.toFixed(1)} g` : "—";

  return `
  <section class="pills">
    ${pill("Protein", p.proteinG != null ? `${round1(p.proteinG)} g` : "—")}
    ${pill("Usable protein", usable)}
    ${pill("Calories", p.calories != null ? Math.round(p.calories) : "—")}
  </section>
  <p class="pills-note">${unit === "per 100 g" ? "Figures are per 100 g; the database has no serving size." : "Figures are per serving."}
    ${r.ok && r.perServing ? "Usable protein is the label figure adjusted for quality." : ""}</p>

  ${r.ok ? breakdown(ev) : ""}

  ${r.ok ? `<button type="button" class="next-btn" data-action="tab" data-tab="protein">
      ${icon("dna", 20)}<span>See where the protein comes from</span>${icon("chevronRight", 18)}
    </button>` : ""}

  ${alternatives.length ? altCarousel(alternatives) : ""}`;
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
  return `
  <div class="metric">
    <button type="button" class="metric-head" data-action="toggle" aria-expanded="false">
      <span class="metric-ico" style="background:${st.tint};color:${st.color}">${icon(m.icon, 20)}</span>
      <span class="metric-txt">
        <span class="metric-title">${m.title}</span>
        <span class="metric-val">${esc(m.value)}</span>
      </span>
      <i class="dot" style="background:${st.color}" title="${st.label}"></i>
      <span class="chev">${icon("chevronDown", 18)}</span>
    </button>
    <div class="metric-body"><div>
      <p>${esc(m.detail)}</p>
      ${LEARN_FOR[m.key] ? `<button type="button" class="linkish" data-action="learn" data-topic="${LEARN_FOR[m.key]}">Learn more</button>` : ""}
    </div></div>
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

/* ---------- Protein tab ---------- */

function proteinPanel(ev) {
  const p = ev.product;
  const r = ev.result;
  const s = r.perServing;
  const per100 = p.perServing === false;

  const bar = (fraction, color) =>
    `<span class="bar"><span style="width:${Math.max(0, Math.min(fraction, 1)) * 100}%;background:${color}"></span></span>`;

  const summary = s ? `
    <section class="card facts">
      <div class="fact">
        <div class="fact-row"><span>Protein on the label</span><b>${s.proteinG.toFixed(1)} g</b></div>
      </div>
      <div class="fact">
        <div class="fact-row"><span>Usable after quality correction</span><b>${s.correctedProteinG.toFixed(1)} g</b></div>
        ${bar(s.correctedProteinG / s.proteinG, ev.band.color)}
        <p class="fact-note">Label grams × protein quality (${r.pdcaas.toFixed(2)}). This is the figure the FDA uses for the protein %DV.</p>
      </div>
      <div class="fact">
        <div class="fact-row"><span>Leucine</span><b>${s.leucineG.toFixed(1)} g <small>of ~${LEUCINE_THRESHOLD_G} g</small></b></div>
        ${bar(s.leucineG / LEUCINE_THRESHOLD_G, s.meetsLeucineThreshold ? "#10B981" : "#F59E0B")}
        <p class="fact-note">About ${LEUCINE_THRESHOLD_G} to 3 g in one serving is the dose usually cited for fully switching on muscle building.</p>
      </div>
      <div class="fact">
        <div class="fact-row"><span>Lysine</span><b>${s.lysineG.toFixed(1)} g</b></div>
      </div>
      ${per100 ? `<p class="fact-note">These are per 100 g; the database has no serving size for this product.</p>` : ""}
    </section>` : `
    <section class="card facts"><p class="fact-note">The database has no protein figure for this product, so grams can't be worked out. The quality of the protein is still shown below.</p></section>`;

  const cards = r.sources.map((src) => sourceCard(src, s)).join("");

  const flags = [];
  if (r.spikeAgents.length) {
    flags.push(`<div class="callout callout-bad">${icon("shield", 20)}<div><b>Free amino acids added: ${esc(r.spikeAgents.join(", "))}</b>
      <p>They carry nitrogen, so they raise the protein number on the label without adding usable protein.</p></div></div>`);
  }
  if (r.addedAminoAcids.length) {
    flags.push(`<div class="callout callout-mid">${icon("info", 20)}<div><b>Single amino acids added: ${esc(r.addedAminoAcids.join(", "))}</b>
      <p>Often legitimate fortification, but part of the label protein is then free amino acids rather than whole protein.</p></div></div>`);
  }

  return `
  ${summary}
  ${flags.join("")}
  <section class="group">
    <h3 class="group-title">Where the protein comes from</h3>
    ${cards}
    <p class="fine">Shares are estimated from the order of the ingredient list and how much protein each ingredient usually contains. Labels list amounts in order but not the amounts themselves, which is why the score shows a range.
      <button type="button" class="linkish" data-action="learn" data-topic="accuracy">How accurate is this?</button></p>
  </section>`;
}

function sourceCard(src, perServing) {
  const info = SOURCE_INFO[src.key] || { kind: "Protein", blurb: "" };
  const own = Math.round(src.pdcaas * 100);
  const band = bandFor(own);
  const complete = src.aminoAcidScore >= 1;
  const grams = perServing ? ` · ≈ ${(perServing.proteinG * src.share).toFixed(1)} g` : "";
  const share = Math.round(src.share * 100);

  return `
  <article class="card src-card">
    <header class="src-head">
      <div>
        <div class="src-title">${esc(src.name)}</div>
        <span class="kind kind-${info.kind.toLowerCase()}">${info.kind}</span>
      </div>
      <div class="badge" style="background:${band.tint};color:${band.ink}" title="This source's own quality score">
        <i class="dot" style="background:${band.color}"></i>${own}<small>/100</small>
      </div>
    </header>
    <div class="src-share">
      <span class="bar"><span style="width:${Math.max(share, 2)}%;background:${band.color}"></span></span>
      <span class="src-share-txt">≈ ${share}% of the protein${grams}</span>
    </div>
    ${info.blurb ? `<p class="src-blurb">${esc(info.blurb)}</p>` : ""}
    <div class="src-meta">
      <span>${complete ? "Complete amino acid profile" : `Limited by ${esc(AA_NAMES[src.limiting].toLowerCase())}`}</span>
    </div>
  </article>`;
}

/* ---------- Amino acids tab ---------- */

function aminoPanel(ev) {
  const r = ev.result;
  const completeness = metrics(ev)[0];
  const st = STATUS[completeness.status];

  const rows = AA_ORDER.map((aa) => {
    const ratio = r.ratios[aa];
    const pct = Math.round(ratio * 100);
    const width = Math.min(ratio / 1.5, 1) * 100;
    const low = ratio < 1;
    return `
      <div class="aa-row${aa === r.limiting && r.isLimited ? " aa-lim" : ""}">
        <span class="aa-name">${AA_NAMES[aa]}</span>
        <span class="aa-track"><span class="aa-fill" style="width:${width.toFixed(1)}%;background:${low ? "#EF4444" : "#10B981"}"></span><span class="aa-ref"></span></span>
        <span class="aa-v">${pct}%</span>
      </div>`;
  }).join("");

  return `
  <div class="callout" style="background:${st.tint}">
    <span style="color:${st.color}">${icon("dna", 20)}</span>
    <div><b>${esc(completeness.value)}</b><p>${esc(completeness.detail)}</p></div>
  </div>

  <section class="card aa-card">
    <p class="aa-intro">Each bar is one essential amino acid, as a share of what the body needs per gram of protein. The line marks 100%. The lowest bar caps the quality score.</p>
    <div class="aa">${rows}</div>
    <div class="aa-legend"><span><i style="background:#10B981"></i>Meets need</span><span><i style="background:#EF4444"></i>Falls short</span></div>
  </section>

  <p class="fine">Compared against the FAO/WHO 1985 reference pattern that US labelling rules use. Blended digestibility ${Math.round(r.digestibility * 100)}%.
    <button type="button" class="linkish" data-action="learn" data-topic="complete">What is a complete protein?</button></p>`;
}

/* ---------- Ingredients tab ---------- */

function ingredientsPanel(ev) {
  const p = ev.product;
  const r = ev.result;
  const source = p.id?.startsWith("sample:")
    ? "Sample label for testing the app."
    : `From <a href="https://world.openfoodfacts.org/product/${esc(p.barcode)}" target="_blank" rel="noopener">Open Food Facts</a>, a free database built by volunteers. Check it against the package.`;

  if (!p.ingredients?.trim()) {
    return `<section class="card ing-card"><p class="fact-note">No ingredient list in the database for this product yet.</p><p class="fine">${source}</p></section>`;
  }

  return `
  <section class="card ing-card">
    <div class="ing-legend">
      <span class="mk mk-protein">Protein source</span>
      <span class="mk mk-collagen">Collagen</span>
      <span class="mk mk-spike">Inflates protein count</span>
    </div>
    <p class="ing-text">${r.ok || r.hits ? highlight(p.ingredients, r) : esc(p.ingredients)}</p>
    <p class="fine">${source}</p>
  </section>`;
}

/** The ingredient list with protein sources and spiking agents marked. */
function highlight(text, r) {
  const marks = [];
  const add = (phrase, cls) => {
    const words = phrase.split(/[\s-]+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const pattern = new RegExp(`\\b${words.join("[\\s-]+")}s?\\b`, "i");
    const m = pattern.exec(text);
    if (!m) return;
    const start = m.index, end = m.index + m[0].length;
    if (marks.some((x) => start < x.end && end > x.start)) return;
    marks.push({ start, end, cls });
  };
  for (const hit of r.hits || []) add(hit.alias, hit.source.key === "collagen" ? "mk-collagen" : "mk-protein");
  for (const name of r.spikeAgents || []) add(name, "mk-spike");
  for (const name of r.addedAminoAcids || []) add(`l-${name}`, "mk-spike");

  marks.sort((a, b) => a.start - b.start);
  let html = "", at = 0;
  for (const m of marks) {
    html += esc(text.slice(at, m.start)) + `<mark class="mk ${m.cls}">${esc(text.slice(m.start, m.end))}</mark>`;
    at = m.end;
  }
  return html + esc(text.slice(at));
}

const round1 = (n) => Math.round(n * 10) / 10;
