import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeHair, analyzeSkin, compareProducts } from "../src/lib/analyzer";
import {
  decomposeComposite,
  getIngredientCatalogMetadata,
  lookupIngredient,
  parseIngredientInput,
} from "../src/lib/ingredients";
import {
  formatProductPrice,
  getCatalogMetadata,
  recommendCatalogProducts,
} from "../src/lib/products";

test("Curated ingredient and product datasets load cleanly", () => {
  const ingMeta = getIngredientCatalogMetadata();
  const prodMeta = getCatalogMetadata();
  assert.equal(ingMeta.totalIngredients, 225);
  assert.equal(prodMeta.totalProducts, 53);
});

test("Alias, British/American spelling, parenthetical INCI, and composite blend resolution work", () => {
  const water = lookupIngredient("Aqua (Water)");
  assert.ok(water);
  assert.equal(water.id, "water");

  const sulfate = lookupIngredient("Sodium Lauryl Sulphate");
  assert.ok(sulfate);
  assert.equal(sulfate.id, "sodium_lauryl_sulfate");

  const argan = lookupIngredient("Argania Spinosa (Argan) Kernel Oil");
  assert.ok(argan);
  assert.equal(argan.id, "argan_oil");

  const comp = decomposeComposite("Water (and) Butylene Glycol (and) Niacinamide");
  assert.ok(comp);
  assert.equal(comp.recognized_ingredients.length, 3);
});

test("analyzeSkin returns Good match verdict and traces goal ingredients without false concern", () => {
  const report = analyzeSkin(
    ["Water", "Glycerin", "Niacinamide", "Panthenol", "Ceramide NP"],
    {
      skin_type: "oily",
      concerns: ["Barrier Support", "Oiliness"],
      product_category: "serum",
      main_goal: "barrier repair",
      avoid_ingredients: ["Fragrance"],
      known_sensitivities: [],
    },
  );

  assert.equal(report.verdict, "Good match");
  assert.equal(report.category_counts["Potential Concern"], 0);
  assert.equal(report.category_counts["User Preference Conflict"], 0);
  assert.ok(report.category_counts["Matches Selected Goal"] >= 2);
});

test("analyzeSkin flags personal sensitivity and avoidance preferences deterministically", () => {
  const report = analyzeSkin(
    ["Water", "Niacinamide", "Parfum", "Salicylic Acid"],
    {
      skin_type: "sensitive",
      concerns: ["Blemishes"],
      product_category: "serum",
      main_goal: "",
      avoid_ingredients: ["Fragrance"],
      known_sensitivities: ["Salicylic Acid"],
    },
  );

  assert.equal(report.verdict, "Needs review");
  assert.equal(report.category_counts["User Preference Conflict"], 1);
  assert.equal(report.category_counts["Potential Concern"], 1);
});

test("analyzeHair handles curly hair and unknown tokens gracefully without labeling unknowns harmful", () => {
  const report = analyzeHair(
    ["Aqua", "Behentrimonium Chloride", "Cetearyl Alcohol", "Exotic Botanical Blend X99"],
    {
      hair_pattern: "curly",
      scalp_type: "normal",
      hair_characteristics: ["coarse"],
      concerns: ["Frizz", "Conditioning"],
      hair_goals: ["Smooth cuticles"],
      product_category: "conditioner",
      avoid_ingredients: [],
      known_sensitivities: [],
    },
  );

  assert.equal(report.unknown_count, 1);
  const unknownItem = report.items.find((i) => i.category === "Unknown / Unlisted");
  assert.ok(unknownItem);
  assert.match(unknownItem.explanation, /not automatically harmful/i);
});

test("recommendCatalogProducts enforces budget and fragrance avoidance strictly", () => {
  const res = recommendCatalogProducts({
    domain: "skin",
    userType: "oily",
    concerns: ["Barrier Support", "Oiliness"],
    category: "All Categories",
    maxBudgetInr: 600,
    avoidIngredients: ["Fragrance"],
    knownSensitivities: [],
  });

  assert.ok(res.recommendations.length >= 3);
  for (const rec of res.recommendations) {
    assert.ok(rec.product.price_inr !== null && rec.product.price_inr <= 600);
    assert.ok(formatProductPrice(rec.product).includes("₹"));
  }
});

test("compareProducts finds common and unique ingredients without declaring a universal winner", () => {
  const cmp = compareProducts({
    domain: "skin",
    productAName: "Barrier Serum A",
    ingredientsA: parseIngredientInput("Water, Glycerin, Niacinamide, Panthenol"),
    productBName: "Brightening Serum B",
    ingredientsB: parseIngredientInput("Water, Glycerin, Alpha Arbutin, Parfum"),
    skinProfile: {
      skin_type: "sensitive",
      concerns: ["Barrier Support"],
      product_category: "serum",
      main_goal: "",
      avoid_ingredients: ["Fragrance"],
      known_sensitivities: [],
    },
    hairProfile: {
      hair_pattern: "straight",
      scalp_type: "normal",
      hair_characteristics: [],
      concerns: [],
      hair_goals: [],
      product_category: "shampoo",
      avoid_ingredients: [],
      known_sensitivities: [],
    },
  });

  assert.equal(cmp.commonIngredients.length, 2);
  assert.equal(cmp.uniqueToA.length, 2);
  assert.equal(cmp.uniqueToB.length, 2);
  assert.match(cmp.noWinnerNote, /does not declare a universal winner/i);
});
