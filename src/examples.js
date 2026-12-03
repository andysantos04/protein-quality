// The first entry is a real label pulled from Open Food Facts. The rest are
// constructed test cases, each chosen to exercise one behaviour of the scorer.
export const EXAMPLES = [
  {
    label: "Quest bar",
    tag: "real label",
    ingredients: "Protein blend (milk protein isolate, whey protein isolate), soluble corn fiber (prebiotic fiber), almonds, water, cocoa butter, natural flavors, erythritol, palm oil, dextrin, cocoa (processed with alkali), sea salt, calcium carbonate, sunflower lecithin, sucralose, coconut oil, xanthan gum, baking soda, steviol glycosides (stevia).",
    proteinG: 21, calories: 200
  },
  {
    label: "Rice + pea blend", tag: "complementation",
    ingredients: "Protein blend (pea protein isolate, brown rice protein), cane sugar, natural flavor, sunflower lecithin, sea salt, stevia extract.",
    proteinG: 24, calories: 130
  },
  {
    label: "Collagen padded", tag: "padding",
    ingredients: "Hydrolyzed collagen, whey protein concentrate, glycerin, soluble tapioca fiber, glycine, natural flavor, sea salt, taurine.",
    proteinG: 20, calories: 210
  },
  {
    label: "Seitan", tag: "lysine limited",
    ingredients: "Vital wheat gluten, water, soy sauce, garlic powder, onion powder.",
    proteinG: 21, calories: 140
  },
  {
    label: "Whey isolate", tag: "ceiling",
    ingredients: "Whey protein isolate, natural flavors, lecithin, salt, sucralose.",
    proteinG: 25, calories: 110
  }
];
