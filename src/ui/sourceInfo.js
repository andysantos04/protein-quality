// Plain-language notes on each protein source, for the score sheet's Protein
// tab. Words only: every number shown next to these comes from src/scoring.
export const SOURCE_INFO = {
  whey_iso: { kind: "Dairy", blurb: "Filtered from milk whey to around 90% protein. Fast-digesting and rich in leucine." },
  whey_conc: { kind: "Dairy", blurb: "Whey with more of the milk sugar and fat left in. The same complete protein as isolate, in a less concentrated form." },
  milk_iso: { kind: "Dairy", blurb: "The protein in milk, roughly four parts casein to one part whey. Complete, and slower to digest than whey alone." },
  egg: { kind: "Egg", blurb: "Egg white protein. Complete, and long used as the reference point for protein quality." },
  egg_whole: { kind: "Egg", blurb: "Whole egg, yolk included. A complete protein." },
  soy_iso: { kind: "Plant", blurb: "Concentrated soybean protein. The most complete of the common plant proteins." },
  soy_whole: { kind: "Plant", blurb: "Whole soybeans, edamame or tofu. Close to complete for a plant protein." },
  pea: { kind: "Plant", blurb: "Concentrated from yellow peas. Rich in lysine, but short on tryptophan and the sulfur amino acids." },
  rice: { kind: "Plant", blurb: "Concentrated from brown rice. Low in lysine on its own, which is why it is so often paired with pea." },
  gluten: { kind: "Plant", blurb: "Wheat gluten, the protein in seitan. Very low in lysine." },
  collagen: { kind: "Animal", blurb: "From skin, bone and connective tissue. It has no tryptophan, so it scores zero as a protein for muscle, yet it still counts toward the grams on the label." },
  beef: { kind: "Animal", blurb: "Meat protein. Highly digestible and close to complete, with tryptophan its one slightly low point." },
  potato: { kind: "Plant", blurb: "Concentrated potato protein. Complete, which is unusual for a plant." },
  hemp: { kind: "Plant", blurb: "From hemp seeds. Low in lysine and only moderately digestible." },
  pumpkin: { kind: "Plant", blurb: "From pumpkin seeds. Low in lysine." },
  oat: { kind: "Plant", blurb: "From oats. Low in lysine." },
  chickpea: { kind: "Plant", blurb: "From chickpeas. Rich in lysine; tryptophan is its weak point." },
  fava: { kind: "Plant", blurb: "From fava (broad) beans. Rich in lysine; tryptophan is its weak point." },
  almond: { kind: "Plant", blurb: "Almonds or almond butter. Only about a fifth protein, and low in lysine." },
  peanut: { kind: "Plant", blurb: "Peanuts or peanut butter. Low in lysine." },
  cashew: { kind: "Plant", blurb: "Cashews or cashew butter. Under a fifth protein, and low in lysine." },
  sunflower: { kind: "Plant", blurb: "Sunflower seeds or sunflower butter. Low in lysine." },
  flax: { kind: "Plant", blurb: "Flaxseed. Under a fifth protein, and low in lysine." }
};
