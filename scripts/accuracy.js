// Accuracy check: how close are the app's estimates to the PDCAAS that
// manufacturers themselves used on their labels?
//
//   npm run accuracy
//
// A US label that prints protein %DV must have used PDCAAS to get it:
//   %DV = protein g x PDCAAS / 50 g
// so the label's PDCAAS can be worked back out. This is the same cross-check
// as analyze()'s labelCheck, run in bulk over USDA FoodData Central branded
// foods, which record the label's %DV, serving size and ingredient list.
//
// Uses VITE_USDA_API_KEY from .env if set, otherwise USDA's shared DEMO_KEY,
// which allows about 30 requests an hour. One run makes one request per query.
import { analyze } from "../src/scoring/index.js";
import { QUERIES, sleep, tally, writeCsv, pct, pad } from "./common.js";

const KEY = process.env.VITE_USDA_API_KEY || process.env.USDA_API_KEY || "DEMO_KEY";
const PAGE_SIZE = Number(process.argv[2]) || 100;
const PROTEIN = 1003;
const ENERGY_KCAL = 1008;
// Below this much protein per serving, label rounding to the whole gram and
// whole percent swamps the signal.
const MIN_PROTEIN_G = 5;
// The app's own threshold for "agrees" in labelCheck.
const AGREE = 0.1;

if (KEY === "DEMO_KEY") console.log("No USDA key in .env, using the shared DEMO_KEY (rate limited).\n");

