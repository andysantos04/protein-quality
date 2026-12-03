// Scan history, kept in localStorage.
//
// Only product data is stored, never scores. Scores are recomputed on every
// render so a fix to the amino acid table updates history too.
const KEY = "pqc.history.v1";
const LIMIT = 50;

export function getHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function addToHistory(product) {
  const entry = {
    id: product.id,
    name: product.name,
    brand: product.brand,
    emoji: product.emoji || null,
    image: product.image || null,
    barcode: product.barcode || null,
    ingredients: product.ingredients || "",
    proteinG: product.proteinG ?? null,
    calories: product.calories ?? null,
    perServing: product.perServing ?? true,
    viewedAt: Date.now()
  };
  const list = [entry, ...getHistory().filter((p) => p.id !== entry.id)].slice(0, LIMIT);
  save(list);
  return list;
}

export function clearHistory() {
  save([]);
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Private mode or full storage: history just will not persist.
  }
}
