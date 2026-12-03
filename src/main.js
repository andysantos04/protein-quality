import { analyze } from "./scoring/index.js";
import { lookupProduct } from "./api/index.js";
import { startScanner, decodeFromFile, cameraSupported } from "./scanner.js";
import { renderResult, showError, clearError } from "./ui/render.js";
import { EXAMPLES } from "./examples.js";

const el = (id) => document.getElementById(id);
let scanner = null;

/* ---------- analysis ---------- */

function runAnalysis() {
  clearError();
  const ingredients = el("ing").value.trim();
  if (!ingredients) return showError("Scan a product or paste an ingredient list first.");

  const result = analyze({
    ingredients,
    proteinG: parseFloat(el("pg").value),
    calories: parseFloat(el("cal").value),
    labelDv: parseFloat(el("dv").value)
  });

  if (!result.ok) {
    return showError(
      "No protein source recognized in that ingredient list. The app matches named sources " +
      "like whey, casein, soy, pea, rice, collagen, wheat gluten, egg white, hemp, oat, almond " +
      "and peanut. If the source is there under another name, add it to src/scoring/sources.js."
    );
  }
  renderResult(result);
}

/* ---------- product lookup ---------- */

async function handleBarcode(barcode, how) {
  stopScanner();
  setStatus(`<span class="spin"></span>Found ${barcode} via ${how}. Looking it up...`);

  try {
    const product = await lookupProduct(barcode);
    if (!product) {
      setStatus(`Barcode ${barcode} decoded, but neither database has it. Type the ingredients in by hand below.`);
      return;
    }

    el("product").innerHTML = `
      <div class="product">
        <b>${escapeHtml(product.name || "Unnamed product")}</b>
        ${product.brand ? ` &middot; ${escapeHtml(product.brand)}` : ""}
        <div class="meta">
          ${barcode} &middot; from ${product.source === "usda" ? "USDA FoodData Central" : "Open Food Facts"}
          ${product.servingSize ? ` &middot; serving ${escapeHtml(product.servingSize)}` : ""}
          ${product.proteinG != null && !product.perServing ? " &middot; protein figure is per 100 g, not per serving" : ""}
        </div>
      </div>`;

    if (product.ingredients) el("ing").value = product.ingredients;
    if (product.proteinG != null) el("pg").value = round1(product.proteinG);
    if (product.calories != null) el("cal").value = Math.round(product.calories);

    if (!product.ingredients) {
      setStatus("That product has no ingredient list in the database. Type it in from the package.");
      return;
    }
    setStatus("");
    runAnalysis();
  } catch (error) {
    setStatus(`Lookup failed: ${escapeHtml(error.message)}. You can still type the ingredients in.`);
  }
}

/* ---------- scanning ---------- */

async function toggleScanner() {
  if (scanner) return stopScanner();

  if (!cameraSupported()) {
    return setStatus("This browser will not open the camera. On a phone the page has to be served over HTTPS. See the README.");
  }

  try {
    el("scanbox").classList.add("on");
    el("startScan").textContent = "Stop camera";
    setStatus("Point the camera at the barcode.");
    scanner = await startScanner(
      el("video"),
      (code, how) => handleBarcode(code, how),
      (error) => console.warn("scanner:", error)
    );
  } catch (error) {
    stopScanner();
    setStatus(`Could not start the camera: ${escapeHtml(error.message)}`);
  }
}

function stopScanner() {
  if (scanner) { scanner.stop(); scanner = null; }
  el("scanbox").classList.remove("on");
  el("startScan").textContent = "Start camera";
}

async function handlePhoto(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  setStatus(`<span class="spin"></span>Decoding photo...`);
  try {
    const code = await decodeFromFile(file);
    await handleBarcode(code, "photo");
  } catch {
    setStatus("Could not find a barcode in that photo. Fill more of the frame with the barcode, straight on, in even light.");
  } finally {
    event.target.value = "";
  }
}

/* ---------- wiring ---------- */

function mountExamples() {
  const container = el("examples");
  container.innerHTML = EXAMPLES.map((ex, i) =>
    `<button type="button" class="chip" data-i="${i}">${ex.label}<span class="tag">${ex.tag}</span></button>`
  ).join("");

  container.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    const ex = EXAMPLES[Number(chip.dataset.i)];
    el("ing").value = ex.ingredients;
    el("pg").value = ex.proteinG ?? "";
    el("cal").value = ex.calories ?? "";
    el("dv").value = "";
    el("product").innerHTML = "";
    setStatus("");
    runAnalysis();
  });
}

const setStatus = (html) => { el("scanstatus").innerHTML = html; };
const round1 = (n) => Math.round(n * 10) / 10;
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

el("go").addEventListener("click", runAnalysis);
el("startScan").addEventListener("click", toggleScanner);
el("photo").addEventListener("change", handlePhoto);
el("ing").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) runAnalysis();
});
window.addEventListener("pagehide", stopScanner);
mountExamples();