const foods = new Map();
for (const query of QUERIES) {
  process.stdout.write(`Searching USDA for "${query}"... `);
  const url = "https://api.nal.usda.gov/fdc/v1/foods/search" +
    `?query=${encodeURIComponent(query)}&dataType=Branded&pageSize=${PAGE_SIZE}&api_key=${KEY}`;
  try {
    const response = await fetch(url);
    if (response.status === 429) {
      console.log("rate limited, stopping here");
      if (KEY === "DEMO_KEY") {
        console.log("\nThe shared DEMO_KEY is used up for now. Get your own free key (instant) at");
        console.log("https://fdc.nal.usda.gov/api-key-signup.html and add this line to .env:");
        console.log("  USDA_API_KEY=your-key");
        console.log("USDA_API_KEY is read only by this script. VITE_USDA_API_KEY also works, but");
        console.log("anything prefixed VITE_ gets bundled into the public web app.\n");
      }
      break;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    let added = 0;
    for (const f of body.foods || []) {
      const id = f.gtinUpc || f.fdcId;
      if (!foods.has(id)) { foods.set(id, { ...f, query }); added++; }
    }
    console.log(`${(body.foods || []).length} foods, ${added} new`);
  } catch (error) {
    console.log(`failed: ${error.message}`);
  }
  await sleep(500);
}

const skipped = { "no %DV on label": 0, "%DV recorded as 0": 0, "no ingredient list": 0, "serving not in grams": 0, [`under ${MIN_PROTEIN_G} g protein`]: 0, "no known protein source": 0 };
const rows = [];

for (const f of foods.values()) {
  const protein = nutrient(f, PROTEIN);
  const energy = nutrient(f, ENERGY_KCAL);
  const unit = String(f.servingSizeUnit || "").toLowerCase();

  if (protein?.percentDailyValue == null) { skipped["no %DV on label"]++; continue; }
  // A 0% DV on a product with real protein is a data entry gap in USDA, not a
  // PDCAAS of zero, so it cannot be inverted.
  if (!(protein.percentDailyValue > 0)) { skipped["%DV recorded as 0"]++; continue; }
  if (!f.ingredients?.trim()) { skipped["no ingredient list"]++; continue; }
  if (!(unit === "g" || unit === "grm") || !(f.servingSize > 0)) { skipped["serving not in grams"]++; continue; }

  // USDA stores nutrients per 100 g; the label's %DV is per serving.
  const proteinG = (protein.value * f.servingSize) / 100;
  if (proteinG < MIN_PROTEIN_G) { skipped[`under ${MIN_PROTEIN_G} g protein`]++; continue; }
  const calories = energy?.value != null ? (energy.value * f.servingSize) / 100 : NaN;

  const r = analyze({ ingredients: f.ingredients, proteinG, calories, labelDv: protein.percentDailyValue });
  if (!r.ok) { skipped["no known protein source"]++; continue; }
  if (!r.labelCheck) continue; // defensive: analyze() found nothing to invert

  const label = r.labelCheck.impliedPdcaas;
  const diff = r.pdcaas - label;
  // Allow a little slack on the range for label rounding.
  const inRange = label >= r.pdcaasMin - 0.05 && label <= r.pdcaasMax + 0.05;
  rows.push({
    fdcId: f.fdcId, upc: f.gtinUpc, name: f.description, brand: f.brandName || f.brandOwner || "",
    query: f.query,
    protein_g: proteinG.toFixed(1), label_dv: protein.percentDailyValue,
    label_pdcaas: label.toFixed(2), app_pdcaas: r.pdcaas.toFixed(2),
    app_range: `${r.pdcaasMin.toFixed(2)}-${r.pdcaasMax.toFixed(2)}`,
    diff: diff.toFixed(2), agrees: Math.abs(diff) < AGREE, label_in_range: inRange,
    sources: r.sources.map((s) => s.name).join(" > "),
    ingredients: f.ingredients
  });
}

const n = rows.length;
console.log(`\n=== Accuracy: ${n} US products with a protein %DV and a recognized protein source ===\n`);
console.log("Skipped:");
for (const [reason, k] of Object.entries(skipped)) console.log(`  ${pad(reason, 26)}${k}`);
if (!n) process.exit(0);

report("All compared products", rows);

// Most products sit at a PDCAAS of 1.0 on both sides, which is easy to agree
// on. The real test is the products whose labels say they are below 1.0.
const below = rows.filter((r) => Number(r.label_pdcaas) < 0.95);
console.log(`\nOf ${n} labels, ${n - below.length} imply a PDCAAS of 0.95 or more, so agreement there is easy.`);
if (below.length) report("Labels implying PDCAAS under 0.95 (the hard cases)", below);

// Labels whose %DV equals protein g x 2 are claiming a PDCAAS of 1.0. Where the
// ingredients say otherwise, either the estimate is wrong or the label skipped
// the PDCAAS correction the FDA requires. Worth a look either way.
const suspicious = rows.filter((r) => Number(r.label_pdcaas) >= 0.99 && Number(r.app_pdcaas) < 0.8);
console.log(`\n=== Label implies 1.00 but the ingredients suggest under 0.80: ${suspicious.length} ===`);
console.log("Either the estimate is off, or the label did not apply PDCAAS. Check these by hand.\n");
for (const r of suspicious.slice(0, 15)) {
  console.log(`- ${r.name} (${r.brand}): app ${r.app_pdcaas}, sources ${r.sources}`);
}

console.log("\n=== Biggest disagreements ===\n");
for (const r of [...rows].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, 15)) {
  console.log(`- ${pad(`label ${r.label_pdcaas} vs app ${r.app_pdcaas}`, 26)}${r.name} (${r.brand}) [${r.sources}]`);
}

console.log("\nWhich source mixes disagree most often:");
for (const [mix, k] of tally(rows.filter((r) => !r.agrees).map((r) => r.sources)).slice(0, 10)) {
  console.log(`  ${pad(k, 5)}${mix}`);
}

const path = writeCsv("accuracy", rows);
console.log(`\nFull results: ${path}`);

function report(title, list) {
  const diffs = list.map((r) => Math.abs(Number(r.diff))).sort((a, b) => a - b);
  const median = diffs[Math.floor(diffs.length / 2)];
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const higher = list.filter((r) => Number(r.diff) >= AGREE).length;
  const lower = list.filter((r) => Number(r.diff) <= -AGREE).length;
  console.log(`\n--- ${title}: ${list.length} ---`);
  console.log(`  Within ${AGREE.toFixed(2)} of the label    ${pct(list.filter((r) => r.agrees).length, list.length)}`);
  console.log(`  Label inside app's range      ${pct(list.filter((r) => r.label_in_range).length, list.length)}`);
  console.log(`  Median / mean gap             ${median.toFixed(2)} / ${mean.toFixed(2)}`);
  console.log(`  App higher than label         ${higher}  (app flatters the product)`);
  console.log(`  App lower than label          ${lower}`);
}

function nutrient(food, id) {
  return (food.foodNutrients || []).find((x) => (x.nutrientId ?? x.nutrient?.id) === id) || null;
}
