import { AA_ORDER, AA_NAMES, LEUCINE_THRESHOLD_G } from "../scoring/reference.js";

const el = (id) => document.getElementById(id);
const f2 = (x) => x.toFixed(2);

function verdict(p) {
  if (p >= 0.9) return { text: "High quality", cls: "v-good" };
  if (p >= 0.7) return { text: "Decent quality", cls: "v-mid" };
  if (p >= 0.4) return { text: "Low quality", cls: "v-bad" };
  return { text: "Very low quality", cls: "v-bad" };
}

export function renderResult(r) {
  el("score").textContent = f2(r.pdcaas);

  if (r.sources.length < 2) {
    el("rangeTxt").textContent = "single protein source, no blend uncertainty";
  } else if (r.pdcaasMax - r.pdcaasMin < 0.005) {
    el("rangeTxt").textContent = r.pdcaasMax >= 1
      ? "caps at 1.00 under every blend assumption"
      : `stable at ${f2(r.pdcaas)} under every blend assumption`;
  } else {
    el("rangeTxt").textContent = `range ${f2(r.pdcaasMin)} to ${f2(r.pdcaasMax)}`;
  }

  const v = verdict(r.pdcaas);
  el("verdictWrap").innerHTML = `<span class="verdict ${v.cls}">${v.text}</span>`;

  const colour = r.pdcaas >= 0.9 ? "var(--good)" : r.pdcaas >= 0.7 ? "var(--mid)" : "var(--bad)";
  el("fill").style.width = `${(r.pdcaas * 100).toFixed(1)}%`;
  el("fill").style.background = colour;
  el("band").style.left = `${(r.pdcaasMin * 100).toFixed(1)}%`;
  el("band").style.width = `${Math.max((r.pdcaasMax - r.pdcaasMin) * 100, 0).toFixed(1)}%`;

  const lowest = r.ratios[r.limiting];
  el("note").textContent = r.isLimited
    ? `The limiting amino acid is ${AA_NAMES[r.limiting].toLowerCase()}, at ${f2(lowest)} of the reference pattern. That single shortfall caps the score no matter how much total protein the product has. Blended digestibility ${f2(r.digestibility)}.`
    : `No amino acid falls below the reference pattern. The closest is ${AA_NAMES[r.limiting].toLowerCase()} at ${f2(lowest)}, still above requirement, so nothing is limiting and the score caps at 1.00. Blended digestibility ${f2(r.digestibility)}.`;

  el("method").textContent =
    `Detected ${r.sources.length} protein source${r.sources.length > 1 ? "s" : ""} and weighted ` +
    `${r.sources.length > 1 ? "them" : "it"} by position in the ingredient list, then summed the ` +
    `amino acid profiles into one blended profile and divided by the reference pattern.`;

  el("srcRows").innerHTML = r.sources.map((s) => `
    <tr>
      <td><div class="src-name">${s.name}</div>
          <div class="src-lim">limited by ${AA_NAMES[s.limiting].toLowerCase()}</div></td>
      <td class="num">${Math.round(s.share * 100)}%</td>
      <td class="num">${f2(s.pdcaas)}</td>
    </tr>`).join("");

  el("srcHint").textContent = r.sources.length > 1
    ? "Share is estimated from label order, not measured. A blend can score higher than any single source when the sources are limited by different amino acids, which is exactly what rice and pea do for each other."
    : "One source, so its own PDCAAS is the product's.";

  el("aaGrid").innerHTML = AA_ORDER.map((aa) => `
    <div class="aa${aa === r.limiting ? " lim" : ""}">
      <div class="aa-n">${aa}</div><div class="aa-v">${f2(r.ratios[aa])}</div>
    </div>`).join("");

  el("flags").innerHTML = buildFlags(r).map((f) => `
    <div class="flag ${f.cls}">
      <div class="flag-ico">${f.icon}</div>
      <div><b>${f.head}</b><br>${f.body}</div>
    </div>`).join("");

  el("serv").innerHTML = buildServing(r);
  el("out").style.display = "block";
  el("out").scrollIntoView({ behavior: "smooth", block: "start" });
}

