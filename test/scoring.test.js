import { test } from "node:test";
import assert from "node:assert/strict";
import { SOURCES } from "../src/scoring/sources.js";
import { scoreSingleSource, scoreBlend, analyze } from "../src/scoring/score.js";
import { findProteinSources } from "../src/scoring/parse.js";

// Published PDCAAS ranges from the literature. A source whose computed score
// leaves its range means the amino acid table is wrong, not the test.
const PUBLISHED = {
  whey_iso: [0.99, 1.00], whey_conc: [0.95, 1.00], milk_iso: [0.95, 1.00],
  egg: [0.95, 1.00], soy_iso: [0.90, 1.00], pea: [0.69, 0.85],
  rice: [0.42, 0.62], gluten: [0.20, 0.30], collagen: [0.00, 0.00],
  hemp: [0.45, 0.66], beef: [0.88, 0.95], potato: [0.85, 1.00],
  almond: [0.35, 0.50], peanut: [0.48, 0.60], oat: [0.52, 0.68],
  chickpea: [0.68, 0.82],
  // FAO/WHO (1991): egg protein scores 1.00.
  egg_whole: [0.95, 1.00]
};
const TOLERANCE = 0.035;

test("every source with a published PDCAAS lands in its published range", () => {
  for (const source of SOURCES) {
    const published = PUBLISHED[source.key];
    if (!published) continue;
    const { pdcaas } = scoreSingleSource(source);
    assert.ok(
      pdcaas >= published[0] - TOLERANCE && pdcaas <= published[1] + TOLERANCE,
      `${source.name}: computed ${pdcaas.toFixed(3)}, published ${published[0]} to ${published[1]}`
    );
  }
});

test("collagen scores zero because it has no tryptophan", () => {
  const collagen = SOURCES.find((s) => s.key === "collagen");
  const { pdcaas, limiting } = scoreSingleSource(collagen);
  assert.equal(pdcaas, 0);
  assert.equal(limiting, "Trp");
});

test("PDCAAS never exceeds 1.0", () => {
  for (const source of SOURCES) {
    assert.ok(scoreSingleSource(source).pdcaas <= 1);
  }
});

test("rice and pea complement each other and beat both alone", () => {
  const pea = SOURCES.find((s) => s.key === "pea");
  const rice = SOURCES.find((s) => s.key === "rice");

  assert.equal(scoreSingleSource(pea).limiting, "Trp");
  assert.equal(scoreSingleSource(rice).limiting, "Lys");

  const blend = scoreBlend([{ source: pea }, { source: rice }]);
  assert.ok(blend.pdcaas > scoreSingleSource(pea).pdcaas, "blend should beat pea alone");
  assert.ok(blend.pdcaas > scoreSingleSource(rice).pdcaas, "blend should beat rice alone");
});

test("parser does not double count a short alias inside a longer one", () => {
  const hits = findProteinSources("Soy protein isolate, sugar, cocoa.");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].source.key, "soy_iso");
});

test("parser keeps two genuinely different whey forms", () => {
  const hits = findProteinSources("Whey protein isolate, whey protein concentrate, sugar.");
  assert.deepEqual(hits.map((h) => h.source.key), ["whey_iso", "whey_conc"]);
});

test("parser returns sources in label order", () => {
  const hits = findProteinSources("Pea protein isolate, brown rice protein, salt.");
  assert.deepEqual(hits.map((h) => h.source.key), ["pea", "rice"]);
});

test("real Quest label parses into its three protein sources", () => {
  const label = "Protein blend (milk protein isolate, whey protein isolate), " +
    "soluble corn fiber (prebiotic fiber), almonds, water, cocoa butter, " +
    "natural flavors, erythritol, palm oil, dextrin, cocoa (processed with alkali), " +
    "sea salt, calcium carbonate, sunflower lecithin, sucralose, coconut oil, " +
    "xanthan gum, baking soda, steviol glycosides (stevia).";
  const result = analyze({ ingredients: label, proteinG: 21, calories: 200 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.sources.map((s) => s.key), ["milk_iso", "whey_iso", "almond"]);
  assert.ok(result.pdcaas > 0.9, "a dairy protein blend should score high");
  assert.equal(result.isLimited, false, "nothing should fall below the reference pattern");
});

test("collagen padding is detected and drags the blend down", () => {
  const result = analyze({
    ingredients: "Hydrolyzed collagen, whey protein concentrate, glycerin, glycine, taurine.",
    proteinG: 20
  });
  assert.equal(result.hasCollagen, true);
  assert.deepEqual(result.spikeAgents, ["Glycine", "Taurine"]);
  assert.ok(result.pdcaas < 0.7, `expected a low score, got ${result.pdcaas.toFixed(3)}`);
});

test("isLimited is false when nothing falls below the reference pattern", () => {
  const result = analyze({ ingredients: "Whey protein isolate, lecithin, salt." });
  assert.equal(result.pdcaas, 1);
  assert.equal(result.isLimited, false);
});

test("an unrecognized ingredient list fails cleanly rather than guessing", () => {
  const result = analyze({ ingredients: "Water, sugar, citric acid, natural flavor." });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "no-protein-source-found");
});

