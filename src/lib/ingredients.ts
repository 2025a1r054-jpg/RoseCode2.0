import ingredientsJson from "@/data/ingredients.json";
import type { CompositeIngredientMatch, IngredientRecord } from "./types";

interface RawIngredientsPayload {
  _metadata?: {
    version?: string;
    description?: string;
    last_updated?: string;
    total_ingredients?: number;
    total_canonical_ingredients?: number;
  };
  ingredients: IngredientRecord[];
}

const payload = ingredientsJson as RawIngredientsPayload;

const ALL_INGREDIENTS: IngredientRecord[] = Array.isArray(payload.ingredients)
  ? payload.ingredients
  : [];

const PHA_CATEGORY_TERM: IngredientRecord = {
  id: "pha_category",
  name: "Polyhydroxy Acids (PHA)",
  category: "Educational Category / Chemical Class",
  is_category: true,
  functions: ["gentle_exfoliant", "humectant", "skin_conditioning"],
  representative_members: ["Gluconolactone", "Lactobionic Acid", "Maltobionic Acid"],
  skin_relevance: {
    beneficial_for_types: ["sensitive", "dry", "reactive", "normal"],
    targeted_concerns: ["uneven_texture", "dullness", "dryness"],
    considerations:
      "An umbrella chemical class of second-generation hydroxy acids featuring multiple hydroxyl groups. Because of their larger molecular dimensions compared to alpha-hydroxy acids (AHAs), PHAs penetrate the stratum corneum more gradually, providing gentle surface desquamation and humectant benefits with lower irritation.",
  },
  hair_relevance: {
    beneficial_for_patterns: ["straight", "wavy", "curly", "coily"],
    beneficial_for_scalp: ["sensitive", "dry"],
    targeted_concerns: ["scalp_hydration", "scalp_exfoliation"],
    considerations:
      "Loosens dry dead skin flakes on sensitive scalps with minimal irritation.",
  },
  potential_cautions: [
    "This term designates a chemical category rather than a specific formulation substance. Check product ingredient listings for individual PHAs such as Gluconolactone or Lactobionic Acid.",
  ],
  evidence_notes:
    "Dermatological clinical trials show that polyhydroxy acids deliver superficial smoothing benefits comparable to traditional AHAs while maintaining skin barrier integrity and exhibiting lower sensory stinging.",
  confidence_or_evidence_level: "High (Dermatological category literature)",
  limitations: "Refers to an umbrella category term rather than a single discrete chemical ingredient.",
  source_references: [
    {
      title: "A review of polyhydroxy acids (PHAs) and their applications in dermatology",
      url: "https://pubmed.ncbi.nlm.nih.gov/15002656/",
      notes:
        "Dermatologic Surgery clinical review on the mechanisms, barrier preservation, and exfoliation characteristics of the PHA class.",
    },
  ],
  aliases: ["pha", "polyhydroxy acid", "polyhydroxy acids", "polyhydroxy acid (pha)"],
};

const PHA_NORM_TERMS = new Set([
  "pha",
  "polyhydroxy acid",
  "polyhydroxy acids",
  "polyhydroxy acid pha",
  "polyhydroxy acid (pha)",
  "polyhydroxy acids (pha)",
]);

