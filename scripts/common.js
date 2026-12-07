// Shared helpers for the coverage and accuracy scripts. Node only.
import { mkdirSync, writeFileSync } from "node:fs";
import { findProteinSources, normalize } from "../src/scoring/index.js";

export const USER_AGENT = "ProteinQualityChecker-dev-scripts/0.1";

// The kinds of US store products people buy for protein.
export const QUERIES = [
  "protein bar", "protein powder", "whey protein", "plant protein powder",
  "protein shake", "greek yogurt", "protein cereal", "beef jerky",
  "protein chips", "collagen peptides", "protein cookie", "protein pasta",
  "protein pancake mix", "vegan protein bar", "casein protein"
];

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Words that suggest an ingredient carries protein. Used only to find
// ingredients the parser missed, never to score anything.
const PROTEIN_WORD = /\b(protein|proteins|isolate|concentrate|casein|caseinate|whey|collagen|gelatin|albumen|egg|eggs|hydrolysate|peptides?|soy|soya|pea|seitan|gluten|quinoa|lentils?|chickpeas?|lupin|lupini|beans?|beef|chicken|turkey|pork|fish|cheese|milk)\b/;
// Segments that match a protein word but are not protein sources.
const NOT_PROTEIN = /\b(lecithin|oil|fiber|fibre|starch|sauce|flavou?r|polysaccharide|syrup|sugar|fat|butter|cream|powder of|vinegar|salt|juice|gum|extract|cultures?)\b/;
// Allergen statements such as "Contains: milk, soy" or "May contain traces of
// eggs" name allergens, not ingredients, so they are cut before parsing. The
// lookahead keeps "contains less than 2% of:", which does list ingredients.
const ALLERGEN_STATEMENT = /\b(may )?contains?\b(?!\s+(less|\d))[^.]*(\.|$)|\ballergens?\b[^.]*(\.|$)|\b(manufactured|made|processed) (in|on)\b[^.]*(\.|$)/gi;

/**
 * Ingredient phrases that look like protein but that no source in sources.js
 * matched. These are the candidates to research and add.
 */
export function unmatchedProteinPhrases(ingredients) {
  // Split on the label's own separators before normalizing, because
  // normalize() turns commas and brackets into spaces.
  return ingredients
    .replace(ALLERGEN_STATEMENT, ".")
    .split(/[,()[\]{};:.]| and /i)
    .map((s) => normalize(s).trim().replace(/^(contains )?(less than )?(\d+ )?(of )?/, "").trim())
    .filter((s) => s.length > 2 && s.length < 60)
    .filter((s) => PROTEIN_WORD.test(s) && !NOT_PROTEIN.test(s))
    .filter((s) => !/^(\w+ )*(protein blend|protein matrix|protein crisps?|protein crisp blend)$/.test(s))
    .filter((s) => findProteinSources(s).length === 0);
}

/** Tally strings and return [phrase, count] pairs, most common first. */
export function tally(list) {
  const counts = new Map();
  for (const item of list) counts.set(item, (counts.get(item) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function writeCsv(name, rows) {
  if (!rows.length) return null;
  mkdirSync("reports", { recursive: true });
  const columns = Object.keys(rows[0]);
  const cell = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\n");
  const path = `reports/${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  writeFileSync(path, csv + "\n");
  return path;
}

export const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "n/a");
export const pad = (s, n) => String(s).padEnd(n);
