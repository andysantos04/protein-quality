import { AA_ORDER, REFERENCE_PATTERN, DV_PROTEIN_G, CLAIM_GOOD_SOURCE,
         CLAIM_EXCELLENT_SOURCE, LEUCINE_THRESHOLD_G } from "./reference.js";
import { findProteinSources, findSpikeAgents, findAddedAminoAcids } from "./parse.js";
import { proteinContent } from "./content.js";

// Label order gives descending weight but no amounts, so each ingredient's share
// of the weight is modelled as geometric decay down the list, then multiplied
// by how much protein that ingredient carries (content.js) to get its share of
// the protein. CENTRAL is the working estimate; the two
// others bracket it to produce an honest range rather than a false point value.
//
// The decay values were chosen against the PDCAAS implied by label %DV on
// ~625 distinct USDA branded products (npm run accuracy), tuned on half and
// checked on the other half. With protein-content weighting, 0.35 gave the
// lowest error and fewest overestimates; the brackets were widened until the
// label fell inside the range about two times in three. The differences
// between nearby values are small, so treat these as reasonable, not exact.
const DECAY_CENTRAL = 0.35;
const DECAY_EVEN = 0.80;  // sources contribute more equally
const DECAY_FIRST = 0.15; // first source dominates

/** PDCAAS for one source on its own. */
export function scoreSingleSource(source) {
  let lowestRatio = Infinity;
  let limiting = null;
  AA_ORDER.forEach((aa, i) => {
    const ratio = source.aa[i] / REFERENCE_PATTERN[aa];
    if (ratio < lowestRatio) {
      lowestRatio = ratio;
      limiting = aa;
    }
  });
  return {
    pdcaas: Math.min(lowestRatio * source.digestibility, 1),
    aminoAcidScore: lowestRatio,
    limiting
  };
}

/**
 * Blend sources into one amino acid profile and score it.
 *
 * Complementation is not a special case here, it falls out of summing the
 * profiles. Rice is lysine limited, pea is tryptophan limited, and the blend
 * scores higher than either alone because each covers the other's gap.
 */
export function scoreBlend(hits, decay = DECAY_CENTRAL) {
  if (!hits.length) throw new Error("scoreBlend needs at least one source");

  // Weight share from label position, times protein content, gives protein share.
  const raw = hits.map((hit, i) => Math.pow(decay, i) * proteinContent(hit.source, hit.alias));
  const total = raw.reduce((a, b) => a + b, 0);
  const weights = raw.map((w) => w / total);

  const blend = {};
  for (const aa of AA_ORDER) blend[aa] = 0;
  let digestibility = 0;

  hits.forEach((hit, i) => {
    AA_ORDER.forEach((aa, j) => {
      blend[aa] += weights[i] * hit.source.aa[j];
    });
    digestibility += weights[i] * hit.source.digestibility;
  });

  const ratios = {};
  let lowestRatio = Infinity;
  let limiting = null;
  for (const aa of AA_ORDER) {
    ratios[aa] = blend[aa] / REFERENCE_PATTERN[aa];
    if (ratios[aa] < lowestRatio) {
      lowestRatio = ratios[aa];
      limiting = aa;
    }
  }

  return {
    weights,
    blend,
    digestibility,
    ratios,
    limiting,
    aminoAcidScore: lowestRatio,
    // PDCAAS is truncated at 1.0 by the FDA method.
    pdcaas: Math.min(lowestRatio * digestibility, 1),
    // True only when something actually falls below requirement.
    isLimited: lowestRatio < 1
  };
}

/**
 * Full analysis of a product.
 *
 * @param {object} input
 * @param {string} input.ingredients  ingredient list as printed on the label
 * @param {number} [input.proteinG]   protein grams per serving
 * @param {number} [input.calories]   calories per serving
 * @param {number} [input.labelDv]    protein %DV printed on the label, if any
 */
export function analyze({ ingredients, proteinG, calories, labelDv }) {
  const hits = findProteinSources(ingredients);
  if (!hits.length) {
    return { ok: false, reason: "no-protein-source-found", hits: [] };
  }

  const central = scoreBlend(hits, DECAY_CENTRAL);
  const brackets = [
    scoreBlend(hits, DECAY_EVEN).pdcaas,
    scoreBlend(hits, DECAY_FIRST).pdcaas,
    central.pdcaas
  ];

  const result = {
    ok: true,
    hits,
    sources: hits.map((hit, i) => ({
      name: hit.source.name,
      key: hit.source.key,
      share: central.weights[i],
      ...scoreSingleSource(hit.source)
    })),
    pdcaas: central.pdcaas,
    pdcaasMin: Math.min(...brackets),
    pdcaasMax: Math.max(...brackets),
    ratios: central.ratios,
    limiting: central.limiting,
    isLimited: central.isLimited,
    digestibility: central.digestibility,
    spikeAgents: findSpikeAgents(ingredients),
    addedAminoAcids: findAddedAminoAcids(ingredients),
    hasCollagen: hits.some((h) => h.source.key === "collagen")
  };

  if (Number.isFinite(proteinG) && proteinG > 0) {
    result.perServing = {
      proteinG,
      correctedProteinG: proteinG * central.pdcaas,
      leucineG: (proteinG * central.blend.Leu) / 1000,
      lysineG: (proteinG * central.blend.Lys) / 1000,
      calculatedDv: ((proteinG * central.pdcaas) / DV_PROTEIN_G) * 100
    };
    result.perServing.meetsLeucineThreshold =
      result.perServing.leucineG >= LEUCINE_THRESHOLD_G;
    result.perServing.claimTier =
      result.perServing.calculatedDv >= CLAIM_EXCELLENT_SOURCE ? "excellent source"
      : result.perServing.calculatedDv >= CLAIM_GOOD_SOURCE ? "good source"
      : "below claim threshold";

    if (Number.isFinite(calories) && calories > 0) {
      result.perServing.proteinShareOfCalories = ((proteinG * 4) / calories) * 100;
    }

    // The label's own %DV already has the manufacturer's PDCAAS baked in, so it
    // can be inverted into an independent check on this estimate.
    if (Number.isFinite(labelDv) && labelDv > 0) {
      const implied = Math.min(((labelDv / 100) * DV_PROTEIN_G) / proteinG, 1);
      result.labelCheck = {
        impliedPdcaas: implied,
        gap: Math.abs(implied - central.pdcaas),
        agrees: Math.abs(implied - central.pdcaas) < 0.1
      };
    }
  }

  return result;
}