function buildFlags(r) {
  const flags = [];

  if (r.hasCollagen) {
    const share = Math.round((r.sources.find((s) => s.key === "collagen")?.share || 0) * 100);
    flags.push({
      cls: "f-bad", icon: "!", head: "Collagen is padding the protein number",
      body: `Collagen has no tryptophan at all, so its PDCAAS is zero. It still counts toward the grams of protein on the label, because that number comes from nitrogen content. Roughly ${share}% of the protein here looks like collagen, and that portion does essentially nothing for muscle protein synthesis.`
    });
  }
  if (r.spikeAgents.length) {
    flags.push({
      cls: "f-bad", icon: "!", head: `Free amino acids found: ${r.spikeAgents.join(", ")}`,
      body: "These carry nitrogen, so they inflate the measured protein number without adding usable protein. This is the practice usually called protein spiking. Treat the gram count on the label as higher than the usable protein."
    });
  }
  if (r.addedAminoAcids.length) {
    flags.push({
      cls: "f-warn", icon: "~", head: `Added single amino acids: ${r.addedAminoAcids.join(", ")}`,
      body: "Often legitimate fortification, and adding the limiting amino acid genuinely raises quality. It also adds nitrogen, so part of the labeled protein is free amino acids rather than intact protein."
    });
  }
  if (r.isLimited && r.limiting === "Lys") {
    flags.push({ cls: "f-warn", icon: "~", head: "Lysine limited",
      body: "Typical of grain and seed proteins. Any legume, dairy or egg protein would lift the score substantially, since those are lysine rich." });
  }
  if (r.isLimited && r.limiting === "SAA") {
    flags.push({ cls: "f-warn", icon: "~", head: "Methionine and cysteine limited",
      body: "Typical of legume proteins like pea and soy. Rice, oat or any grain protein complements this well." });
  }
  if (r.isLimited && r.limiting === "Trp" && !r.hasCollagen) {
    flags.push({ cls: "f-warn", icon: "~", head: "Tryptophan limited",
      body: "Common in pea and fava proteins. Dairy protein is tryptophan rich and complements it." });
  }
  if (r.perServing) {
    const { leucineG, meetsLeucineThreshold } = r.perServing;
    flags.push(meetsLeucineThreshold
      ? { cls: "f-ok", icon: "✓", head: "Leucine clears the usual threshold",
          body: `About ${leucineG.toFixed(1)} g of leucine per serving, above the ${LEUCINE_THRESHOLD_G} to 3 g range generally cited for triggering muscle protein synthesis.` }
      : { cls: "f-warn", icon: "~", head: "Leucine is below a muscle protein synthesis dose",
          body: `About ${leucineG.toFixed(1)} g of leucine per serving. Roughly ${LEUCINE_THRESHOLD_G} to 3 g is the figure usually cited as the threshold for maximally stimulating muscle protein synthesis in a single serving.` });
  }
  if (!r.isLimited && !r.hasCollagen && !r.spikeAgents.length) {
    flags.push({ cls: "f-ok", icon: "✓", head: "Complete amino acid profile",
      body: "No amino acid falls short of the reference pattern, and digestibility is high." });
  }
  if (!flags.length) {
    flags.push({ cls: "f-ok", icon: "✓", head: "Nothing concerning found",
      body: "No collagen padding, no free amino acids, and no severe amino acid shortfall." });
  }
  return flags;
}

const row = (k, v) => `<div class="kv"><div>${k}</div><div class="kv-v">${v}</div></div>`;

function buildServing(r) {
  if (!r.perServing) {
    return '<p class="hint" style="margin:0">Enter protein grams per serving to see corrected protein, leucine dose and the %DV cross-check.</p>';
  }
  const s = r.perServing;
  let html =
    row("Protein on label", `${s.proteinG.toFixed(1)} g`) +
    row("Quality corrected protein", `${s.correctedProteinG.toFixed(1)} g`) +
    row("Leucine", `${s.leucineG.toFixed(2)} g`) +
    row("Lysine", `${s.lysineG.toFixed(2)} g`) +
    row("Calculated %DV", `${s.calculatedDv.toFixed(0)}%`) +
    row("FDA claim tier", s.claimTier);

  if (s.proteinShareOfCalories != null) {
    html += row("Protein share of calories", `${s.proteinShareOfCalories.toFixed(0)}%`);
  }
  if (r.labelCheck) {
    html += row("PDCAAS implied by label %DV", f2(r.labelCheck.impliedPdcaas));
    const message = r.labelCheck.agrees
      ? "Close to this app's estimate, which is a good sign for both."
      : r.labelCheck.impliedPdcaas < r.pdcaas
        ? "Lower than this app's estimate, so the manufacturer's own lab data is less flattering than the ingredient list suggests. Trust the label."
        : "Higher than this app's estimate. The ingredient weighting here may be underrating the better sources.";
    html += `<p class="hint" style="margin-top:10px">${message}</p>`;
  }
  return html;
}

export function showError(message) {
  el("err").innerHTML = `<div class="err">${message}</div>`;
  el("out").style.display = "none";
}

export const clearError = () => { el("err").innerHTML = ""; };
