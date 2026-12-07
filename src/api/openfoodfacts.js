// Open Food Facts. Free, no API key, CORS enabled, worldwide barcode coverage.
// Crowdsourced, so coverage and field completeness vary by product.
const BASE = "https://world.openfoodfacts.org/api/v2";
const SEARCH = "https://search.openfoodfacts.org/search";
const FIELDS = [
  "code", "product_name", "brands", "ingredients_text",
  "nutriments", "serving_size", "nutrition_data_per", "image_front_small_url"
].join(",");

export async function lookupBarcode(barcode, { signal } = {}) {
  const url = `${BASE}/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Open Food Facts returned ${response.status}`);

  const body = await response.json();
  if (body.status !== 1 || !body.product) return null;
  return toProduct(body.product, barcode);
}

/**
 * Free-text product search. Uses the newer search service, which is faster and
 * more reliable than the legacy cgi/search.pl endpoint.
 */
export async function searchProducts(query, { signal, pageSize = 12, sortBy, headers } = {}) {
  const url = `${SEARCH}?q=${encodeURIComponent(query)}&page_size=${pageSize}&fields=${FIELDS}` +
    (sortBy ? `&sort_by=${encodeURIComponent(sortBy)}` : "");
  // headers is for Node scripts, which should identify themselves with a
  // User-Agent as Open Food Facts asks. Browsers set their own.
  const response = await fetch(url, { signal, headers });
  if (!response.ok) throw new Error(`Open Food Facts search returned ${response.status}`);
  const body = await response.json();
  return (body.hits || [])
    .filter((p) => p.code && p.product_name)
    .map((p) => toProduct(p, p.code));
}

function toProduct(p, barcode) {
  const n = p.nutriments || {};
  return {
    source: "openfoodfacts",
    barcode: p.code || barcode,
    name: p.product_name || "",
    // The search service returns brands as an array of tags like "xx:Orgain",
    // the product API as a plain string.
    brand: (Array.isArray(p.brands) ? p.brands.join(", ") : p.brands || "").replace(/(^|, )[a-z]{2}:/g, "$1"),
    ingredients: p.ingredients_text || "",
    servingSize: p.serving_size || "",
    image: p.image_front_small_url || null,
    // Prefer per-serving figures. Fall back to per-100g and say so, because
    // scoring a serving with per-100g numbers silently misreports the dose.
    proteinG: num(n.proteins_serving) ?? num(n.proteins_100g),
    calories: num(n["energy-kcal_serving"]) ?? num(n["energy-kcal_100g"]),
    perServing: num(n.proteins_serving) != null,
    aminoAcids: null
  };
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
