// Open Food Facts. Free, no API key, CORS enabled, worldwide barcode coverage.
// Crowdsourced, so coverage and field completeness vary by product.
const BASE = "https://world.openfoodfacts.org/api/v2";
const FIELDS = [
  "code", "product_name", "brands", "ingredients_text",
  "nutriments", "serving_size", "nutrition_data_per"
].join(",");

export async function lookupBarcode(barcode, { signal } = {}) {
  const url = `${BASE}/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Open Food Facts returned ${response.status}`);

  const body = await response.json();
  if (body.status !== 1 || !body.product) return null;

  const p = body.product;
  const n = p.nutriments || {};

  return {
    source: "openfoodfacts",
    barcode: p.code || barcode,
    name: p.product_name || "",
    brand: p.brands || "",
    ingredients: p.ingredients_text || "",
    servingSize: p.serving_size || "",
    // Prefer per-serving figures. Fall back to per-100g and say so, because
    // scoring a serving with per-100g numbers silently misreports the dose.
    proteinG: num(n.proteins_serving) ?? num(n.proteins_100g),
    calories: num(n["energy-kcal_serving"]) ?? num(n["energy-kcal_100g"]),
    perServing: num(n.proteins_serving) != null,
    aminoAcids: null
  };
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
