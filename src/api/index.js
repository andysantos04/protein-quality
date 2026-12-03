import * as off from "./openfoodfacts.js";
import * as usda from "./usda.js";

const USDA_KEY = import.meta.env?.VITE_USDA_API_KEY || "";

/**
 * Look a barcode up, Open Food Facts first, USDA second.
 *
 * Open Food Facts has the better barcode coverage, so it answers most scans.
 * USDA is the fallback, and is also worth trying when Open Food Facts has the
 * product but no ingredient list, which happens often enough to matter.
 */
export async function lookupProduct(barcode, { signal } = {}) {
  const attempts = [];

  let product = null;
  try {
    product = await off.lookupBarcode(barcode, { signal });
    attempts.push({ source: "openfoodfacts", found: !!product });
  } catch (error) {
    attempts.push({ source: "openfoodfacts", error: error.message });
  }

  const needsFallback = !product || !product.ingredients?.trim();
  if (needsFallback && USDA_KEY) {
    try {
      const fallback = await usda.lookupBarcode(barcode, USDA_KEY, { signal });
      attempts.push({ source: "usda", found: !!fallback });
      if (fallback?.ingredients?.trim()) {
        // Keep whichever fields Open Food Facts had that USDA lacks.
        product = { ...product, ...strip(fallback), attempts };
        return product;
      }
      if (!product && fallback) product = fallback;
    } catch (error) {
      attempts.push({ source: "usda", error: error.message });
    }
  }

  if (product) product.attempts = attempts;
  return product;
}

const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ""));

/** Free-text search. Open Food Facts only, since it needs no key. */
export { searchProducts } from "./openfoodfacts.js";
