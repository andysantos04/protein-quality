// How much protein an ingredient carries, in g protein per g ingredient, as
// it appears on a label.
//
// Why this exists: label order ranks ingredients by weight, not by protein.
// "Cashew butter, collagen protein" lists cashew butter first, but cashew
// butter is about 18% protein and collagen about 86%, so most of the protein
// is collagen. Weighting by position alone gets that backwards.
//
// All figures are USDA FoodData Central SR Legacy protein per 100 g, FDC id
// in each comment, divided by 100.

// Concentrated forms, recognised from the alias text. Order matters: first
// match wins.
const FORMS = [
  // Soy protein isolate, FDC 174276: 88.3 g. Isolates are defined as at least
  // 90% protein on a dry basis, so this holds for whey, pea and rice isolates.
  { test: /\bisolates?\b/, content: 0.88 },
  // Soy protein concentrate, FDC 172447: 63.6 g. Whey concentrate gets its own
  // figure below.
  { test: /\bconcentrates?\b/, content: 0.64 },
  // "Beverages, Protein powder whey based", FDC 173180: 78.1 g. Used for
  // "pea protein", "rice protein", hydrolysates and similar powders.
  { test: /\b(protein|hydrolysate|hydrolyzed|caseinate|casein|peptides|albumen)\b/, content: 0.78 }
];

// Per-source figures for whole foods and forms the rules above would get wrong.
// "base" applies to every alias of that source not listed.
const BY_SOURCE = {
  whey_conc: {
    "whey protein concentrate": 0.78, "whey concentrate": 0.78, // FDC 173180
    whey: 0.13 // bare "whey" is sweet whey powder, mostly lactose: FDC 171283, 12.9 g
  },
  milk_iso: {
    // Fluid milk: FDC 169868, 3.4 g.
    "nonfat milk": 0.034, "non fat milk": 0.034, "non-fat milk": 0.034, "skim milk": 0.034,
    "skimmed milk": 0.034, "lowfat milk": 0.034, "low fat milk": 0.034, "low-fat milk": 0.034,
    "reduced fat milk": 0.034, "whole milk": 0.034, "cultured milk": 0.034, "filtered milk": 0.034,
    "grade a milk": 0.034, "ultrafiltered milk": 0.034, "ultra-filtered milk": 0.034, "ultra filtered milk": 0.034,
    // Nonfat dry milk: FDC 172195, 36.2 g.
    "nonfat dry milk": 0.36, "nonfat milk powder": 0.36, "skim milk powder": 0.36, "milk powder": 0.36,
    "dried milk": 0.36, "nonfat milk solids": 0.36, "milk solids": 0.36,
    // Whole milk powder: FDC 170876, 26.3 g.
    "dry whole milk": 0.26, "dried whole milk": 0.26, "whole milk powder": 0.26
  },
  egg: {
    // Shelf-stable products use dried egg white even when the label just says
    // "egg whites": FDC 172204, 81.1 g. Liquid egg white: FDC 172183, 10.9 g.
    base: 0.81,
    "liquid egg whites": 0.11
  },
  egg_whole: {
    // Whole egg: FDC 171287, 12.6 g. Dried whole egg: FDC 172188, 48.0 g.
    "whole egg": 0.126, "whole eggs": 0.126,
    base: 0.48
  },
  gluten: { base: 0.75, "wheat protein isolate": 0.88 }, // Vital wheat gluten, FDC 168147: 75.2 g
  collagen: { base: 0.86 }, // Gelatin dry powder, FDC 169599: 85.6 g
  beef: {
    base: 0.2, // Raw beef as listed before drying, FDC 168608: 19.4 g
    "beef protein isolate": 0.88, "beef protein": 0.78, "hydrolyzed beef": 0.78
  },
  almond: { base: 0.21, "almond protein": 0.78 }, // Almonds FDC 170567: 21.2 g; almond butter FDC 168588: 21 g
  peanut: {
    base: 0.25, // Virginia peanuts, FDC 172434: 25.2 g
    "peanut butter": 0.22, // FDC 172470: 22.2 g
    "peanut flour": 0.52, // defatted, FDC 174267: 52.2 g
    "peanut protein": 0.78
  },
  cashew: { base: 0.18, "cashew protein": 0.78 }, // Cashews FDC 170162: 18.2 g; butter FDC 170163: 17.6 g
  oat: {
    base: 0.17, // Oats, FDC 169705: 16.9 g; oat bran FDC 168872: 17.3 g
    "oat flour": 0.15, // FDC 169741: 14.7 g
    "oat protein": 0.78
  },
  sunflower: {
    "sunflower seed": 0.21, // FDC 170562: 20.8 g
    "sunflower seed butter": 0.17, "sunflower butter": 0.17 // FDC 170155: 17.3 g
  },
  pumpkin: { "pumpkin seed": 0.3 }, // FDC 170556: 30.2 g
  hemp: { "hemp seed": 0.32, "hemp heart": 0.32 }, // Hulled hemp seed, FDC 170148: 31.6 g
  chickpea: {
    base: 0.21, // Chickpeas, FDC 173756: 20.5 g
    "chickpea flour": 0.22, // FDC 174288: 22.4 g
    "chickpea protein": 0.78
  },
  fava: { "fava bean": 0.26, faba: 0.26 }, // FDC 175205: 26.1 g
  soy_whole: {
    soybeans: 0.37, // FDC 174270: 36.5 g
    edamame: 0.11, // FDC 168410: 11.2 g
    tofu: 0.17, // FDC 172475: 17.3 g
    "soy flour": 0.38 // FDC 174273: 37.8 g
  },
  flax: { base: 0.18, "flax protein": 0.78, "flaxseed protein": 0.78, "flax seed protein": 0.78 } // FDC 169414: 18.3 g
};

// Fallback when nothing matches: a typical protein ingredient.
const DEFAULT = 0.78;

/** g protein per g of ingredient, for a source as matched by a given alias. */
export function proteinContent(source, alias) {
  const own = BY_SOURCE[source.key] || {};
  // A source's own figures beat the generic form rules, so "hydrolyzed
  // collagen" stays collagen. Whole-food sources therefore list their
  // protein-powder aliases explicitly.
  if (alias && own[alias] != null) return own[alias];
  if (own.base != null) return own.base;
  const form = alias && FORMS.find((f) => f.test.test(alias));
  return form ? form.content : DEFAULT;
}
