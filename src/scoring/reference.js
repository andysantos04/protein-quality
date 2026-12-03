// FAO/WHO/UNU 1985 amino acid scoring pattern for preschool children (2-5 yr),
// mg per g of crude protein. US regulations specify this pattern for PDCAAS.
// Source: Joint FAO/WHO Expert Consultation on Protein Quality Evaluation (1991).
export const REFERENCE_PATTERN = {
  His: 19,
  Ile: 28,
  Leu: 66,
  Lys: 58,
  SAA: 25, // methionine + cysteine
  AAA: 63, // phenylalanine + tyrosine
  Thr: 34,
  Trp: 11,
  Val: 35
};

// Order used by the aa arrays in sources.js. Do not reorder.
export const AA_ORDER = ["His", "Ile", "Leu", "Lys", "SAA", "AAA", "Thr", "Trp", "Val"];

export const AA_NAMES = {
  His: "Histidine",
  Ile: "Isoleucine",
  Leu: "Leucine",
  Lys: "Lysine",
  SAA: "Methionine + cysteine",
  AAA: "Phenylalanine + tyrosine",
  Thr: "Threonine",
  Trp: "Tryptophan",
  Val: "Valine"
};

// FDA daily reference value for protein, grams. %DV = corrected protein / 50.
export const DV_PROTEIN_G = 50;

// FDA nutrient content claim thresholds, as a share of DV.
export const CLAIM_GOOD_SOURCE = 10;
export const CLAIM_EXCELLENT_SOURCE = 20;

// Leucine per serving generally cited as the threshold for maximally
// stimulating muscle protein synthesis, grams.
export const LEUCINE_THRESHOLD_G = 2.5;