export function normalizeIngredientName(name: string): string {
  if (typeof name !== "string") return "";
  let cleaned = name.trim().toLowerCase();
  cleaned = cleaned
    .replaceAll("\u201c", '"')
    .replaceAll("\u201d", '"')
    .replaceAll("\u2018", "'")
    .replaceAll("\u2019", "'");
  cleaned = cleaned.replace(/\s+/g, " ");
  cleaned = cleaned.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
  cleaned = cleaned.replace(/^[,.\-*•;"']+/, "").replace(/[,.\-*•;"']+$/, "");
  return cleaned.trim();
}

export function normalizeSpelling(term: string): string {
  if (typeof term !== "string") return "";
  let t = term.toLowerCase();
  t = t.replace(/\bsulph/g, "sulf");
  t = t
    .replaceAll("sulphate", "sulfate")
    .replaceAll("sulphite", "sulfite")
    .replaceAll("sulphide", "sulfide")
    .replaceAll("aluminium", "aluminum")
    .replaceAll("colour", "color");
  return t;
}

const INGREDIENTS_BY_ID = new Map<string, IngredientRecord>();
const NAME_TO_ID = new Map<string, string>();

for (const item of ALL_INGREDIENTS) {
  INGREDIENTS_BY_ID.set(item.id, item);

  const canonNorm = normalizeIngredientName(item.name);
  if (canonNorm) {
    NAME_TO_ID.set(canonNorm, item.id);
    const spelled = normalizeSpelling(canonNorm);
    if (spelled !== canonNorm) {
      NAME_TO_ID.set(spelled, item.id);
    }
  }

  for (const alias of item.aliases ?? []) {
    const aliasNorm = normalizeIngredientName(alias);
    if (aliasNorm) {
      NAME_TO_ID.set(aliasNorm, item.id);
      const spelledAlias = normalizeSpelling(aliasNorm);
      if (spelledAlias !== aliasNorm) {
        NAME_TO_ID.set(spelledAlias, item.id);
      }
    }
  }
}

export function getIngredientById(id: string): IngredientRecord | undefined {
  return INGREDIENTS_BY_ID.get(id);
}

export function getAllIngredients(): IngredientRecord[] {
  return ALL_INGREDIENTS;
}

export function getIngredientCatalogMetadata() {
  return {
    totalIngredients: ALL_INGREDIENTS.length,
    version: payload._metadata?.version ?? "2.1.0",
    lastUpdated: payload._metadata?.last_updated ?? "2026-10-17",
  };
}

export function lookupCategoryTerm(query: string): IngredientRecord | null {
  const norm = normalizeIngredientName(query);
  if (PHA_NORM_TERMS.has(norm)) {
    return PHA_CATEGORY_TERM;
  }
  return null;
}

export function lookupIngredient(query: string): IngredientRecord | null {
  const normalized = normalizeIngredientName(query);
  if (!normalized) return null;

  const categoryTerm = lookupCategoryTerm(query);
  if (categoryTerm) return categoryTerm;

  const directId = NAME_TO_ID.get(normalized);
  if (directId) {
    return INGREDIENTS_BY_ID.get(directId) ?? null;
  }

  const spelledNorm = normalizeSpelling(normalized);
  const spelledId = NAME_TO_ID.get(spelledNorm);
  if (spelledId) {
    return INGREDIENTS_BY_ID.get(spelledId) ?? null;
  }

  // Parenthetical INCI synonyms: e.g. 'Water (Aqua)'
  if (normalized.includes("(") && normalized.endsWith(")")) {
    const match = normalized.match(/^(.*?)\s*\((.*?)\)$/);
    if (match) {
      const outer = normalizeIngredientName(match[1]);
      const inner = normalizeIngredientName(match[2]);
      const candidates = [
        outer,
        normalizeSpelling(outer),
        inner,
        normalizeSpelling(inner),
      ];
      for (const candidate of candidates) {
        if (candidate && NAME_TO_ID.has(candidate)) {
          return INGREDIENTS_BY_ID.get(NAME_TO_ID.get(candidate)!) ?? null;
        }
      }
    }
  }

  // Botanical format with internal parentheses: e.g. 'Argania Spinosa (Argan) Kernel Oil'
  if (normalized.includes("(") && normalized.includes(")")) {
    const stripped = normalizeIngredientName(normalized.replace(/\(.*?\)/g, ""));
    if (stripped) {
      for (const candidate of [stripped, normalizeSpelling(stripped)]) {
        if (NAME_TO_ID.has(candidate)) {
          return INGREDIENTS_BY_ID.get(NAME_TO_ID.get(candidate)!) ?? null;
        }
      }
    }
  }

  // Slash-separated synonyms: e.g. 'Aqua/Water/Eau'
  if (
    normalized.includes("/") &&
    !normalized.includes("crosspolymer") &&
    !normalized.includes("copolymer") &&
    !normalized.includes("peg/")
  ) {
    const parts = normalized
      .split("/")
      .map((p) => normalizeIngredientName(p))
      .filter(Boolean);
    const matchedIds: string[] = [];
    for (const part of parts) {
      for (const cand of [part, normalizeSpelling(part)]) {
        if (NAME_TO_ID.has(cand)) {
          matchedIds.push(NAME_TO_ID.get(cand)!);
          break;
        }
      }
    }
    if (matchedIds.length > 0 && new Set(matchedIds).size === 1) {
      return INGREDIENTS_BY_ID.get(matchedIds[0]) ?? null;
    }
  }

  // Trailing percentage stripping: e.g. 'Glycerin 99%'
  const noPct = normalized.replace(/\s+\d+(?:\.\d+)?%\s*$/, "").trim();
  if (noPct) {
    for (const cand of [noPct, normalizeSpelling(noPct)]) {
      if (NAME_TO_ID.has(cand)) {
        return INGREDIENTS_BY_ID.get(NAME_TO_ID.get(cand)!) ?? null;
      }
    }
  }

  return null;
}

export function decomposeComposite(query: string): CompositeIngredientMatch | null {
  if (typeof query !== "string" || !query.trim()) return null;
  if (lookupIngredient(query) !== null) return null;

  const cleanQ = query.trim();
  const lowerQ = cleanQ.toLowerCase();
  const isCopolymer =
    lowerQ.includes("crosspolymer") ||
    lowerQ.includes("copolymer") ||
    lowerQ.includes("peg/");

  let tokens = cleanQ
    .split(/\s*\((?:and|&)\)\s*|\s+and\s+|\s*&\s*|\s*\+\s*/i)
    .map((t) => t.trim().replace(/^[,;]+|[,;]+$/g, ""))
    .filter(Boolean);

  if (tokens.length <= 1 && cleanQ.includes("/") && !isCopolymer) {
    const slashTokens = cleanQ
      .split("/")
      .map((t) => t.trim().replace(/^[,;]+|[,;]+$/g, ""))
      .filter(Boolean);
    if (slashTokens.length > 1) {
      const matchedIds = new Set<string>();
      for (const st of slashTokens) {
        const m = lookupIngredient(st);
        if (m) matchedIds.add(m.id);
      }
      if (matchedIds.size > 1) {
        tokens = slashTokens;
      }
    }
  }

  if (tokens.length < 2) return null;

  const expanded: string[] = [];
  for (const token of tokens) {
    if (lookupIngredient(token) !== null) {
      expanded.push(token);
    } else if (token.includes(",")) {
      const subParts = token
        .split(",")
        .map((p) => p.trim().replace(/^;+|;+$/g, ""))
        .filter(Boolean);
      if (subParts.some((p) => lookupIngredient(p) !== null)) {
        expanded.push(...subParts);
      } else {
        expanded.push(token);
      }
    } else {
      expanded.push(token);
    }
  }

  const recognized: IngredientRecord[] = [];
  const unrecognized: string[] = [];
  const seenIds = new Set<string>();

  for (const token of expanded) {
    const match = lookupIngredient(token);
    if (match) {
      if (!seenIds.has(match.id)) {
        seenIds.add(match.id);
        recognized.push(match);
      }
    } else {
      unrecognized.push(token);
    }
  }

  if (recognized.length === 0) return null;

  return {
    raw_input: query,
    component_names: expanded,
    recognized_ingredients: recognized,
    unrecognized_parts: unrecognized,
    is_fully_recognized: unrecognized.length === 0 && recognized.length > 0,
    is_partially_recognized: unrecognized.length > 0 && recognized.length > 0,
  };
}

export function parseIngredientInput(rawInput: string | string[]): string[] {
  if (!rawInput) return [];

  const tokens: string[] = [];
  if (typeof rawInput === "string") {
    // Strip optional leading INCI header like "Ingredients:"
    const stripped = rawInput.replace(/^\s*(?:ingredients?|inci)\s*:\s*/i, "");
    const parts = stripped.split(/[,;\n\r]+/);
    for (const part of parts) {
      const cleaned = part.trim();
      if (cleaned) tokens.push(cleaned);
    }
  } else if (Array.isArray(rawInput)) {
    for (const item of rawInput) {
      if (typeof item === "string" && item.trim()) {
        tokens.push(item.trim());
      }
    }
  }

  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const token of tokens) {
    const norm = normalizeIngredientName(token);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      deduped.push(token);
    }
  }
  return deduped;
}
