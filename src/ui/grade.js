import { analyze, AA_NAMES, LEUCINE_THRESHOLD_G } from "../scoring/index.js";

// The 0-100 Protein Quality Score is PDCAAS x 100, nothing more. Keeping it a
// direct rescale means the number on screen is always traceable to the engine
// and its literature-checked table, never to a UI-side formula.
export const BANDS = [
  { min: 75, key: "excellent", label: "Excellent", color: "#10B981", tint: "#ECFDF5", ink: "#047857" },
  { min: 50, key: "good",      label: "Good",      color: "#84CC16", tint: "#F7FEE7", ink: "#4D7C0F" },
  { min: 25, key: "mediocre",  label: "Mediocre",  color: "#F59E0B", tint: "#FFFBEB", ink: "#B45309" },
  { min: 0,  key: "poor",      label: "Poor",      color: "#EF4444", tint: "#FEF2F2", ink: "#B91C1C" }
];
export const UNSCORED = { key: "unscored", label: "Not scored", color: "#94A3B8", tint: "#F1F5F9", ink: "#475569" };

export const bandFor = (score) =>
  score == null ? UNSCORED : BANDS.find((b) => score >= b.min);

/** Score a product. Always recomputed, never cached in storage. */
export function evaluate(product) {
  if (!product.ingredients?.trim()) {
    return { product, result: { ok: false, reason: "no-ingredients" }, score: null, band: UNSCORED };
  }
  const result = analyze({
    ingredients: product.ingredients,
    proteinG: product.proteinG ?? NaN,
    calories: product.calories ?? NaN
  });
  if (!result.ok) return { product, result, score: null, band: UNSCORED };

  const score = Math.round(result.pdcaas * 100);
  return {
    product, result, score,
    band: bandFor(score),
    range: [Math.round(result.pdcaasMin * 100), Math.round(result.pdcaasMax * 100)]
  };
}

export const SHORT_AA = {
  His: "Histidine", Ile: "Isoleucine", Leu: "Leucine", Lys: "Lysine",
  SAA: "Methionine", AAA: "Phenylalanine", Thr: "Threonine", Trp: "Tryptophan", Val: "Valine"
};

export const COMPLEMENT = {
  Lys: "Typical of grain proteins. Adding any legume, dairy or egg protein would lift it.",
  SAA: "Typical of legumes like pea and soy. Rice, oat or another grain protein fills the gap.",
  Trp: "Common in pea and fava protein. Dairy protein is rich in tryptophan and covers it.",
  His: "Here it comes from collagen diluting the blend. More intact protein would fix it."
};

/**
 * The four breakdown rows on the score sheet. Each has a status of good, mid,
 * bad or na (not enough data), and a one-sentence explanation.
 */
