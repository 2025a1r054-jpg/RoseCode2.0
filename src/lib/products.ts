import productsJson from "@/data/products.json";
import {
  analyzeHair,
  analyzeSkin,
  normalizeHairConcernOrGoal,
  normalizeSkinConcern,
} from "./analyzer";
import { lookupIngredient, normalizeIngredientName } from "./ingredients";
import type {
  CatalogProduct,
  Domain,
  HairProfile,
  ProductAssistantResult,
  ProductRecommendation,
  SkinProfile,
} from "./types";

interface RawProductsPayload {
  _metadata?: {
    version?: string;
    description?: string;
    currency?: string;
    last_updated?: string;
    total_products?: number;
  };
  products: CatalogProduct[];
}

const payload = productsJson as RawProductsPayload;
const ALL_PRODUCTS: CatalogProduct[] = Array.isArray(payload.products) ? payload.products : [];

export const UMBRELLA_AVOID_GROUPS: Record<string, Set<string>> = {
  silicone: new Set([
    "dimethicone",
    "amodimethicone",
    "dimethiconol",
    "cyclopentasiloxane",
    "cyclomethicone",
    "caprylyl methicone",
  ]),
  silicones: new Set([
    "dimethicone",
    "amodimethicone",
    "dimethiconol",
    "cyclopentasiloxane",
    "cyclomethicone",
    "caprylyl methicone",
  ]),
  sulfate: new Set([
    "sodium lauryl sulfate",
    "sodium laureth sulfate",
    "sodium coco sulfate",
    "ammonium lauryl sulfate",
  ]),
  sulfates: new Set([
    "sodium lauryl sulfate",
    "sodium laureth sulfate",
    "sodium coco sulfate",
    "ammonium lauryl sulfate",
  ]),
  sulphate: new Set([
    "sodium lauryl sulfate",
    "sodium laureth sulfate",
    "sodium coco sulfate",
    "ammonium lauryl sulfate",
  ]),
  sulphates: new Set([
    "sodium lauryl sulfate",
    "sodium laureth sulfate",
    "sodium coco sulfate",
    "ammonium lauryl sulfate",
  ]),
  paraben: new Set(["methylparaben", "propylparaben", "butylparaben", "ethylparaben"]),
  parabens: new Set(["methylparaben", "propylparaben", "butylparaben", "ethylparaben"]),
  fragrance: new Set([
    "fragrance",
    "parfum",
    "linalool",
    "limonene",
    "citronellol",
    "geraniol",
    "eugenol",
  ]),
  parfum: new Set([
    "fragrance",
    "parfum",
    "linalool",
    "limonene",
    "citronellol",
    "geraniol",
    "eugenol",
  ]),
};

export function getAllCatalogProducts(): CatalogProduct[] {
  return ALL_PRODUCTS;
}

export function getCatalogMetadata() {
  return {
    totalProducts: ALL_PRODUCTS.length,
    currency: payload._metadata?.currency ?? "INR",
    lastUpdated: payload._metadata?.last_updated ?? "2026-12-06",
  };
}

export function getProductCategories(domain?: Domain): string[] {
  const cats = new Set<string>();
  for (const p of ALL_PRODUCTS) {
    if (domain && p.domain !== domain) continue;
    if (p.category) cats.add(p.category);
  }
  return ["All Categories", ...Array.from(cats).sort()];
}

export function formatProductPrice(product: CatalogProduct): string {
  const price = product.price_inr;
  const status = String(product.price_status || "indicative").toLowerCase();
  if (price === null || price === undefined || status === "unavailable") {
    return "Price unavailable";
  }
  const amount = Math.round(Number(price));
  if (!Number.isFinite(amount)) return "Price unavailable";
  const formatted = amount.toLocaleString("en-IN");
  if (status === "verified") {
    return `₹${formatted} (Verified MRP)`;
  }
  return `₹${formatted} (Indicative · Unverified MRP)`;
}

