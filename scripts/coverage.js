// Coverage check: of the protein products a US shopper would scan, how many
// can the app actually score?
//
//   npm run coverage
//
// Searches Open Food Facts (the same database the app scans against) for a set
// of protein product queries, then sorts every product into:
//   scored        ingredient list present and at least one protein source found
//   unrecognized  ingredient list present but no known protein source in it
//   no-ingredients  Open Food Facts has no ingredient list, so nothing to parse
// and lists the protein-looking ingredients the parser missed, most common
// first. Those are the candidates to research and add to sources.js.
import { searchProducts } from "../src/api/openfoodfacts.js";
import { analyze } from "../src/scoring/index.js";
import { QUERIES, USER_AGENT, sleep, unmatchedProteinPhrases, tally, writeCsv, pct, pad } from "./common.js";

// Default: the most-scanned products per query, closest to what shoppers
// actually scan. --relevance takes the search's best text matches instead,
// which reaches the long tail, including many bare user-added entries.
const RELEVANCE = process.argv.includes("--relevance");
const PER_QUERY = Number(process.argv.find((a) => /^\d+$/.test(a))) || 10;
const US_ONLY = ' countries:"en:united-states"';

const seen = new Map();
for (const query of QUERIES) {
  process.stdout.write(`Searching "${query}"... `);
  try {
    const hits = await searchProducts(query + US_ONLY, {
      pageSize: PER_QUERY,
      sortBy: RELEVANCE ? undefined : "-unique_scans_n",
      headers: { "User-Agent": USER_AGENT }
    });
    let added = 0;
    for (const p of hits) {
      if (!seen.has(p.barcode) && isProteinProduct(p)) {
        seen.set(p.barcode, { ...p, query });
        added++;
      }
    }
    console.log(`${hits.length} hits, ${added} new protein products`);
  } catch (error) {
    console.log(`failed: ${error.message}`);
  }
  await sleep(1000); // be polite to a free, volunteer-run service
}

const products = [...seen.values()];
const rows = [];
const missed = [];

for (const p of products) {
  let status;
  let score = "";
  let range = "";
  let phrases = [];

  if (!p.ingredients.trim()) {
    status = "no-ingredients";
  } else {
    const r = analyze({ ingredients: p.ingredients, proteinG: p.proteinG ?? NaN, calories: p.calories ?? NaN });
    phrases = unmatchedProteinPhrases(p.ingredients);
    missed.push(...new Set(phrases));
    if (r.ok) {
      status = "scored";
      score = Math.round(r.pdcaas * 100);
      range = `${Math.round(r.pdcaasMin * 100)}-${Math.round(r.pdcaasMax * 100)}`;
    } else {
      status = "unrecognized";
    }
  }
  rows.push({
    barcode: p.barcode, name: p.name, brand: p.brand, query: p.query,
    status, score, range,
    missed_protein_ingredients: [...new Set(phrases)].join(" | "),
    ingredients: p.ingredients
  });
}

const count = (s) => rows.filter((r) => r.status === s).length;
const total = rows.length;
const withIngredients = total - count("no-ingredients");

console.log(`\n=== Coverage: ${total} US protein products from Open Food Facts, ${RELEVANCE ? "best text matches (long tail)" : "most scanned first"} ===\n`);
console.log(`${pad("Scored", 26)}${pad(count("scored"), 6)}${pct(count("scored"), total)} of all`);
console.log(`${pad("No known protein source", 26)}${pad(count("unrecognized"), 6)}${pct(count("unrecognized"), total)}`);
console.log(`${pad("No ingredient list", 26)}${pad(count("no-ingredients"), 6)}${pct(count("no-ingredients"), total)}`);
console.log(`\nOf products that do have an ingredient list, ${pct(count("scored"), withIngredients)} get a score.`);
console.log("That is the share the parser controls. The rest is the database's gap.");

const scoredWithMisses = rows.filter((r) => r.status === "scored" && r.missed_protein_ingredients).length;
console.log(`\n${scoredWithMisses} scored products also contain a protein-looking ingredient the parser ignored,`);
console.log("so their score leaves that ingredient out.");

console.log("\n=== Protein-looking ingredients the parser did not recognize ===");
console.log("(products containing each; a keyword heuristic, so check each before adding)\n");
for (const [phrase, n] of tally(missed).slice(0, 30)) console.log(`${pad(n, 5)}${phrase}`);

console.log("\n=== Products with no recognized protein source ===\n");
for (const r of rows.filter((x) => x.status === "unrecognized").slice(0, 25)) {
  console.log(`- ${r.name}${r.brand ? ` (${r.brand})` : ""}: ${r.ingredients.slice(0, 110)}${r.ingredients.length > 110 ? "..." : ""}`);
}

const path = writeCsv("coverage", rows);
if (path) console.log(`\nFull results: ${path}`);

function isProteinProduct(p) {
  if (/protein/i.test(p.name)) return true;
  if (p.proteinG != null && p.calories > 0) return (p.proteinG * 4) / p.calories >= 0.2;
  return false;
}
