// USDA FoodData Central. Official US data, free, needs an API key from
// https://fdc.nal.usda.gov/api-key-signup.html
//
// Weaker barcode coverage than Open Food Facts for packaged goods, but it is
// the only one of the two that carries real per-food amino acid data. When a
// food has that data, use it instead of estimating from the ingredient list.
const BASE = "https://api.nal.usda.gov/fdc/v1";

// FDC nutrient ids for the amino acids in the scoring pattern.
const AA_NUTRIENTS = {
  Trp: [1210], Thr: [1211], Ile: [1212], Leu: [1213], Lys: [1214],
  SAA: [1215, 1216],          // methionine + cystine
  AAA: [1217, 1218],          // phenylalanine + tyrosine
  Val: [1219], His: [1221]
};
const PROTEIN_NUTRIENT = 1003;

export async function lookupBarcode(barcode, apiKey, { signal } = {}) {
  if (!apiKey) return null;

  // USDA stores US products as 12-digit UPCs. Scanners and Open Food Facts
  // often give the 13-digit EAN form with a leading zero, which USDA's search
  // does not match, so search with the UPC form.
  const upc = /^0\d{12}$/.test(barcode) ? barcode.slice(1) : barcode;
  const url = `${BASE}/foods/search?query=${encodeURIComponent(upc)}` +
    `&dataType=Branded&pageSize=5&api_key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`USDA returned ${response.status}`);

  const body = await response.json();
  const food = (body.foods || []).find((f) => String(f.gtinUpc || "").replace(/^0+/, "") === String(barcode).replace(/^0+/, ""))
    || (body.foods || [])[0];
  if (!food) return null;

  return {
    source: "usda",
    barcode,
    name: food.description || "",
    brand: food.brandOwner || food.brandName || "",
    ingredients: food.ingredients || "",
    servingSize: food.servingSize ? `${food.servingSize} ${food.servingSizeUnit || ""}`.trim() : "",
    proteinG: nutrientValue(food, PROTEIN_NUTRIENT),
    calories: null,
    perServing: false,
    aminoAcids: aminoAcidsFromFdc(food)
  };
}

function nutrientValue(food, id) {
  const hit = (food.foodNutrients || []).find((n) => (n.nutrientId ?? n.nutrient?.id) === id);
  const value = hit?.value ?? hit?.amount;
  return typeof value === "number" ? value : null;
}

/**
 * Convert FDC amino acid rows into mg per g of protein, the unit the scoring
 * module uses. FDC reports amino acids in g per 100 g of food, so this needs
 * the food's protein content to normalize.
 *
 * Returns null unless every amino acid in the pattern is present, because a
 * partial profile would make a missing amino acid look like a zero and produce
 * a falsely terrible score.
 */
export function aminoAcidsFromFdc(food) {
  const proteinPer100g = nutrientValue(food, PROTEIN_NUTRIENT);
  if (!proteinPer100g) return null;

  const out = {};
  for (const [aa, ids] of Object.entries(AA_NUTRIENTS)) {
    let total = 0;
    for (const id of ids) {
      const value = nutrientValue(food, id);
      if (value == null) return null;
      total += value;
    }
    // g per 100 g food -> mg per g protein
    out[aa] = (total * 1000) / proteinPer100g;
  }
  return out;
}
