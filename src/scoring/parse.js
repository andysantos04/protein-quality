import { SOURCES, SPIKE_AGENTS, ADDED_AMINO_ACIDS } from "./sources.js";

/** Lowercase and strip punctuation so aliases match regardless of label styling. */
export function normalize(text) {
  return (" " + text.toLowerCase() + " ")
    .replace(/[‘’“”]/g, "'")
    .replace(/[^a-z0-9'\- ]/g, " ")
    .replace(/\s+/g, " ");
}

function aliasPosition(haystack, alias) {
  const pattern = new RegExp("(^|[ (,])" + alias.replace(/-/g, "\\-") + "([ ,).]|$)");
  const match = pattern.exec(haystack);
  return match ? match.index : -1;
}

/**
 * Find protein sources in label order.
 *
 * Two rules matter. Longest alias wins at a position, so "whey protein isolate"
 * beats "whey". And a source whose match sits entirely inside another source's
 * longer match is dropped, so "soy" inside "soy protein isolate" is not counted
 * twice.
 *
 * @returns {{source: object, position: number, matchLength: number}[]} in label order
 */
export function findProteinSources(ingredientText) {
  const text = normalize(ingredientText);
  const hits = [];

  for (const source of SOURCES) {
    let bestPosition = -1;
    let bestLength = 0;
    for (const alias of source.aliases) {
      const position = aliasPosition(text, alias);
      if (position !== -1 && alias.length > bestLength) {
        bestPosition = position;
        bestLength = alias.length;
      }
    }
    if (bestPosition !== -1) {
      hits.push({ source, position: bestPosition, matchLength: bestLength });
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
