// Quick-test products shown on the home screen.
//
// The Quest bar is a real label pulled from Open Food Facts. The rest are
// constructed test cases, each chosen to exercise one behaviour of the scorer.
// Scores are never stored here: they are always computed by src/scoring.
export const SAMPLE_PRODUCTS = [
  {
    id: "sample:whey",
    name: "Whey Protein Isolate",
    brand: "Sample label",
    emoji: "🥛",
    blurb: "Single-source dairy protein",
    ingredients: "Whey protein isolate, natural flavors, lecithin, salt, sucralose.",
    proteinG: 25, calories: 110, perServing: true
  },
  {
    id: "sample:quest",
    name: "Quest Protein Bar",
    brand: "Quest Nutrition · real label",
    emoji: "🍫",
    blurb: "Milk + whey protein blend",
    ingredients: "Protein blend (milk protein isolate, whey protein isolate), soluble corn fiber (prebiotic fiber), almonds, water, cocoa butter, natural flavors, erythritol, palm oil, dextrin, cocoa (processed with alkali), sea salt, calcium carbonate, sunflower lecithin, sucralose, coconut oil, xanthan gum, baking soda, steviol glycosides (stevia).",
    proteinG: 21, calories: 200, perServing: true
  },
  {
    id: "sample:ricepea",
    name: "Rice + Pea Plant Blend",
    brand: "Sample label",
    emoji: "🌱",
    blurb: "Two plant proteins that cover each other",
    ingredients: "Protein blend (pea protein isolate, brown rice protein), cane sugar, natural flavor, sunflower lecithin, sea salt, stevia extract.",
    proteinG: 24, calories: 130, perServing: true
  },
  {
    id: "sample:collagen",
    name: "Collagen-Padded Bar",
    brand: "Sample label",
    emoji: "🍬",
    blurb: "Collagen listed before whey",
    ingredients: "Hydrolyzed collagen, whey protein concentrate, glycerin, soluble tapioca fiber, glycine, natural flavor, sea salt, taurine.",
    proteinG: 20, calories: 210, perServing: true
  },
  {
    id: "sample:seitan",
    name: "Seitan / Vital Wheat Gluten",
    brand: "Sample label",
    emoji: "🌾",
    blurb: "Wheat protein, lysine limited",
    ingredients: "Vital wheat gluten, water, soy sauce, garlic powder, onion powder.",
    proteinG: 21, calories: 140, perServing: true
  }
];
