import { SOURCES, SPIKE_AGENTS, ADDED_AMINO_ACIDS } from "./sources.js";

/**
 * Lowercase and strip punctuation so aliases match regardless of label styling.
 * Commas and brackets are kept, because they mark where one ingredient ends
 * and the next begins.
 */
export function normalize(text) {
  return (" " + text.toLowerCase() + " ")
    .replace(/[‘’“”]/g, "'")
    .replace(/[^a-z0-9'\-,() ]/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * Allergen statements such as "Contains: eggs, almonds & cashews" or "May
 * contain traces of peanuts" name allergens, not ingredients. Left in, they
 * would add protein sources the product does not contain in any amount. The
 * lookahead keeps "contains 2% or less of:" and "contains less than", which do
 * introduce ingredients.
 */
export const ALLERGEN_STATEMENT =
  /\b(may )?contains?\b(?!\s+(less|\d|one or more))[^.]*(\.|$)|\ballergens?\b[^.]*(\.|$)|\b(manufactured|made|processed|produced) (in|on)\b[^.]*(\.|$)/gi;

export const stripAllergenStatements = (text) => text.replace(ALLERGEN_STATEMENT, ".");

// A source name followed by one of these words, within the same ingredient,
// is not that source's protein: peanut oil, almond milk, flaxseed oil,
// sunflower seed lecithin.
const NOT_PROTEIN_NEXT = /^ (oils?|extracts?|lecithin|flavou?rs?|flavou?ring|fib(er|re)|starch|syrup|milk|beverage|drink)\b/;

function aliasPosition(haystack, alias) {
  const pattern = new RegExp("(^|[ (,])" + alias.replace(/-/g, "\\-") + "(?=[ ,).]|$)", "g");
  let match;
  while ((match = pattern.exec(haystack))) {
    const end = match.index + match[0].length;
    if (!NOT_PROTEIN_NEXT.test(haystack.slice(end))) return match.index;
  }
  return -1;
}

/**
 * Find protein sources in label order.
 *
 * Two rules matter. Longest alias wins at a position, so "whey protein isolate"
 * beats "whey". And a source whose match sits entirely inside another source's
 * longer match is dropped, so "soy" inside "soy protein isolate" is not counted
 * twice.
 *
 * @returns {{source: object, alias: string, position: number, matchLength: number}[]} in label order
 */
export function findProteinSources(ingredientText) {
  const text = normalize(stripAllergenStatements(ingredientText));
  const hits = [];

  for (const source of SOURCES) {
    let bestPosition = -1;
    let bestLength = 0;
    let bestAlias = null;
    for (const alias of source.aliases) {
      const position = aliasPosition(text, alias);
      if (position !== -1 && alias.length > bestLength) {
        bestPosition = position;
        bestLength = alias.length;
        bestAlias = alias;
      }
    }
    if (bestPosition !== -1) {
      hits.push({ source, alias: bestAlias, position: bestPosition, matchLength: bestLength });
    }
  }

  hits.sort((a, b) => a.position - b.position);

  return hits.filter((hit, i) =>
    !hits.some((other, j) =>
      j !== i &&
      other.position <= hit.position &&
      other.position + other.matchLength >= hit.position + hit.matchLength &&
      other.matchLength > hit.matchLength
    )
  );
}

function findAll(text, list) {
  const normalized = normalize(text);
  const found = [];
  for (const entry of list) {
    const pattern = new RegExp("(^|[ (,])" + entry.m.replace(/-/g, "\\-") + "([ ,).]|$)");
    if (pattern.test(normalized) && !found.includes(entry.n)) found.push(entry.n);
  }
  return found;
}

export const findSpikeAgents = (text) => findAll(text, SPIKE_AGENTS);
export const findAddedAminoAcids = (text) => findAll(text, ADDED_AMINO_ACIDS);
