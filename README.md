# Protein Quality Checker

Scan a food product and estimate its protein quality, rather than trusting the
grams on the front of the package.

## Why this is not just a label reader

PDCAAS is not printed on any label and no barcode database carries it. The FDA
uses it internally to work out the protein %DV, which is why that %DV is
optional and only appears when a product makes a protein claim.

So this app estimates PDCAAS instead of looking it up:

1. Read the ingredient list from a barcode scan or an Open Food Facts search
2. Match each ingredient against a table of known protein sources
3. Weight each source by its position in the list, since ingredients are listed
   by descending weight
4. Sum their amino acid profiles into one blended profile
5. Divide by the FAO/WHO 1985 preschool child reference pattern
6. Take the lowest ratio, the limiting amino acid, and multiply by digestibility
7. Report a range, not just a point value, because labels give order not amounts

Blending the profiles rather than averaging published scores is what makes
complementary proteins come out right. Pea alone scores 0.76, limited by
tryptophan. Rice alone scores 0.55, limited by lysine. The blend scores 0.84,
higher than either, because each covers the other's gap.

## Setup

Run these in order.

```
npm install
npm install -D vite @vitejs/plugin-basic-ssl
npm install @zxing/browser
npm test
npm run dev
```

`npm test` should report 20 passing. If it does not, stop there: the amino acid
table is wrong and every score will be wrong with it.

## Testing on your phone

The camera needs a secure context. `localhost` counts as secure, a LAN address
like `192.168.1.40` does not, which is why `npm run dev` serves over HTTPS with
a self-signed certificate.

1. Run `npm run dev`
2. Note the Network address it prints, for example `https://192.168.1.40:5173`
3. Open that on your phone, on the same wifi
4. Accept the certificate warning, it is your own machine
5. Tap Scan Barcode, or the green scan button in the tab bar

If your phone refuses the certificate, use a tunnel instead. Install
`cloudflared`, then with the dev server running:

```
cloudflared tunnel --url http://localhost:5173
```

That prints a public HTTPS URL that works on any device with no warning.

## Optional USDA key

Open Food Facts covers most packaged products and needs no key. USDA
FoodData Central is the fallback, and is the only one of the two that carries
real per-food amino acid data.

1. Get a free key at https://fdc.nal.usda.gov/api-key-signup.html
2. `cp .env.example .env`
3. Paste the key into `.env`

The key ends up in the browser bundle. Fine for a personal prototype. Before
this goes public, move the lookup behind a server route.

## Layout

```
src/scoring/     the engine, no DOM and no network, independently testable
  reference.js   FAO/WHO pattern, FDA daily value and claim thresholds
  sources.js     amino acid profiles per protein source
  parse.js       ingredient text to protein sources, in label order
  score.js       blending, PDCAAS, flags, per-serving figures
src/api/         Open Food Facts (barcode + search), USDA, and the fallback chain
src/scanner.js   camera scanning, BarcodeDetector with a ZXing fallback
src/products.js  the quick-test sample products (data only, never scores)
src/store.js     scan history in localStorage (product data only, never scores)
src/ui/          rendering only
  grade.js       0-100 score (PDCAAS x 100), colour bands, breakdown rows
  sheet.js       the score sheet
src/main.js      tabs, search, scanner overlay, wiring
test/            literature checks on the scoring engine
```

The scoring engine imports nothing from the DOM or the network, so it can be
tested on its own and later reused in a native app or on a server.

## The score

The 0-100 Protein Quality Score is PDCAAS x 100, so it always traces back to
the engine. Bands: 75+ excellent, 50-74 good, 25-49 mediocre, under 25 poor.
The pale arc on the score ring is the range across blend assumptions. Leucine,
protein density and collagen padding are shown as separate rows, not folded
into the number.

## Checking coverage and accuracy

Two scripts measure the app against real products. Both write a full CSV to
`reports/`, which is git-ignored.

```
npm run coverage                 # most-scanned US protein products
npm run coverage -- --relevance  # best text matches instead: the long tail
npm run accuracy
```

`coverage` searches Open Food Facts, the database the app scans against, and
reports how many products get a score, how many have no ingredient list, and
which protein-looking ingredients the parser did not recognize.

`accuracy` uses USDA branded foods, which record the label's protein %DV. A
label's %DV is protein grams x PDCAAS / 50, so the manufacturer's own PDCAAS
can be worked back out and compared with the app's estimate. It needs a free
USDA key in `.env` as `USDA_API_KEY`. The shared `DEMO_KEY` it falls back on is
often rate limited. A gap is not always the app's error: some labels skip the
PDCAAS correction the FDA requires.

## Known limits

- Amino acid profiles are representative literature values per source, not
  per-product assays. Real products vary with processing.
- Ingredient share is estimated from list order. That is the largest source of
  error, which is why the app reports a range.
- The parser only knows the sources in `sources.js`. An unrecognized protein
  source means no score rather than a wrong one, which is the right failure.

## Next things worth doing

- Use real amino acid data when USDA has it, instead of estimating. The hook is
  `aminoAcidsFromFdc()` in `src/api/usda.js`, already written and unused.
- Add DIAAS alongside PDCAAS. FAO proposed replacing PDCAAS with it in 2013. It
  uses ileal digestibility and is not truncated at 1.0, so it separates the
  high-quality proteins that PDCAAS flattens together at 1.00.
- Cache lookups in localStorage so rescanning the same product is instant.
- Let users correct a bad parse and feed that back into the alias table.
