// Amino acid profiles, mg per g of protein, in AA order:
// His, Ile, Leu, Lys, SAA (Met+Cys), AAA (Phe+Tyr), Thr, Trp, Val
//
// These are representative literature values for each protein source, not
// per-product assays. Every entry with a published PDCAAS is checked against
// that published range in test/scoring.test.js. If you change a number here,
// run the tests.
//
// Upgrade path: USDA FoodData Central returns real per-food amino acid data
// for Foundation and SR Legacy foods. See src/api/usda.js aminoAcidsFromFdc().

export const SOURCES = [
  {
    key: "whey_iso",
    name: "Whey protein isolate",
    digestibility: 0.99,
    aa: [20, 63, 106, 96, 47, 66, 68, 20, 58],
    aliases: ["whey protein isolate","whey isolate","whey protein isolates"]
  },
  {
    key: "whey_conc",
    name: "Whey protein concentrate",
    digestibility: 0.98,
    aa: [19, 58, 100, 90, 44, 64, 63, 19, 55],
    aliases: ["whey protein concentrate","whey concentrate","whey protein hydrolysate","whey protein","whey"]
  },
  {
    key: "milk_iso",
    name: "Milk protein isolate",
    digestibility: 0.99,
    aa: [28, 52, 95, 80, 34, 105, 44, 13, 64],
    aliases: ["milk protein isolate","milk protein concentrate","milk protein","calcium caseinate","sodium caseinate","micellar casein","caseinate","casein"]
  },
  {
    key: "egg",
    name: "Egg white protein",
    digestibility: 0.97,
    aa: [24, 54, 86, 64, 60, 98, 44, 15, 69],
    aliases: ["egg white protein","egg albumen","egg white","egg protein","dried egg white","albumen"]
  },
  {
    key: "soy_iso",
    name: "Soy protein isolate",
    digestibility: 0.95,
    aa: [27, 49, 82, 64, 26, 92, 38, 13, 50],
    aliases: ["soy protein isolate","soy protein concentrate","soy protein","soya protein","isolated soy protein"]
  },
  {
    key: "pea",
    name: "Pea protein isolate",
    digestibility: 0.93,
    aa: [24, 45, 83, 72, 22, 92, 38, 9, 50],
    aliases: ["pea protein isolate","pea protein concentrate","pea protein","yellow pea protein","pisane"]
  },
  {
    key: "rice",
    name: "Rice protein",
    digestibility: 0.88,
    aa: [24, 43, 85, 36, 46, 110, 37, 12, 62],
    aliases: ["rice protein concentrate","rice protein isolate","brown rice protein","rice protein"]
  },
  {
    key: "gluten",
    name: "Wheat gluten",
    digestibility: 0.91,
    aa: [21, 36, 69, 17, 36, 93, 26, 10, 42],
    aliases: ["wheat gluten","vital wheat gluten","seitan","wheat protein isolate","wheat protein","hydrolyzed wheat protein"]
  },
  {
    key: "collagen",
    name: "Collagen / gelatin",
    digestibility: 0.99,
    aa: [7, 13, 28, 36, 8, 36, 18, 0, 25],
    aliases: ["collagen peptides","hydrolyzed collagen","collagen protein","bovine collagen","marine collagen","collagen","gelatin","gelatine","hydrolyzed gelatin"]
  },
  {
    key: "hemp",
    name: "Hemp protein",
    digestibility: 0.87,
    aa: [26, 40, 65, 38, 41, 83, 36, 12, 50],
    aliases: ["hemp protein","hemp seed protein","hemp heart","hemp seed"]
  },
  {
    key: "beef",
    name: "Beef / meat protein",
    digestibility: 0.98,
    aa: [34, 46, 81, 86, 38, 78, 45, 10, 51],
    aliases: ["beef protein isolate","beef protein","hydrolyzed beef","beef","chicken","turkey","pork"]
  },
  {
    key: "potato",
    name: "Potato protein",
    digestibility: 0.92,
    aa: [22, 50, 83, 77, 36, 100, 50, 15, 60],
    aliases: ["potato protein isolate","potato protein"]
  },
  {
    key: "pumpkin",
    name: "Pumpkin seed protein",
    digestibility: 0.85,
    aa: [25, 43, 73, 46, 32, 85, 33, 16, 51],
    aliases: ["pumpkin seed protein","pumpkin protein","pumpkin seed"]
  },
  {
    key: "oat",
    name: "Oat protein",
    digestibility: 0.86,
    aa: [22, 39, 74, 42, 50, 90, 33, 13, 53],
    aliases: ["oat protein","oat flour","oats","whole grain oats","rolled oats","oat bran"]
  },
  {
    key: "chickpea",
    name: "Chickpea protein",
    digestibility: 0.88,
    aa: [27, 43, 71, 67, 25, 92, 37, 10, 42],
    aliases: ["chickpea protein","chickpea flour","garbanzo","chickpea"]
  },
  {
    key: "almond",
    name: "Almond protein",
    digestibility: 0.85,
    aa: [26, 36, 72, 29, 36, 88, 32, 10, 42],
    aliases: ["almond protein","almond butter","almond flour","almonds","almond"]
  },
  {
    key: "peanut",
    name: "Peanut protein",
    digestibility: 0.88,
    aa: [25, 35, 66, 36, 25, 100, 33, 10, 42],
    aliases: ["peanut protein","peanut flour","peanut butter","peanuts","peanut"]
  },
  {
    key: "sunflower",
    name: "Sunflower seed protein",
    digestibility: 0.85,
    aa: [25, 45, 67, 36, 45, 85, 37, 13, 52],
    aliases: ["sunflower protein","sunflower seed butter","sunflower butter","sunflower seed"]
  },
  {
    key: "fava",
    name: "Fava bean protein",
    digestibility: 0.88,
    aa: [26, 42, 74, 64, 21, 83, 36, 9, 45],
    aliases: ["fava bean protein","faba bean protein","fava bean","faba"]
  },
  {
    key: "soy_whole",
    name: "Soybeans / edamame",
    digestibility: 0.91,
    aa: [26, 48, 80, 62, 25, 89, 38, 13, 48],
    aliases: ["soybeans","edamame","soy flour","tofu"]
  },
];

