import { SOURCES, scoreSingleSource, analyze, DV_PROTEIN_G, CLAIM_GOOD_SOURCE,
         CLAIM_EXCELLENT_SOURCE, LEUCINE_THRESHOLD_G } from "../scoring/index.js";
import { icon } from "./icons.js";

// Numbers quoted in the articles come from the engine, so they stay true when
// the source table changes.
const own = (key) => scoreSingleSource(SOURCES.find((s) => s.key === key)).pdcaas.toFixed(2);
const blendRicePea = () =>
  analyze({ ingredients: "Pea protein isolate, brown rice protein." }).pdcaas.toFixed(2);

const ARTICLES = [
  {
    id: "quantity", icon: "flame", title: "Quality vs. quantity",
    teaser: "Why a snack can score 100 for quality and still be a poor way to get protein.",
    body: () => `
      <p>Every product shows two numbers. <b>Protein quality</b> asks how good the protein is: does it have every essential amino acid, and how much of it the body absorbs. <b>Protein density</b> asks how much of the food's calories come from that protein.</p>
      <p>They answer different questions. Chips made with added milk protein can score 100 for quality, because milk protein is excellent, while only about a quarter of their calories come from protein; the rest is oil and starch. A plain whey shake scores high on both.</p>
      <p>As a rough guide, 40% or more of calories from protein is a lean source, 20 to 40% is fair, and under 20% means most of what you eat is carbs and fat.</p>`
  },
  {
    id: "score", icon: "sparkles", title: "How the quality score works",
    teaser: "PDCAAS, the method the FDA and WHO use, rescaled to 0–100.",
    body: () => `
      <p>The quality score is the <b>PDCAAS</b> (Protein Digestibility Corrected Amino Acid Score) × 100. It is the method US food labels use for the protein %DV.</p>
      <ol>
        <li>Compare each essential amino acid in the protein with what the body needs, using the FAO/WHO 1985 reference pattern.</li>
        <li>Take the lowest of those ratios: the protein is only as good as its weakest amino acid.</li>
        <li>Multiply by how much of the protein is digested.</li>
        <li>Cap the result at 1.0, as the FDA method requires.</li>
      </ol>
      <p>Labels don't print PDCAAS, so the app estimates it from the ingredient list: it finds each protein source, estimates its share, and blends their amino acid profiles. Because the shares are estimated, the score comes with a range, shown as the pale arc on the ring.</p>
      <p>Bands: 75–100 Excellent, 50–74 Good, 25–49 Mediocre, under 25 Poor.</p>`
  },
  {
    id: "complete", icon: "dna", title: "Complete and incomplete protein",
    teaser: "The weakest amino acid sets the score, and pairing proteins can fix it.",
    body: () => `
      <p>Your body needs nine essential amino acids it can't make itself. A <b>complete</b> protein has enough of all nine. Dairy, egg, soy and meat are complete or very close.</p>
      <p>Most plant proteins run short on one. Grains, nuts and seeds are usually low in <b>lysine</b>; peas and beans are lower in <b>tryptophan</b> or the sulfur amino acids. That one shortfall caps the whole score, however much protein there is.</p>
      <p>Pairing proteins that are short on different things fixes it. On its own rice protein scores ${own("rice")} and pea protein ${own("pea")}; blended, they score about ${blendRicePea()}, higher than either, because each covers the other's gap.</p>`
  },
  {
    id: "collagen", icon: "shield", title: "Collagen padding and protein spiking",
    teaser: "The two most common ways a label makes protein look better than it is.",
    body: () => `
      <p>The grams of protein on a label are worked out from the food's nitrogen content. Anything with nitrogen counts, whether or not it is useful protein.</p>
      <p><b>Collagen and gelatin</b> have no tryptophan at all, so their quality score is zero. They still count toward the label's grams. A bar whose protein is mostly collagen can claim 20 g and deliver far less usable protein.</p>
      <p><b>Free amino acids</b> such as glycine, taurine or creatine also carry nitrogen. Adding them, sometimes called protein spiking, raises the label number without adding usable protein. The app flags both.</p>`
  },
  {
    id: "leucine", icon: "zap", title: "Leucine and building muscle",
    teaser: `Why about ${LEUCINE_THRESHOLD_G} g of leucine per serving matters.`,
    body: () => `
      <p>Leucine is the amino acid that switches on muscle protein building after a meal. About ${LEUCINE_THRESHOLD_G} to 3 g in one serving is the dose usually cited for switching it on fully.</p>
      <p>Whey is especially rich in leucine. Most plant proteins have less, so a plant-based serving needs more total protein to reach the same dose. The app estimates leucine per serving from the blended profile.</p>`
  },
  {
    id: "usable", icon: "info", title: "Usable protein and %DV",
    teaser: "How the label's grams turn into the protein %DV.",
    body: () => `
      <p><b>Usable protein</b> is the label's grams × the quality score. 20 g of a protein that scores 0.50 gives about 10 g of usable protein.</p>
      <p>That's also how the FDA sets the protein %DV: usable grams ÷ ${DV_PROTEIN_G} g. A product can call itself a "good source" of protein at ${CLAIM_GOOD_SOURCE}% DV and an "excellent source" at ${CLAIM_EXCELLENT_SOURCE}%.</p>`
  },
  {
    id: "accuracy", icon: "flask", title: "How accurate is this?",
    teaser: "What was measured, and where the estimate is weaker.",
    body: () => `
      <p>The scores are estimates, not lab tests. They were checked against the PDCAAS manufacturers use for their own labels, which can be worked back out from the protein %DV, across about 740 US products.</p>
      <ul>
        <li>About two in three estimates land within 0.10 of the manufacturer's figure.</li>
        <li>The app is most reliable for high-quality protein, and less certain for mid-quality blends and processed foods such as cereals.</li>
        <li>Labels list ingredients in order but not their amounts, which is the main limit. That's why every score comes with a range.</li>
      </ul>
      <p>Amino acid profiles are typical values for each protein source, not measurements of the product in your hand.</p>`
  },
  {
    id: "sources", icon: "book", title: "Data sources and credits",
    teaser: "Where the product data and amino acid values come from.",
    body: () => `
      <ul>
        <li><b>Product data:</b> <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, a free, open database of food products built by volunteers, available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License</a>.</li>
        <li><b>Amino acids and protein content:</b> <a href="https://fdc.nal.usda.gov" target="_blank" rel="noopener">USDA FoodData Central</a> and published research, cited in the app's source code.</li>
        <li><b>Method:</b> the FAO/WHO protein quality method (PDCAAS) and its 1985 reference pattern, as specified by US labelling rules.</li>
      </ul>
      <p>This app gives estimates for general information. It is not medical or dietary advice.</p>`
  }
];

export function renderLearn() {
  return ARTICLES.map((a) => `
    <details class="card learn" id="learn-${a.id}">
      <summary>
        <span class="learn-ico">${icon(a.icon, 20)}</span>
        <span class="learn-txt"><b>${a.title}</b><small>${a.teaser}</small></span>
        <span class="chev">${icon("chevronDown", 18)}</span>
      </summary>
      <div class="learn-body">${a.body()}</div>
    </details>`).join("");
}