function normalizeTypeToken(value: string): string {
  const low = (value || "").toLowerCase().trim();
  for (const candidate of [
    "straight",
    "wavy",
    "curly",
    "coily",
    "oily",
    "dry",
    "normal",
    "combination",
    "sensitive",
  ]) {
    if (low.includes(candidate)) return candidate;
  }
  if (low.includes("not sure") || low.includes("not_sure")) return "not_sure";
  return low;
}

function findAvoidedIngredientConflict(
  product: CatalogProduct,
  avoidTerms: string[],
): string | null {
  if (avoidTerms.length === 0) return null;

  const ingredients = [
    ...(product.relevant_ingredients ?? []),
    ...(product.key_highlights ?? []),
  ];
  const normIngredients = ingredients
    .filter((x) => typeof x === "string" && x.trim().length > 0)
    .map((x) => normalizeIngredientName(x));

  const productIngIds = new Set<string>();
  for (const ing of ingredients) {
    const matched = lookupIngredient(ing);
    if (matched?.id) productIngIds.add(matched.id);
  }

  for (const rawTerm of avoidTerms) {
    const term = (rawTerm || "").trim();
    if (!term) continue;
    const termNorm = normalizeIngredientName(term);
    if (!termNorm) continue;

    for (const ingNorm of normIngredients) {
      if (termNorm === ingNorm || ingNorm.split(/\s+/).includes(termNorm)) {
        return term;
      }
    }

    const groupMembers = UMBRELLA_AVOID_GROUPS[termNorm];
    if (groupMembers) {
      for (const ingNorm of normIngredients) {
        if (
          groupMembers.has(ingNorm) ||
          Array.from(groupMembers).some((member) => ingNorm.includes(member))
        ) {
          return term;
        }
      }
    }

    const termMatch = lookupIngredient(term);
    if (termMatch && productIngIds.has(termMatch.id)) {
      return term;
    }
  }

  return null;
}