test("label %DV is inverted into an independent PDCAAS check", () => {
  // 21 g protein shown as 30% DV implies 15 g corrected, so PDCAAS 0.714.
  const result = analyze({
    ingredients: "Pea protein isolate, brown rice protein, salt.",
    proteinG: 21,
    labelDv: 30
  });
  assert.ok(Math.abs(result.labelCheck.impliedPdcaas - 0.714) < 0.01);
});

test("leucine threshold is evaluated against the serving, not the blend", () => {
  const small = analyze({ ingredients: "Whey protein isolate, salt.", proteinG: 10 });
  const large = analyze({ ingredients: "Whey protein isolate, salt.", proteinG: 30 });
  assert.equal(small.perServing.meetsLeucineThreshold, false);
  assert.equal(large.perServing.meetsLeucineThreshold, true);
});

test("blend weights sum to one", () => {
  const hits = findProteinSources("Pea protein, rice protein, hemp protein, oat protein.");
  const blend = scoreBlend(hits);
  const total = blend.weights.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

// Cashew and flax have no published PDCAAS to test against. Their profiles come
// from USDA, and the literature agrees both are lysine limited, so check that.
test("cashew and flax are lysine limited and score below the complete proteins", () => {
  for (const key of ["cashew", "flax"]) {
    const { pdcaas, limiting } = scoreSingleSource(SOURCES.find((s) => s.key === key));
    assert.equal(limiting, "Lys", `${key} should be lysine limited`);
    assert.ok(pdcaas > 0.6 && pdcaas < 0.9, `${key}: computed ${pdcaas.toFixed(3)}`);
  }
});

test("RXBAR-style label: egg whites count, the allergen line does not", () => {
  const hits = findProteinSources(
    "Dates, egg whites, almonds, blueberries, natural flavors. Contains: eggs, almonds & cashews."
  );
  assert.deepEqual(hits.map((h) => h.source.key), ["egg", "almond"]);
});

test("ingredients that only share a protein's name are not protein", () => {
  for (const label of ["Water, peanut oil, salt.", "Almond milk, sugar.", "Oats, flax seed oil.", "Sunflower seed oil, salt."]) {
    const hits = findProteinSources(label).map((h) => h.source.key);
    assert.ok(!hits.some((k) => ["peanut", "almond", "flax", "sunflower"].includes(k)), `${label} -> ${hits}`);
  }
});

test("a comma ends an ingredient, so the next one cannot cancel it", () => {
  // "almonds, milk chocolate" must keep the almonds.
  const hits = findProteinSources("Almonds, milk chocolate (sugar, cocoa butter).");
  assert.deepEqual(hits.map((h) => h.source.key), ["almond"]);
});

test("milk and yogurt spellings map to milk protein, plant milks do not", () => {
  for (const label of [
    "Cultured pasteurized nonfat milk, live cultures.",
    "Filtered lowfat grade A milk, natural flavors.",
    "Ultra-filtered nonfat milk, water, skim milk."
  ]) {
    assert.equal(findProteinSources(label)[0]?.source.key, "milk_iso", label);
  }
  assert.equal(findProteinSources("Coconut milk, guar gum, milk chocolate.").length, 0);
});

test("'contains less than 2% of' still introduces ingredients", () => {
  const hits = findProteinSources("Sugar, contains less than 2% of: whey protein isolate, salt.");
  assert.deepEqual(hits.map((h) => h.source.key), ["whey_iso"]);
});

test("protein share follows protein content, not just label order", () => {
  // Cashew butter is listed first but is ~18% protein; collagen is ~86%.
  const r = analyze({ ingredients: "Cashew butter, collagen protein, inulin, cocoa." });
  const collagen = r.sources.find((s) => s.key === "collagen");
  assert.ok(collagen.share > 0.6, `collagen share ${collagen.share.toFixed(2)} should dominate`);
});

test("bare 'whey' is low-protein sweet whey, 'whey protein' is not", async () => {
  const { proteinContent } = await import("../src/scoring/content.js");
  const whey = SOURCES.find((s) => s.key === "whey_conc");
  assert.ok(proteinContent(whey, "whey") < 0.2);
  assert.ok(proteinContent(whey, "whey protein concentrate") > 0.7);
  const collagen = SOURCES.find((s) => s.key === "collagen");
  assert.equal(proteinContent(collagen, "hydrolyzed collagen"), 0.86, "a source's own figure beats the generic hydrolyzed rule");
});