export function metrics({ product, result: r }) {
  const s = r.perServing;
  const per100 = product.perServing === false;
  const unit = per100 ? " per 100 g" : "";

  // Amino acid completeness
  let completeness;
  if (!r.isLimited) {
    completeness = {
      status: "good", value: "Complete profile",
      detail: "Every essential amino acid meets or beats the reference pattern, so nothing caps the score."
    };
  } else {
    const ratio = r.ratios[r.limiting];
    completeness = {
      status: ratio >= 0.85 ? "mid" : "bad",
      value: `Low in ${SHORT_AA[r.limiting]}`,
      detail: `${AA_NAMES[r.limiting]} sits at ${Math.round(ratio * 100)}% of the reference pattern, and that one shortfall caps the whole score. ${COMPLEMENT[r.limiting] || ""}`.trim()
    };
  }

  // Leucine
  let leucine;
  if (!s) {
    leucine = { status: "na", value: "No protein data", detail: "The database has no protein figure for this product, so the leucine dose can't be estimated." };
  } else {
    const g = s.leucineG;
    const status = g >= LEUCINE_THRESHOLD_G ? "good" : g >= 1.8 ? "mid" : "bad";
    leucine = {
      status,
      value: `${g.toFixed(1)} g${unit} — ${status === "good" ? "Hits muscle-building threshold" : status === "mid" ? "Just under threshold" : "Below threshold"}`,
      detail: `About ${LEUCINE_THRESHOLD_G}–3 g of leucine per serving is the dose usually cited for fully triggering muscle protein synthesis${per100 ? "; this figure is per 100 g because the database has no serving size" : ""}.`
    };
  }

  // Protein density
  let density;
  if (!s || s.proteinShareOfCalories == null) {
    density = { status: "na", value: "No calorie data", detail: "Protein grams and calories are both needed to work out how lean a protein source this is." };
  } else {
    const pct = Math.round(s.proteinShareOfCalories);
    const status = pct >= 40 ? "good" : pct >= 20 ? "mid" : "bad";
    density = {
      status, value: `${pct}% of calories from protein`,
      detail: status === "good"
        ? "Most of the calories arrive with protein, so this is an efficient way to hit a protein target."
        : status === "mid"
          ? "A fair share of the calories come from carbs and fat alongside the protein."
          : "Most of the calories come from carbs and fat, so this is a weak way to get protein."
    };
  }

  // Filler / collagen
  let filler;
  if (r.hasCollagen) {
    const share = Math.round((r.sources.find((x) => x.key === "collagen")?.share || 0) * 100);
    filler = {
      status: "bad", value: "Padded with incomplete collagen",
      detail: `Roughly ${share}% of the protein looks like collagen, which has no tryptophan and scores zero on its own, yet still counts toward the grams on the label${r.spikeAgents.length ? `; free ${r.spikeAgents.join(" and ").toLowerCase()} inflate that number further` : ""}.`
    };
  } else if (r.spikeAgents.length) {
    filler = {
      status: "bad", value: "Free amino acids added",
      detail: `${cap(r.spikeAgents.join(" and ").toLowerCase())} add nitrogen, which inflates the protein number on the label without adding usable protein.`
    };
  } else if (r.addedAminoAcids.length) {
    filler = {
      status: "mid", value: "Single amino acids added",
      detail: `Added ${r.addedAminoAcids.join(", ").toLowerCase()} is often legitimate fortification, but part of the label protein is then free amino acids rather than intact protein.`
    };
  } else {
    filler = { status: "good", value: "No collagen padding detected", detail: "No collagen or free amino acids were found inflating the protein figure." };
  }

  return [
    { key: "aa", icon: "dna", title: "Amino Acid Completeness", ...completeness },
    { key: "leu", icon: "zap", title: "Leucine Trigger", ...leucine },
    { key: "density", icon: "flame", title: "Protein Density", ...density },
    { key: "filler", icon: "shield", title: "Filler / Collagen Check", ...filler }
  ];
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Protein density: share of calories that come from protein. Thresholds match
// the Protein Density row in metrics().
const DENSITY_LEVELS = [
  { min: 40, label: "High", color: "#10B981", tint: "#ECFDF5", ink: "#047857" },
  { min: 20, label: "Fair", color: "#F59E0B", tint: "#FFFBEB", ink: "#B45309" },
  { min: 0, label: "Low", color: "#EF4444", tint: "#FEF2F2", ink: "#B91C1C" }
];

/**
 * Protein density for a product, from its own protein and calorie figures, so
 * it is available even when the protein quality cannot be scored.
 * @returns {{pct: number, label: string, color: string, tint: string, ink: string} | null}
 */
export function densityOf(product) {
  const { proteinG, calories } = product;
  if (!(proteinG > 0) || !(calories > 0)) return null;
  // 4 kcal per gram of protein; rounding on labels can push this past 100.
  const pct = Math.min(Math.round(((proteinG * 4) / calories) * 100), 100);
  return { pct, ...DENSITY_LEVELS.find((d) => pct >= d.min) };
}

/** One plain sentence that reads the two headline numbers together. */
export function verdictLine(ev, density) {
  const r = ev.result;
  if (!r.ok) return null;
  const weak = r.isLimited ? SHORT_AA[r.limiting].toLowerCase() : null;

  let quality;
  if (ev.score >= 75) quality = "High-quality protein";
  else if (ev.score >= 50) quality = `Decent protein, a little short on ${weak}`;
  else quality = `Low-quality protein, well short on ${weak}`;

  const sentences = [];
  if (!density) sentences.push(`${quality}.`);
  else if (density.label === "High") sentences.push(`${quality}, and ${density.pct}% of its calories come from protein.`);
  else if (density.label === "Fair") sentences.push(`${quality}, but only ${density.pct}% of its calories come from protein.`);
  else sentences.push(`${quality}, but just ${density.pct}% of its calories come from protein; the rest is carbs and fat.`);

  if (r.hasCollagen && ev.score < 75) sentences.push("Much of the protein is collagen, which does little for muscle.");
  return sentences.join(" ");
}