// Free amino acids and nitrogen-bearing additives. They raise the protein number
// measured by nitrogen analysis without adding usable protein.
export const SPIKE_AGENTS = [
  {
    m: "glycine",
    n: "Glycine"
  },
  {
    m: "taurine",
    n: "Taurine"
  },
  {
    m: "creatine",
    n: "Creatine"
  },
  {
    m: "l-glycine",
    n: "Glycine"
  },
  {
    m: "beta-alanine",
    n: "Beta-alanine"
  },
  {
    m: "l-alanine",
    n: "Alanine"
  },
  {
    m: "l-arginine",
    n: "Arginine"
  },
  {
    m: "l-glutamine",
    n: "Glutamine"
  },
  {
    m: "glutamine",
    n: "Glutamine"
  },
  {
    m: "l-citrulline",
    n: "Citrulline"
  },
  {
    m: "betaine",
    n: "Betaine"
  }
];

// Added single amino acids. Often legitimate fortification, still nitrogen.
export const ADDED_AMINO_ACIDS = [
  {
    m: "l-leucine",
    n: "Leucine"
  },
  {
    m: "l-isoleucine",
    n: "Isoleucine"
  },
  {
    m: "l-valine",
    n: "Valine"
  },
  {
    m: "l-lysine",
    n: "Lysine"
  },
  {
    m: "l-methionine",
    n: "Methionine"
  },
  {
    m: "l-tryptophan",
    n: "Tryptophan"
  },
  {
    m: "l-threonine",
    n: "Threonine"
  }
];
