# Working on this project

## What it is

A phone web app that estimates the protein quality (PDCAAS) of a packaged food
from its ingredient list. Vite, vanilla JS, ES modules, no framework.

## Rules that matter

**Never change a number in `src/scoring/sources.js` without running `npm test`.**
Every source with a published PDCAAS is checked against its published range.
Those ranges are the guardrail on the whole app. If a test fails, the table is
wrong, not the test.

**Keep `src/scoring/` free of DOM and network code.** It is pure so it can be
tested on its own and reused later in a native app or on a server. Rendering
belongs in `src/ui/`, fetching in `src/api/`.

**Do not invent amino acid values.** If a protein source is missing, get its
profile from USDA FoodData Central or published literature, add it with a
source comment, and add a published PDCAAS range to the test if one exists.

**Report ranges, not false precision.** Ingredient share is estimated from label
order, so a bare point estimate overstates what is known. The range is the
honest part of the output.

## Domain notes

- PDCAAS is truncated at 1.0 by the FDA method. Do not remove that cap.
- The reference pattern is the FAO/WHO 1985 preschool child pattern. US
  regulations specify it. Do not swap in the adult pattern.
- Protein %DV uses 50 g as the daily reference value. 10% to 19.9% is a "good
  source", 20% and over is an "excellent source".
- Collagen has no tryptophan, so its PDCAAS is genuinely 0. It still counts
  toward label protein because that comes from nitrogen content. This is the
  single most common way a product looks better than it is.
- `isLimited` is false when nothing falls below the reference pattern. Do not
  describe the lowest amino acid as a "shortfall" when its ratio is above 1.0.

## Testing

```
npm test
```

22 tests. They cover the literature ranges, complementation, parser edge cases
such as "soy" inside "soy protein isolate", and the %DV inversion.