export function recommendCatalogProducts(options: {
  domain: Domain;
  userType: string;
  scalpType?: string;
  concerns: string[];
  category?: string;
  maxBudgetInr: number | null;
  avoidIngredients?: string[];
  knownSensitivities?: string[];
  mainGoal?: string;
  includeUnavailablePrice?: boolean;
}): ProductAssistantResult {
  const {
    domain,
    userType,
    scalpType = "normal",
    concerns,
    category = "All Categories",
    maxBudgetInr,
    avoidIngredients = [],
    knownSensitivities = [],
    mainGoal = "",
    includeUnavailablePrice = false,
  } = options;

  const domainNorm: Domain = domain === "hair" ? "hair" : "skin";
  const typeNorm = normalizeTypeToken(userType);
  const scalpNorm = normalizeTypeToken(scalpType);
  const combinedAvoids = [...avoidIngredients, ...knownSensitivities]
    .map((x) => x.trim())
    .filter(Boolean);

  const normalizedConcerns = new Set<string>();
  if (domainNorm === "skin") {
    for (const c of concerns) {
      if (c) normalizedConcerns.add(normalizeSkinConcern(c));
    }
    if (mainGoal) {
      const g = mainGoal.toLowerCase();
      if (g.includes("barrier")) normalizedConcerns.add("barrier_support");
      if (g.includes("hydrat")) normalizedConcerns.add("dehydration");
      if (g.includes("blemish") || g.includes("acne")) normalizedConcerns.add("blemishes");
      if (g.includes("bright") || g.includes("tone")) normalizedConcerns.add("uneven_tone");
      if (g.includes("sooth") || g.includes("redness")) normalizedConcerns.add("redness_sensitivity");
      if (g.includes("texture")) normalizedConcerns.add("rough_texture");
    }
  } else {
    for (const c of concerns) {
      if (c) normalizedConcerns.add(normalizeHairConcernOrGoal(c));
    }
    if (mainGoal) {
      normalizedConcerns.add(normalizeHairConcernOrGoal(mainGoal));
    }
  }

  const stats: Record<string, number> = {
    domain_mismatch: 0,
    category_mismatch: 0,
    over_budget: 0,
    unavailable_price: 0,
    avoid_conflict: 0,
    compatibility_mismatch: 0,
  };

  const candidates: Array<{
    score: number;
    product: CatalogProduct;
    matchedConcerns: string[];
    highlights: string[];
    cautions: string[];
    goalActivesCount: number;
  }> = [];

  for (const product of ALL_PRODUCTS) {
    if (product.domain !== domainNorm) {
      stats.domain_mismatch += 1;
      continue;
    }

    if (category && category !== "All Categories" && product.category !== category) {
      stats.category_mismatch += 1;
      continue;
    }

    const rawPrice = product.price_inr;
    const priceStatus = String(product.price_status || "indicative").toLowerCase();
    if (rawPrice === null || rawPrice === undefined || priceStatus === "unavailable") {
      if (!includeUnavailablePrice) {
        stats.unavailable_price += 1;
        continue;
      }
    } else {
      const priceVal = Number(rawPrice);
      if (!Number.isFinite(priceVal)) {
        stats.unavailable_price += 1;
        continue;
      }
      if (maxBudgetInr !== null && priceVal > maxBudgetInr) {
        stats.over_budget += 1;
        continue;
      }
    }

    if (findAvoidedIngredientConflict(product, combinedAvoids) !== null) {
      stats.avoid_conflict += 1;
      continue;
    }

    const compat = product.compatibility ?? {
      skin_types: [],
      hair_patterns: [],
      scalp_types: [],
    };
    let score = 0;

    if (domainNorm === "skin") {
      const supported = compat.skin_types ?? [];
      if (typeNorm === "not_sure" || supported.length === 0 || supported.includes(typeNorm)) {
        score += 2.0;
      } else {
        stats.compatibility_mismatch += 1;
        continue;
      }
    } else {
      const supportedPatterns = compat.hair_patterns ?? [];
      const supportedScalps = compat.scalp_types ?? [];
      if (
        typeNorm === "not_sure" ||
        supportedPatterns.length === 0 ||
        supportedPatterns.includes(typeNorm)
      ) {
        score += 1.5;
      } else {
        stats.compatibility_mismatch += 1;
        continue;
      }
      if (
        scalpNorm === "not_sure" ||
        supportedScalps.length === 0 ||
        supportedScalps.includes(scalpNorm)
      ) {
        score += 1.0;
      } else {
        stats.compatibility_mismatch += 1;
        continue;
      }
    }

    const productConcerns = new Set(product.concerns_addressed ?? []);
    const matchedConcerns = Array.from(normalizedConcerns)
      .filter((c) => productConcerns.has(c))
      .sort();
    score += matchedConcerns.length * 4.0;

    const ingList = product.relevant_ingredients ?? [];
    const report =
      domainNorm === "skin"
        ? analyzeSkin(ingList, {
            skin_type: typeNorm,
            concerns: [...concerns],
            product_category: product.category || "other",
            main_goal: mainGoal,
            avoid_ingredients: avoidIngredients,
            known_sensitivities: knownSensitivities,
          } satisfies SkinProfile)
        : analyzeHair(ingList, {
            hair_pattern: typeNorm,
            scalp_type: scalpNorm,
            hair_characteristics: [],
            concerns: [...concerns],
            hair_goals: mainGoal ? [mainGoal] : [...concerns],
            product_category: product.category || "other",
            avoid_ingredients: avoidIngredients,
            known_sensitivities: knownSensitivities,
          } satisfies HairProfile);

    if (report.items.some((it) => it.category === "User Preference Conflict")) {
      stats.avoid_conflict += 1;
      continue;
    }

    const goalActives = report.items
      .filter((it) => it.category === "Matches Selected Goal")
      .map((it) => it.canonical_name);
    const concernFlags = report.items
      .filter((it) => it.category === "Potential Concern")
      .map((it) => it.canonical_name);

    score += Math.min(3.5, goalActives.length * 0.7);
    score -= concernFlags.length * 0.8;

    if (normalizedConcerns.size > 0 && matchedConcerns.length === 0 && goalActives.length === 0) {
      continue;
    }

    if (priceStatus === "verified") {
      score += 0.2;
    }

    const highlights = product.key_highlights?.length
      ? product.key_highlights
      : goalActives.length > 0
        ? goalActives
        : ingList.slice(0, 4);

    const cautions = [...(product.cautions ?? [])];
    if (concernFlags.length > 0) {
      cautions.push(
        `Profile note: formula contains ${concernFlags.join(", ")} — verify tolerance with patch testing.`,
      );
    }

    candidates.push({
      score,
      product,
      matchedConcerns,
      highlights,
      cautions,
      goalActivesCount: goalActives.length,
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.product.price_inr ?? 99999) - (b.product.price_inr ?? 99999);
  });

  const top = candidates.slice(0, 8);
  const disclaimer =
    "Educational catalog guidance only: product recommendations reflect curated ingredient and price metadata and do not constitute medical prescriptions. Verify current brand MRPs and full labels before purchase.";

  if (top.length === 0) {
    const reasons: string[] = [];
    if (stats.over_budget > 0 && maxBudgetInr !== null) {
      reasons.push(`${stats.over_budget} exceeded your ₹${maxBudgetInr.toLocaleString("en-IN")} budget`);
    }
    if (stats.avoid_conflict > 0) {
      reasons.push(`${stats.avoid_conflict} contained avoided/sensitivity ingredients`);
    }
    if (stats.compatibility_mismatch > 0) {
      reasons.push(`${stats.compatibility_mismatch} did not match your ${domainNorm} profile type`);
    }
    if (stats.category_mismatch > 0 && category !== "All Categories") {
      reasons.push(`category filter (${category}) narrowed results`);
    }
    const detail = reasons.length > 0 ? ` (${reasons.join("; ")})` : "";
    return {
      recommendations: [],
      overview: "",
      empty_reason:
        `No catalog ${domainNorm}care products matched all strict criteria${detail}. ` +
        "Try adjusting your INR budget, broadening the category to 'All Categories', or updating avoidances.",
      filtered_out_summary: stats,
      disclaimer,
    };
  }

  const recommendations: ProductRecommendation[] = top.map((entry) => {
    const concernLabels = entry.matchedConcerns.map((c) => c.replaceAll("_", " "));
    const highlightPreview = entry.highlights.slice(0, 3).join(", ");
    const rationaleParts: string[] = [];
    if (concernLabels.length > 0) {
      rationaleParts.push(`Targeted for ${concernLabels.join(", ")}`);
    }
    if (highlightPreview) {
      rationaleParts.push(`highlights ${highlightPreview}`);
    }
    if (entry.product.educational_summary) {
      rationaleParts.push(entry.product.educational_summary);
    }

    return {
      product: entry.product,
      score: Math.round(entry.score * 100) / 100,
      price_display: formatProductPrice(entry.product),
      matched_concerns: entry.matchedConcerns,
      goal_ingredient_highlights: entry.highlights,
      why_it_matches: rationaleParts.join(" — "),
      cautions: entry.cautions,
    };
  });

  return {
    recommendations,
    overview:
      `Matched ${recommendations.length} curated ${domainNorm}care product(s) from the ${ALL_PRODUCTS.length}-item catalog ` +
      (maxBudgetInr !== null ? `within ₹${maxBudgetInr.toLocaleString("en-IN")} ` : "") +
      `for ${userType}${domainNorm === "hair" ? ` / ${scalpType} scalp` : ""} profile.`,
    empty_reason: "",
    filtered_out_summary: stats,
    disclaimer,
  };
}
