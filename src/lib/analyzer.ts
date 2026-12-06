import {
  decomposeComposite,
  lookupIngredient,
  normalizeIngredientName,
  parseIngredientInput,
} from "./ingredients";
import type {
  AnalysisCategory,
  AnalysisReport,
  CompatibilityVerdict,
  ComparisonIngredientSummary,
  CompositeIngredientMatch,
  Domain,
  HairProfile,
  IngredientAnalysisItem,
  IngredientRecord,
  ProductComparisonResult,
  SkinProfile,
} from "./types";

const EDUCATIONAL_DISCLAIMER =
  "Rosécode provides educational ingredient information, not medical advice. " +
  "Ingredient effects depend on formulation, concentration, product use, and individual sensitivity. " +
  "A zero-consideration count indicates only that no configured triggers matched your declared profile " +
  "and available database records; it does not guarantee universal safety, allergen absence, or individual tolerance. " +
  "INCI ingredient order cannot determine exact ingredient percentages or finished-product efficacy.";

export function normalizeSkinConcern(concernStr: string): string {
  const s = (concernStr || "").toLowerCase().trim();
  if (s.includes("acne") || s.includes("blemish")) return "blemishes";
  if (s.includes("blackhead") || s.includes("clog") || s.includes("pore")) return "clogged_pores";
  if (s.includes("oil") || s.includes("sebum")) return "oiliness";
  if (s.includes("flak") || s.includes("dryness")) return "dryness";
  if (s.includes("dehydrat")) return "dehydration";
  if (s.includes("red") || s.includes("sensitiv") || s.includes("rosacea")) return "redness_sensitivity";
  if (s.includes("dark spot") || s.includes("hyperpigment") || s.includes("pigment")) return "dark_spots";
  if (s.includes("uneven") || s.includes("tone")) return "uneven_tone";
  if (s.includes("rough") || s.includes("texture")) return "rough_texture";
  if (s.includes("barrier")) return "barrier_support";
  return s;
}

export function normalizeHairConcernOrGoal(text: string): string {
  const s = (text || "").toLowerCase().trim();
  if (s.includes("frizz")) return "frizz";
  if (s.includes("flake") || s.includes("dandruff")) return "dandruff_flaking";
  if (s.includes("breakage") || s.includes("split")) return "hair_breakage";
  if (s.includes("damage") || s.includes("bleach")) return "damaged_hair";
  if (s.includes("tangle") || s.includes("detangl") || s.includes("manageab") || s.includes("comb")) {
    return "manageability";
  }
  if (s.includes("volume") || s.includes("body") || s.includes("lift")) return "volume";
  if (s.includes("scalp comfort") || s.includes("scalp sensitiv")) return "scalp_sensitivity";
  if (s.includes("oily scalp") || s.includes("scalp oil")) return "oily_scalp";
  if (s.includes("moisture") || s.includes("hydrat") || s.includes("dryness")) return "dryness";
  if (s.includes("condition")) return "conditioning";
  if (s.includes("rough") || s.includes("coarse")) return "roughness";
  return s;
}

interface ResolvedTerms {
  normalizedTerms: Set<string>;
  idToTerm: Map<string, string>;
}

function resolvePreferenceTerms(terms: string[]): ResolvedTerms {
  const normalizedTerms = new Set<string>();
  const idToTerm = new Map<string, string>();
  for (const item of terms) {
    const stripped = (item || "").trim();
    if (!stripped) continue;
    normalizedTerms.add(normalizeIngredientName(stripped));
    const matched = lookupIngredient(stripped);
    if (matched?.id && !idToTerm.has(matched.id)) {
      idToTerm.set(matched.id, stripped);
    }
  }
  return { normalizedTerms, idToTerm };
}

function checkKnownSensitivityConflict(
  rawName: string,
  matched: IngredientRecord | null,
  resolved: ResolvedTerms,
): string | null {
  if (resolved.normalizedTerms.size === 0) return null;
  const inputNorm = normalizeIngredientName(rawName);
  if (resolved.normalizedTerms.has(inputNorm)) return rawName;

  if (matched) {
    const canonNorm = normalizeIngredientName(matched.name);
    if (resolved.normalizedTerms.has(canonNorm)) return matched.name;

    for (const alias of matched.aliases ?? []) {
      if (resolved.normalizedTerms.has(normalizeIngredientName(alias))) {
        return matched.name;
      }
    }
    if (matched.id && resolved.idToTerm.has(matched.id)) {
      return matched.name;
    }
  }
  return null;
}

function checkUserAvoidConflict(
  rawName: string,
  matched: IngredientRecord | null,
  resolved: ResolvedTerms,
): string | null {
  if (resolved.normalizedTerms.size === 0) return null;
  const inputNorm = normalizeIngredientName(rawName);
  if (resolved.normalizedTerms.has(inputNorm)) {
    return `You declared a personal preference to avoid '${rawName}'.`;
  }

  if (matched) {
    const canonNorm = normalizeIngredientName(matched.name);
    if (resolved.normalizedTerms.has(canonNorm)) {
      return `You declared a personal preference to avoid '${matched.name}'.`;
    }
    for (const alias of matched.aliases ?? []) {
      if (resolved.normalizedTerms.has(normalizeIngredientName(alias))) {
        return `Matches an alias of '${matched.name}', which you preferred to avoid.`;
      }
    }
    if (matched.id && resolved.idToTerm.has(matched.id)) {
      return `Matches '${matched.name}' (via your preference to avoid '${resolved.idToTerm.get(matched.id)}').`;
    }
  }
  return null;
}

const SKIN_TECH_ACTIVES = new Set([
  "gluconolactone",
  "kojic_acid",
  "malic_acid",
  "lactic_acid",
  "arginine",
  "sodium_lactate",
  "lactobionic_acid",
]);

const SKIN_TECH_SOLVENTS = new Set(["water", "alcohol_denat", "alcohol", "solvent"]);
const SKIN_TECH_PRESERVATIVES = new Set([
  "phenoxyethanol",
  "ethylhexylglycerin",
  "sodium_benzoate",
  "potassium_sorbate",
  "benzyl_alcohol",
  "chlorphenesin",
  "methylchloroisothiazolinone",
  "methylisothiazolinone",
  "diazolidinyl_urea",
  "dmdm_hydantoin",
  "dehydroacetic_acid",
  "caprylyl_glycol",
]);
const SKIN_TECH_BUFFERS = new Set([
  "citric_acid",
  "sodium_hydroxide",
  "disodium_edta",
  "tetrasodium_edta",
  "triethanolamine",
  "aminomethyl_propanol",
  "potassium_hydroxide",
  "tromethamine",
  "tetrasodium_glutamate_diacetate",
]);
const SKIN_TECH_SURFACTANTS = new Set([
  "decyl_glucoside",
  "coco_glucoside",
  "lauryl_glucoside",
  "sodium_lauroyl_sarcosinate",
  "sodium_cocoyl_isethionate",
  "sodium_coco_sulfate",
  "sodium_lauryl_sulfate",
  "sodium_laureth_sulfate",
  "ammonium_lauryl_sulfate",
  "polysorbate_20",
  "polysorbate_60",
  "polysorbate_80",
  "peg_40_hydrogenated_castor_oil",
  "sorbitan_laurate",
  "sorbitan_oleate",
  "sorbitan_stearate",
  "ceteareth_20",
  "steareth_20",
  "steareth_21",
  "trideceth_7",
  "trideceth_8",
  "peg_7_glyceryl_cocoate",
  "sodium_lauroyl_glutamate",
  "cocamidopropyl_betaine",
]);
const SKIN_TECH_POLYMERS = new Set([
  "acrylates_c10_30_alkyl_acrylate_crosspolymer",
  "carbomer",
  "polyacrylamide",
  "hydroxyethylcellulose",
  "magnesium_sulfate",
  "magnesium_aluminum_silicate",
  "ammonium_acryloyldimethyltaurate_vp_copolymer",
  "xanthan_gum",
]);
const VOLATILE_CARRIERS = new Set([
  "cyclopentasiloxane",
  "cyclomethicone",
  "c13_16_isoparaffin",
  "isohexadecane",
  "isododecane",
]);

function isTechnicalSkinIngredient(item: IngredientRecord): boolean {
  const category = item.category || "";
  const functions = item.functions || [];
  const itemId = item.id || "";

  if (
    SKIN_TECH_ACTIVES.has(itemId) ||
    functions.some((f) => ["chemical_exfoliant", "gentle_exfoliant", "tyrosinase_inhibition"].includes(f))
  ) {
    return false;
  }

  if (SKIN_TECH_SOLVENTS.has(itemId) || category === "Solvent") return true;
  if (
    SKIN_TECH_PRESERVATIVES.has(itemId) ||
    functions.includes("preservative") ||
    functions.includes("preservative_booster") ||
    functions.includes("antimicrobial_preservative") ||
    category.includes("Preservative")
  ) {
    return true;
  }
  if (
    SKIN_TECH_BUFFERS.has(itemId) ||
    functions.includes("chelating_agent") ||
    functions.includes("ph_buffer") ||
    functions.includes("ph_adjuster") ||
    category.includes("pH Adjuster") ||
    category.includes("Chelating Agent")
  ) {
    return true;
  }
  if (
    SKIN_TECH_SURFACTANTS.has(itemId) ||
    [
      "Mild Non-Ionic Surfactant",
      "Anionic Surfactant",
      "Amphoteric Surfactant",
      "Natural Alkyl Sulfate Blend",
      "Alkyl Sulfate Surfactant",
      "Non-Ionic Emulsifier / Ethoxylated Surfactant",
      "Non-Ionic Thickener / Surfactant",
      "Non-Ionic Emulsifier",
    ].includes(category)
  ) {
    return true;
  }
  if (
    SKIN_TECH_POLYMERS.has(itemId) ||
    [
      "Polymeric Emulsifier / Rheology Modifier",
      "Synthetic Polymer / Film Former",
      "Water-Soluble Polymer / Rheology Modifier",
      "Inorganic Mineral Salt / Emulsion Stabilizer",
      "Polysaccharide Rheology Modifier / Thickener",
    ].includes(category)
  ) {
    return true;
  }
  if (
    VOLATILE_CARRIERS.has(itemId) ||
    [
      "Volatile Silicone Emollient",
      "Hydrocarbon Solvent / Light Emollient",
      "Branched Hydrocarbon Emollient",
    ].includes(category)
  ) {
    return true;
  }
  return false;
}

const HAIR_TECH_SOLVENTS = new Set([
  "water",
  "alcohol_denat",
  "butylene_glycol",
  "propylene_glycol",
  "dipropylene_glycol",
  "pentylene_glycol",
  "propanediol",
]);
const HAIR_TECH_PRESERVATIVES = new Set([
  "phenoxyethanol",
  "ethylhexylglycerin",
  "sodium_benzoate",
  "potassium_sorbate",
  "benzyl_alcohol",
  "chlorphenesin",
  "methylchloroisothiazolinone",
  "methylisothiazolinone",
]);
const HAIR_TECH_BUFFERS = new Set([
  "citric_acid",
  "sodium_hydroxide",
  "disodium_edta",
  "tetrasodium_edta",
  "triethanolamine",
]);
const HAIR_TECH_SURFACTANTS = new Set([
  "decyl_glucoside",
  "coco_glucoside",
  "sodium_lauroyl_sarcosinate",
  "sodium_cocoyl_isethionate",
  "cocamidopropyl_betaine",
  "sodium_coco_sulfate",
  "sodium_lauryl_sulfate",
  "sodium_laureth_sulfate",
  "ammonium_lauryl_sulfate",
  "sodium_c14_16_olefin_sulfonate",
]);
const HAIR_TECH_EMULSIFIERS = new Set([
  "trideceth_7",
  "trideceth_8",
  "sorbeth_230_tetraoleate",
  "sorbitan_laurate",
  "polysorbate_20",
  "polysorbate_60",
  "polysorbate_80",
  "peg_40_hydrogenated_castor_oil",
  "acrylates_c10_30_alkyl_acrylate_crosspolymer",
  "polyacrylamide",
  "carbomer",
]);
const HAIR_TECH_HUMECTANTS = new Set([
  "glycerin",
  "sodium_lactate",
  "pyrrolidone_carboxylic_acid",
  "sodium_pca",
]);

function isTechnicalHairIngredient(item: IngredientRecord): boolean {
  const category = item.category || "";
  const functions = item.functions || [];
  const itemId = item.id || "";

  if (
    HAIR_TECH_SOLVENTS.has(itemId) ||
    ["Solvent", "Humectant / Solvent", "Humectant / Solvent / Penetration Enhancer"].includes(category)
  ) {
    return true;
  }
  if (
    HAIR_TECH_PRESERVATIVES.has(itemId) ||
    functions.includes("preservative") ||
    functions.includes("preservative_booster") ||
    category.includes("Preservative")
  ) {
    return true;
  }
  if (
    HAIR_TECH_BUFFERS.has(itemId) ||
    functions.includes("chelating_agent") ||
    functions.includes("ph_buffer") ||
    functions.includes("ph_adjuster") ||
    category.includes("pH Adjuster") ||
    category.includes("Chelating Agent")
  ) {
    return true;
  }
  if (
    HAIR_TECH_SURFACTANTS.has(itemId) ||
    ([
      "Mild Non-Ionic Surfactant",
      "Anionic Surfactant",
      "Amphoteric Surfactant",
      "Natural Alkyl Sulfate Blend",
      "Alkyl Sulfate Surfactant",
    ].includes(category) &&
      !functions.includes("cationic_surfactant"))
  ) {
    return true;
  }
  if (
    HAIR_TECH_EMULSIFIERS.has(itemId) ||
    [
      "Non-Ionic Emulsifier / Ethoxylated Surfactant",
      "Non-Ionic Thickener / Surfactant",
      "Non-Ionic Emulsifier",
      "Polymeric Emulsifier / Rheology Modifier",
      "Synthetic Polymer / Film Former",
    ].includes(category)
  ) {
    return true;
  }
  if (
    ["tocopheryl_acetate", "bht", "fragrance"].includes(itemId) ||
    ["Antioxidant / Vitamin Derivative", "Fragrance / Masking Agent"].includes(category)
  ) {
    return true;
  }
  if (
    HAIR_TECH_HUMECTANTS.has(itemId) ||
    [
      "Humectant",
      "Humectant / Natural Moisturizing Factor",
      "NMF Humectant / Amino Acid Derivative",
      "Humectant / Buffering Agent",
    ].includes(category)
  ) {
    return true;
  }
  if (
    ["isopropyl_myristate", "glyceryl_stearate_se"].includes(itemId) ||
    ["Ester Emollient / Solvent", "Ester Emollient / Dispersing Agent", "Self-Emulsifying Emollient Base"].includes(
      category,
    )
  ) {
    return true;
  }
  if (
    VOLATILE_CARRIERS.has(itemId) ||
    [
      "Volatile Silicone Emollient",
      "Hydrocarbon Solvent / Light Emollient",
      "Branched Hydrocarbon Emollient",
    ].includes(category)
  ) {
    return true;
  }
  return false;
}

const DARK_SPOT_ACTIVE_IDS = new Set([
  "tranexamic_acid",
  "alpha_arbutin",
  "azelaic_acid",
  "niacinamide",
  "ascorbic_acid",
  "3_o_ethyl_ascorbic_acid",
  "ethyl_ascorbic_acid",
  "sodium_ascorbyl_phosphate",
  "magnesium_ascorbyl_phosphate",
  "kojic_acid",
  "glycolic_acid",
  "glycyrrhiza_glabra_root_extract",
  "licorice_root_extract",
  "retinol",
  "retinal",
]);

function computeSkinGoalMatches(
  m: IngredientRecord,
  normConcerns: Set<string>,
  mainGoalNorm: string,
): string[] {
  const matchedGoals: string[] = [];
  const skinRel = m.skin_relevance;
  const targeted = skinRel?.targeted_concerns ?? [];
  const fn = m.functions ?? [];

  if (
    normConcerns.has("dryness") &&
    (targeted.includes("dryness") || fn.includes("humectant") || fn.includes("occlusive") || fn.includes("emollient"))
  ) {
    matchedGoals.push("replenishes moisture and hydrates dry skin");
  }
  if (
    normConcerns.has("dehydration") &&
    (targeted.includes("dehydration") || fn.includes("humectant") || fn.includes("osmoprotectant") || fn.includes("hydration"))
  ) {
    matchedGoals.push("restores water content to alleviate surface dehydration");
  }
  if (
    normConcerns.has("blemishes") &&
    (targeted.includes("blemishes") ||
      fn.includes("blemish_care") ||
      fn.includes("comedolytic") ||
      ["salicylic_acid", "azelaic_acid", "benzoyl_peroxide", "tea_tree_oil", "zinc_pca"].includes(m.id))
  ) {
    matchedGoals.push("supports blemish care and follicular clarification");
  }
  if (
    normConcerns.has("clogged_pores") &&
    (targeted.includes("clogged_pores") ||
      fn.includes("comedolytic") ||
      fn.includes("pore_clearing") ||
      (fn.includes("exfoliant") && !fn.includes("cleanser")))
  ) {
    matchedGoals.push("helps clear pores and follicular congestion");
  }
  if (
    normConcerns.has("oiliness") &&
    (targeted.includes("oiliness") || fn.includes("sebum_regulation") || fn.includes("sebum_control"))
  ) {
    matchedGoals.push("helps regulate excess oil and maintain non-greasy balance");
  }
  if (
    normConcerns.has("barrier_support") &&
    (targeted.includes("barrier_support") || fn.includes("lipid_replenishment") || fn.includes("barrier_repair"))
  ) {
    matchedGoals.push("reinforces the intercellular skin moisture barrier");
  }
  if (
    normConcerns.has("uneven_tone") &&
    (targeted.includes("uneven_tone") || fn.includes("brightening") || fn.includes("cell_turnover"))
  ) {
    matchedGoals.push("promotes epidermal renewal and improves tone uniformity");
  }
  if (
    normConcerns.has("dark_spots") &&
    (targeted.includes("dark_spots") ||
      targeted.includes("hyperpigmentation") ||
      fn.includes("tyrosinase_inhibition") ||
      fn.includes("pigment_reduction") ||
      DARK_SPOT_ACTIVE_IDS.has(m.id))
  ) {
    matchedGoals.push("aids in addressing dark spots and hyperpigmentation");
  }
  if (
    normConcerns.has("rough_texture") &&
    (targeted.includes("rough_texture") ||
      fn.includes("chemical_exfoliant") ||
      fn.includes("exfoliant") ||
      fn.includes("keratolytic") ||
      fn.includes("desquamation"))
  ) {
    matchedGoals.push("smooths surface roughness and refines epidermal texture");
  }
  if (
    normConcerns.has("redness_sensitivity") &&
    (targeted.includes("sensitivity") || fn.includes("soothing") || fn.includes("anti_inflammatory"))
  ) {
    matchedGoals.push("soothes visible redness and comforts reactive skin");
  }

  if (mainGoalNorm && matchedGoals.length === 0) {
    if (
      mainGoalNorm.includes("barrier") &&
      (targeted.includes("barrier_support") || fn.includes("lipid_replenishment") || fn.includes("barrier_repair"))
    ) {
      matchedGoals.push("directly aligns with your main goal of barrier support");
    } else if (
      mainGoalNorm.includes("hydrat") &&
      (targeted.includes("dehydration") || fn.includes("humectant") || fn.includes("hydration"))
    ) {
      matchedGoals.push("directly aligns with your main goal of intense hydration");
    } else if (
      mainGoalNorm.includes("bright") &&
      (fn.includes("brightening") ||
        fn.includes("tyrosinase_inhibition") ||
        ["niacinamide", "ascorbic_acid", "alpha_arbutin", "tranexamic_acid"].includes(m.id))
    ) {
      matchedGoals.push("directly aligns with your main goal of skin brightening");
    } else if (
      mainGoalNorm.includes("blemish") &&
      (fn.includes("blemish_care") ||
        fn.includes("comedolytic") ||
        ["salicylic_acid", "azelaic_acid", "benzoyl_peroxide"].includes(m.id))
    ) {
      matchedGoals.push("directly aligns with your main goal of blemish control");
    } else if (
      mainGoalNorm.includes("sooth") &&
      (fn.includes("soothing") || fn.includes("anti_inflammatory"))
    ) {
      matchedGoals.push("directly aligns with your main goal of calming and soothing");
    } else if (
      ["sun", "uv", "photoprotect"].some((k) => mainGoalNorm.includes(k)) &&
      (fn.includes("sunscreen_filter") || fn.includes("uv_absorber"))
    ) {
      matchedGoals.push(
        "provides documented UV absorption filter functions (does not infer finished-product SPF rating)",
      );
    }
  }

  return matchedGoals;
}

function computeHairGoalMatches(
  m: IngredientRecord,
  allHairTargets: Set<string>,
  hairPattern: string,
): string[] {
  const matchedGoals: string[] = [];
  const hairRel = m.hair_relevance;
  const targeted = hairRel?.targeted_concerns ?? [];
  const beneficialPatterns = hairRel?.beneficial_for_patterns ?? [];
  const fn = m.functions ?? [];
  const isCurlyOrCoily = ["curly", "coily", "type 3", "type 4"].some((p) =>
    hairPattern.toLowerCase().includes(p),
  );

  if (
    allHairTargets.has("frizz") &&
    (targeted.includes("frizz") ||
      fn.includes("cuticle_smoothing") ||
      fn.includes("frizz_control") ||
      [
        "amodimethicone",
        "gluconamido_amodimethicone",
        "dimethiconol",
        "behentrimonium_chloride",
        "behentrimonium_methosulfate",
        "cetyl_esters",
        "guar_hydroxypropyltrimonium_chloride",
        "polyquaternium_65",
        "polyquaternium_10",
      ].includes(m.id))
  ) {
    matchedGoals.push("smooths the hair cuticle and reduces friction/frizz");
  }

  if (
    allHairTargets.has("dryness") &&
    (targeted.includes("dryness") ||
      targeted.includes("moisture_seal") ||
      [
        "shea_butter",
        "flaxseed_oil",
        "argan_oil",
        "sweet_almond_oil",
        "cetyl_esters",
        "cetearyl_alcohol",
        "cetyl_alcohol",
        "stearyl_alcohol",
        "squalane",
        "caprylic_capric_triglyceride",
      ].includes(m.id))
  ) {
    matchedGoals.push("delivers surface lipid emolliency that softens dry fiber lengths");
  }

  if (allHairTargets.has("conditioning")) {
    if (["behentrimonium_chloride", "behentrimonium_methosulfate", "cetrimonium_chloride"].includes(m.id)) {
      matchedGoals.push("provides substantive cationic conditioning and detangling");
    } else if (
      ["guar_hydroxypropyltrimonium_chloride", "polyquaternium_10", "polyquaternium_65", "polyquaternium_7"].includes(
        m.id,
      ) ||
      fn.includes("cationic_polymer")
    ) {
      matchedGoals.push("provides cationic conditioning and electrostatic combability");
    } else if (["amodimethicone", "gluconamido_amodimethicone", "dimethiconol"].includes(m.id)) {
      matchedGoals.push("provides cuticular silicone conditioning and smoothing");
    } else if (["cetearyl_alcohol", "cetyl_alcohol", "stearyl_alcohol"].includes(m.id)) {
      matchedGoals.push("provides emollient fatty conditioning and fiber softening");
    } else if (
      [
        "hydrolyzed_keratin",
        "hydrolyzed_protein",
        "hydrolyzed_corn_protein",
        "hydrolyzed_soy_protein",
        "hydrolyzed_wheat_protein",
      ].includes(m.id)
    ) {
      matchedGoals.push("provides cuticular protein conditioning and surface peptide support");
    } else if (m.id === "amino_acids") {
      matchedGoals.push("provides amino acid cuticular conditioning and manageability support");
    } else if (targeted.includes("conditioning") && fn.includes("cationic_surfactant")) {
      matchedGoals.push("provides substantive conditioning and detangling");
    }
  }

  if (
    allHairTargets.has("manageability") &&
    (targeted.includes("manageability") ||
      fn.includes("slip_agent") ||
      fn.includes("detangling") ||
      fn.includes("anti_static"))
  ) {
    matchedGoals.push("improves slip and detangles knots for easier manageability");
  }

  if (
    allHairTargets.has("hair_breakage") &&
    (targeted.includes("hair_breakage") ||
      targeted.includes("breakage") ||
      fn.includes("protein") ||
      fn.includes("hair_strengthening_support") ||
      [
        "hydrolyzed_keratin",
        "hydrolyzed_corn_protein",
        "hydrolyzed_soy_protein",
        "hydrolyzed_wheat_protein",
        "amino_acids",
      ].includes(m.id))
  ) {
    matchedGoals.push("helps reduce combing friction, which can minimize mechanical breakage");
  }

  if (
    allHairTargets.has("damaged_hair") &&
    (targeted.includes("damaged_hair") ||
      targeted.includes("damage") ||
      [
        "amodimethicone",
        "gluconamido_amodimethicone",
        "hydrolyzed_keratin",
        "hydrolyzed_corn_protein",
        "hydrolyzed_soy_protein",
        "hydrolyzed_wheat_protein",
        "amino_acids",
      ].includes(m.id))
  ) {
    matchedGoals.push("aids in coating and protecting porous, damaged cuticles");
  }

  if (
    allHairTargets.has("dandruff_flaking") &&
    (targeted.includes("dandruff_flaking") || targeted.includes("flaking") || fn.includes("anti_dandruff"))
  ) {
    matchedGoals.push("addresses scalp flaking and helps balance microflora");
  }

  if (
    allHairTargets.has("roughness") &&
    (targeted.includes("roughness") ||
      fn.includes("smoothing") ||
      ["cetearyl_alcohol", "cetyl_esters", "shea_butter", "flaxseed_oil", "argan_oil"].includes(m.id))
  ) {
    matchedGoals.push("smooths rough hair cuticles for softer texture");
  }

  if (
    allHairTargets.has("volume") &&
    (targeted.includes("volume") || fn.includes("volume") || fn.includes("light_conditioning"))
  ) {
    matchedGoals.push("supports lightweight fiber body and volume without weighing hair down");
  }

  if (
    allHairTargets.has("scalp_sensitivity") &&
    (targeted.includes("sensitivity") || fn.includes("soothing") || fn.includes("anti_inflammatory"))
  ) {
    matchedGoals.push("soothes and comforts delicate scalp skin");
  }

  if (
    allHairTargets.has("oily_scalp") &&
    (targeted.includes("oiliness") || targeted.includes("oily_scalp") || fn.includes("sebum_control")) &&
    !isTechnicalHairIngredient(m)
  ) {
    matchedGoals.push("helps balance excess scalp oil");
  }

  if (
    (isCurlyOrCoily || beneficialPatterns.includes(hairPattern.toLowerCase())) &&
    ["shea_butter", "behentrimonium_chloride", "hydrolyzed_protein", "argan_oil", "sweet_almond_oil"].includes(
      m.id,
    ) &&
    !matchedGoals.some((g) => g.includes("cuticle") || g.includes("conditioning"))
  ) {
    matchedGoals.push(`well-suited for ${hairPattern} curl pattern care`);
  }

  return matchedGoals;
}

function emptyCounts(): Record<AnalysisCategory, number> {
  return {
    "Matches Selected Goal": 0,
    "Potential Concern": 0,
    "User Preference Conflict": 0,
    "General Information": 0,
    "Unknown / Unlisted": 0,
  };
}

function computeVerdict(
  items: IngredientAnalysisItem[],
  counts: Record<AnalysisCategory, number>,
): { verdict: CompatibilityVerdict; summary: string } {
  const total = items.length;
  if (total === 0) {
    return {
      verdict: "Needs review",
      summary: "No ingredients were provided for deterministic compatibility evaluation.",
    };
  }

  const goalCount = counts["Matches Selected Goal"];
  const concernCount = counts["Potential Concern"];
  const conflictCount = counts["User Preference Conflict"];
  const unknownCount = counts["Unknown / Unlisted"];

  const hasPersonalSensitivityFlag = items.some(
    (it) =>
      it.category === "Potential Concern" && it.basis === "User Profile & Preference",
  );
  const unknownRatio = unknownCount / total;

  if (hasPersonalSensitivityFlag) {
    return {
      verdict: "Needs review",
      summary:
        `${concernCount} declared sensitivity match(es) detected alongside ${goalCount} goal-aligned ingredient(s). ` +
        "Review flagged sensitivities carefully before considering regular use.",
    };
  }

  if (concernCount + conflictCount > 0) {
    if (goalCount > 0 && concernCount <= 1) {
      return {
        verdict: "Mixed match",
        summary:
          `Contains ${goalCount} goal-aligned ingredient(s), balanced against ` +
          `${concernCount} potential consideration(s) and ${conflictCount} user avoidance conflict(s) for your selected profile.`,
      };
    }
    return {
      verdict: "Needs review",
      summary:
        `Detected ${concernCount} potential consideration(s) and ${conflictCount} user avoidance conflict(s) ` +
        `with ${goalCount} direct goal match(es). Review flagged ingredients carefully against your tolerance.`,
    };
  }

  if (unknownRatio > 0.5 && goalCount === 0) {
    return {
      verdict: "Needs review",
      summary:
        `${unknownCount} of ${total} entries are unlisted in the curated catalog (unlisted does not imply harm). ` +
        "Review or verify unrecognized INCI tokens before relying solely on automated profile matching.",
    };
  }

  if (unknownRatio > 0.35) {
    return {
      verdict: "Mixed match",
      summary:
        `No sensitivity or avoidance conflicts flagged, with ${goalCount} goal-aligned ingredient(s); ` +
        `${unknownCount} entry/entries remain unlisted in the curated catalog (not flagged as harmful).`,
    };
  }

  if (goalCount > 0) {
    return {
      verdict: "Good match",
      summary:
        `${goalCount} ingredient(s) align with your declared profile goals with zero sensitivity or avoidance conflicts triggered.`,
    };
  }

  return {
    verdict: "Mixed match",
    summary:
      "No sensitivity or avoidance conflicts triggered, though no ingredients specifically target your currently selected concern tags.",
  };
}

function analyzeCompositeSkin(
  rawName: string,
  composite: CompositeIngredientMatch,
  profile: SkinProfile,
  resolvedSens: ResolvedTerms,
  resolvedAvoids: ResolvedTerms,
): IngredientAnalysisItem {
  const recNames = composite.recognized_ingredients.map((m) => m.name);
  let canonName = recNames.join(" + ");
  if (composite.unrecognized_parts.length > 0) {
    canonName += ` (+ ${composite.unrecognized_parts.join(", ")} unlisted)`;
  }
  canonName += " [Composite Blend]";

  const functions = Array.from(
    new Set(composite.recognized_ingredients.flatMap((m) => m.functions ?? [])),
  ).sort();
  const cautions = composite.recognized_ingredients.flatMap((m) => m.potential_cautions ?? []);
  const sources = composite.recognized_ingredients.flatMap((m) => m.source_references ?? []);
  const confidence = composite.is_fully_recognized
    ? "High (Curated blend components)"
    : "Moderate (Partially recognized blend)";
  const limitations =
    "Formulation limitation: Blend performance and sensory profile depend on the manufacturer's proprietary component ratio.";

  for (const m of composite.recognized_ingredients) {
    const sensMatch = checkKnownSensitivityConflict(m.name, m, resolvedSens);
    if (sensMatch) {
      return {
        input_name: rawName,
        canonical_name: canonName,
        category: "Potential Concern",
        functions,
        explanation:
          `Composite blend contains '${m.name}'. Identified as a potential concern because it matches ` +
          `your reported personal sensitivity to '${sensMatch}'.`,
        cautions,
        limitations,
        evidence_notes: "",
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
        is_composite: true,
        composite_components: recNames,
        unrecognized_components: composite.unrecognized_parts,
      };
    }
  }

  for (const m of composite.recognized_ingredients) {
    const avoidReason = checkUserAvoidConflict(m.name, m, resolvedAvoids);
    if (avoidReason) {
      return {
        input_name: rawName,
        canonical_name: canonName,
        category: "User Preference Conflict",
        functions,
        explanation:
          `Composite blend contains '${m.name}'. ${avoidReason} ` +
          "This conflict reflects your personal preference rather than proof of product toxicity.",
        cautions,
        limitations,
        evidence_notes: "",
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
        is_composite: true,
        composite_components: recNames,
        unrecognized_components: composite.unrecognized_parts,
      };
    }
  }

  const isSensitive = profile.skin_type.toLowerCase().includes("sensitive");
  if (isSensitive) {
    for (const m of composite.recognized_ingredients) {
      const mFn = m.functions ?? [];
      if (
        mFn.includes("fragrance") ||
        [
          "fragrance",
          "menthol",
          "sodium_lauryl_sulfate",
          "salicylic_acid",
          "retinol",
          "lactic_acid",
          "benzoyl_peroxide",
        ].includes(m.id)
      ) {
        return {
          input_name: rawName,
          canonical_name: canonName,
          category: "Potential Concern",
          functions,
          explanation:
            `Identified as a potential consideration for sensitive skin because this blend contains '${m.name}', ` +
            "which has documented potential for tingling or barrier reactivity in reactive profiles.",
          cautions,
          limitations,
          evidence_notes: "",
          confidence_level: confidence,
          sources,
          basis: "Curated Cosmetic Literature",
          is_composite: true,
          composite_components: recNames,
          unrecognized_components: composite.unrecognized_parts,
        };
      }
    }
  }

  const normConcerns = new Set(profile.concerns.map(normalizeSkinConcern));
  const matchedGoals: string[] = [];
  for (const m of composite.recognized_ingredients) {
    if (isTechnicalSkinIngredient(m)) continue;
    const goals = computeSkinGoalMatches(m, normConcerns, "");
    for (const g of goals) {
      matchedGoals.push(`${m.name}: ${g}`);
    }
  }

  const breakdownParts = composite.recognized_ingredients.map(
    (m) => `${m.name} (${(m.functions ?? []).join(", ")})`,
  );
  let breakdownText = `Recognized components: ${breakdownParts.join("; ")}.`;
  if (composite.unrecognized_parts.length > 0) {
    breakdownText +=
      ` Unlisted components: ${composite.unrecognized_parts.join(", ")} ` +
      "(not in curated reference catalog; does not imply harm).";
  }

  if (matchedGoals.length > 0) {
    const uniqueGoals = Array.from(new Set(matchedGoals)).sort();
    return {
      input_name: rawName,
      canonical_name: canonName,
      category: "Matches Selected Goal",
      functions,
      explanation: `Matches your selected skin goals (${uniqueGoals.join("; ")}). ${breakdownText}`,
      cautions,
      limitations,
      evidence_notes: "",
      confidence_level: confidence,
      sources,
      basis: "Curated Cosmetic Literature",
      is_composite: true,
      composite_components: recNames,
      unrecognized_components: composite.unrecognized_parts,
    };
  }

  return {
    input_name: rawName,
    canonical_name: canonName,
    category: "General Information",
    functions,
    explanation: `Composite cosmetic blend. ${breakdownText}`,
    cautions,
    limitations,
    evidence_notes: "",
    confidence_level: confidence,
    sources,
    basis: "Curated Cosmetic Literature",
    is_composite: true,
    composite_components: recNames,
    unrecognized_components: composite.unrecognized_parts,
  };
}

function analyzeCompositeHair(
  rawName: string,
  composite: CompositeIngredientMatch,
  profile: HairProfile,
  resolvedSens: ResolvedTerms,
  resolvedAvoids: ResolvedTerms,
): IngredientAnalysisItem {
  const recNames = composite.recognized_ingredients.map((m) => m.name);
  let canonName = recNames.join(" + ");
  if (composite.unrecognized_parts.length > 0) {
    canonName += ` (+ ${composite.unrecognized_parts.join(", ")} unlisted)`;
  }
  canonName += " [Composite Blend]";

  const functions = Array.from(
    new Set(composite.recognized_ingredients.flatMap((m) => m.functions ?? [])),
  ).sort();
  const cautions = composite.recognized_ingredients.flatMap((m) => m.potential_cautions ?? []);
  const sources = composite.recognized_ingredients.flatMap((m) => m.source_references ?? []);
  const confidence = composite.is_fully_recognized
    ? "High (Curated blend components)"
    : "Moderate (Partially recognized blend)";
  const limitations =
    "Formulation limitation: Blend performance and conditioning substantivity depend on proprietary component ratios.";

  for (const m of composite.recognized_ingredients) {
    const sensMatch = checkKnownSensitivityConflict(m.name, m, resolvedSens);
    if (sensMatch) {
      return {
        input_name: rawName,
        canonical_name: canonName,
        category: "Potential Concern",
        functions,
        explanation:
          `Composite blend contains '${m.name}'. Identified as a potential concern because it matches ` +
          `your reported personal sensitivity to '${sensMatch}'.`,
        cautions,
        limitations,
        evidence_notes: "",
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
        is_composite: true,
        composite_components: recNames,
        unrecognized_components: composite.unrecognized_parts,
      };
    }
  }

  for (const m of composite.recognized_ingredients) {
    const avoidReason = checkUserAvoidConflict(m.name, m, resolvedAvoids);
    if (avoidReason) {
      return {
        input_name: rawName,
        canonical_name: canonName,
        category: "User Preference Conflict",
        functions,
        explanation:
          `Composite blend contains '${m.name}'. ${avoidReason} ` +
          "This reflects your personal haircare preference rather than proof of damage.",
        cautions,
        limitations,
        evidence_notes: "",
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
        is_composite: true,
        composite_components: recNames,
        unrecognized_components: composite.unrecognized_parts,
      };
    }
  }

  const allTargets = new Set(
    [...profile.concerns, ...profile.hair_goals].map(normalizeHairConcernOrGoal),
  );
  const matchedGoals: string[] = [];
  for (const m of composite.recognized_ingredients) {
    if (isTechnicalHairIngredient(m)) continue;
    const goals = computeHairGoalMatches(m, allTargets, profile.hair_pattern);
    for (const g of goals) {
      matchedGoals.push(`${m.name}: ${g}`);
    }
  }

  const breakdownParts = composite.recognized_ingredients.map(
    (m) => `${m.name} (${(m.functions ?? []).join(", ")})`,
  );
  let breakdownText = `Recognized components: ${breakdownParts.join("; ")}.`;
  if (composite.unrecognized_parts.length > 0) {
    breakdownText +=
      ` Unlisted components: ${composite.unrecognized_parts.join(", ")} ` +
      "(not in curated reference catalog; does not imply harm).";
  }

  if (matchedGoals.length > 0) {
    const uniqueGoals = Array.from(new Set(matchedGoals)).sort();
    return {
      input_name: rawName,
      canonical_name: canonName,
      category: "Matches Selected Goal",
      functions,
      explanation: `Matches your selected haircare goals (${uniqueGoals.join("; ")}). ${breakdownText}`,
      cautions,
      limitations,
      evidence_notes: "",
      confidence_level: confidence,
      sources,
      basis: "Curated Cosmetic Literature",
      is_composite: true,
      composite_components: recNames,
      unrecognized_components: composite.unrecognized_parts,
    };
  }

  return {
    input_name: rawName,
    canonical_name: canonName,
    category: "General Information",
    functions,
    explanation: `Composite cosmetic blend. ${breakdownText}`,
    cautions,
    limitations,
    evidence_notes: "",
    confidence_level: confidence,
    sources,
    basis: "Curated Cosmetic Literature",
    is_composite: true,
    composite_components: recNames,
    unrecognized_components: composite.unrecognized_parts,
  };
}

export function analyzeSkin(
  ingredientsInput: string | string[],
  profile: SkinProfile,
): AnalysisReport {
  const ingredientNames = parseIngredientInput(ingredientsInput);
  const reportItems: IngredientAnalysisItem[] = [];
  const counts = emptyCounts();

  const normConcerns = new Set(profile.concerns.map(normalizeSkinConcern));
  const mainGoalNorm = (profile.main_goal || "").toLowerCase().trim();
  const resolvedSens = resolvePreferenceTerms(profile.known_sensitivities);
  const resolvedAvoids = resolvePreferenceTerms(profile.avoid_ingredients);

  for (const rawName of ingredientNames) {
    const matched = lookupIngredient(rawName);

    if (!matched) {
      const composite = decomposeComposite(rawName);
      if (composite && composite.recognized_ingredients.length > 0) {
        const item = analyzeCompositeSkin(rawName, composite, profile, resolvedSens, resolvedAvoids);
        reportItems.push(item);
        counts[item.category] += 1;
        continue;
      }

      const item: IngredientAnalysisItem = {
        input_name: rawName,
        canonical_name: rawName,
        category: "Unknown / Unlisted",
        functions: [],
        basis: "Insufficient Database Evidence",
        explanation:
          `'${rawName}' is not in the curated educational reference database. ` +
          "Unlisted ingredients are not automatically harmful or ineffective; the reference dataset is selective and continually updated.",
        cautions: [],
        limitations:
          "Insufficient data in local reference catalog to determine specific profile matching.",
        evidence_notes: "",
        confidence_level: "Not in local catalog",
        sources: [],
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    if (matched.is_category) {
      const reps = matched.representative_members?.length
        ? ` Representative ingredients in this class include ${matched.representative_members.join(", ")}.`
        : "";
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: `${matched.name} [Category Term]`,
        category: "General Information",
        functions: matched.functions ?? [],
        explanation:
          `'${rawName}' refers to an umbrella category or chemical class (${matched.name}) rather than an individual chemical ingredient.${reps} ` +
          "Evaluated here for general educational reference.",
        cautions: matched.potential_cautions ?? [],
        limitations: matched.limitations ?? "",
        evidence_notes: matched.evidence_notes ?? "",
        confidence_level: matched.confidence_or_evidence_level ?? "",
        sources: matched.source_references ?? [],
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const canonName = matched.name;
    const functions = matched.functions ?? [];
    const skinRel = matched.skin_relevance;
    const cautions = matched.potential_cautions ?? [];
    const evidence = matched.evidence_notes ?? "";
    const limitations = matched.limitations ?? "";
    const confidence = matched.confidence_or_evidence_level ?? "";
    const sources = matched.source_references ?? [];

    const sensMatch = checkKnownSensitivityConflict(rawName, matched, resolvedSens);
    if (sensMatch) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "Potential Concern",
        functions,
        explanation:
          `Identified as a potential concern because '${canonName}' matches your reported personal sensitivity to '${sensMatch}'. ` +
          "Exposure to known individual allergens or irritants may trigger adverse cutaneous reactions regardless of general formulation suitability.",
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const avoidReason = checkUserAvoidConflict(rawName, matched, resolvedAvoids);
    if (avoidReason) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "User Preference Conflict",
        functions,
        explanation:
          `${avoidReason} This conflict reflects your individual preference choice rather than a universal finding of toxicity.`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const isSensitiveProfile = profile.skin_type.toLowerCase().includes("sensitive");
    const hasSensitizingPotential =
      functions.includes("fragrance") ||
      ["fragrance", "menthol", "sodium_lauryl_sulfate"].includes(matched.id) ||
      (isSensitiveProfile &&
        ["salicylic_acid", "retinol", "benzoyl_peroxide", "lactic_acid", "glycolic_acid"].includes(
          matched.id,
        ));

    if (isSensitiveProfile && hasSensitizingPotential) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "Potential Concern",
        functions,
        explanation:
          `Identified as a potential consideration because your profile specifies sensitive skin. ` +
          `${canonName} has documented potential for tingling, sensory irritation, or barrier disruption in reactive skin types.`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    if (isTechnicalSkinIngredient(matched)) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "General Information",
        functions,
        explanation:
          skinRel?.considerations ||
          `Standard cosmetic formulation ingredient (${functions.join(", ")}).`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const matchedGoals = computeSkinGoalMatches(matched, normConcerns, mainGoalNorm);
    if (matchedGoals.length > 0) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "Matches Selected Goal",
        functions,
        explanation: `Matches your selected goals: ${matchedGoals.join(" and ")}. ${skinRel?.considerations ?? ""}`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const beneficialTypes = skinRel?.beneficial_for_types ?? [];
    const compatNote =
      profile.skin_type &&
      profile.skin_type.toLowerCase() !== "not_sure" &&
      beneficialTypes.includes(profile.skin_type.toLowerCase())
        ? ` Generally well-tolerated across ${profile.skin_type} skin profiles.`
        : "";

    const item: IngredientAnalysisItem = {
      input_name: rawName,
      matched_id: matched.id,
      canonical_name: canonName,
      category: "General Information",
      functions,
      explanation:
        `Recognized cosmetic ingredient serving primarily as: ${functions.join(", ")}. ` +
        `${skinRel?.considerations || "Documented cosmetic component."}${compatNote}`,
      cautions,
      limitations,
      evidence_notes: evidence,
      confidence_level: confidence,
      sources,
      basis: "Curated Cosmetic Literature",
    };
    reportItems.push(item);
    counts[item.category] += 1;
  }

  const knownCount = reportItems.length - counts["Unknown / Unlisted"];
  const compositeCount = reportItems.filter((item) => item.is_composite).length;
  const { verdict, summary } = computeVerdict(reportItems, counts);

  return {
    domain: "skin",
    verdict,
    verdict_summary: summary,
    total_ingredients: reportItems.length,
    known_count: knownCount,
    unknown_count: counts["Unknown / Unlisted"],
    composite_count: compositeCount,
    items: reportItems,
    category_counts: counts,
    applied_profile: { ...profile },
    product_category: profile.product_category,
    disclaimer: EDUCATIONAL_DISCLAIMER,
  };
}

export function analyzeHair(
  ingredientsInput: string | string[],
  profile: HairProfile,
): AnalysisReport {
  const ingredientNames = parseIngredientInput(ingredientsInput);
  const reportItems: IngredientAnalysisItem[] = [];
  const counts = emptyCounts();

  const allTargets = new Set(
    [...profile.concerns, ...profile.hair_goals].map(normalizeHairConcernOrGoal),
  );
  const resolvedSens = resolvePreferenceTerms(profile.known_sensitivities);
  const resolvedAvoids = resolvePreferenceTerms(profile.avoid_ingredients);

  const isSensitiveScalp = profile.scalp_type.toLowerCase().includes("sensitive");
  const isCurlyOrCoily = ["curly", "coily", "type 3", "type 4"].some((p) =>
    profile.hair_pattern.toLowerCase().includes(p),
  );

  for (const rawName of ingredientNames) {
    const matched = lookupIngredient(rawName);

    if (!matched) {
      const composite = decomposeComposite(rawName);
      if (composite && composite.recognized_ingredients.length > 0) {
        const item = analyzeCompositeHair(rawName, composite, profile, resolvedSens, resolvedAvoids);
        reportItems.push(item);
        counts[item.category] += 1;
        continue;
      }

      const item: IngredientAnalysisItem = {
        input_name: rawName,
        canonical_name: rawName,
        category: "Unknown / Unlisted",
        functions: [],
        basis: "Insufficient Database Evidence",
        explanation:
          `'${rawName}' is not in the curated educational reference database. ` +
          "Unlisted ingredients are not automatically harmful or ineffective; the reference dataset is selective and continually updated.",
        cautions: [],
        limitations:
          "Insufficient data in local reference catalog to evaluate haircare or scalp behavior.",
        evidence_notes: "",
        confidence_level: "Not in local catalog",
        sources: [],
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    if (matched.is_category) {
      const reps = matched.representative_members?.length
        ? ` Representative ingredients in this class include ${matched.representative_members.join(", ")}.`
        : "";
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: `${matched.name} [Category Term]`,
        category: "General Information",
        functions: matched.functions ?? [],
        explanation:
          `'${rawName}' refers to an umbrella category or chemical class (${matched.name}) rather than an individual chemical ingredient.${reps} ` +
          "Evaluated here for general educational reference.",
        cautions: matched.potential_cautions ?? [],
        limitations: matched.limitations ?? "",
        evidence_notes: matched.evidence_notes ?? "",
        confidence_level: matched.confidence_or_evidence_level ?? "",
        sources: matched.source_references ?? [],
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const canonName = matched.name;
    const functions = matched.functions ?? [];
    const hairRel = matched.hair_relevance;
    const cautions = matched.potential_cautions ?? [];
    const evidence = matched.evidence_notes ?? "";
    const limitations = matched.limitations ?? "";
    const confidence = matched.confidence_or_evidence_level ?? "";
    const sources = matched.source_references ?? [];

    const sensMatch = checkKnownSensitivityConflict(rawName, matched, resolvedSens);
    if (sensMatch) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "Potential Concern",
        functions,
        explanation:
          `Identified as a potential concern because '${canonName}' matches your reported personal sensitivity to '${sensMatch}'. ` +
          "Exposure may trigger scalp reactivity or contact irritation in sensitized individuals.",
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const avoidReason = checkUserAvoidConflict(rawName, matched, resolvedAvoids);
    if (avoidReason) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "User Preference Conflict",
        functions,
        explanation:
          `${avoidReason} This reflects your personal haircare preference rather than proof that the ingredient is universally damaging.`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "User Profile & Preference",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    if (isSensitiveScalp && ["menthol", "fragrance", "sodium_lauryl_sulfate"].includes(matched.id)) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "Potential Concern",
        functions,
        explanation:
          `Flagged for sensitive scalp consideration. ${canonName} can cause sensory irritation, erythema, or stripping on reactive scalps.`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    if (isCurlyOrCoily && matched.id === "sodium_lauryl_sulfate") {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "Potential Concern",
        functions,
        explanation:
          "Sodium Lauryl Sulfate is a strong clarifying surfactant. On curly or coily textures, frequent use without conditioning co-agents can strip natural surface lipids and increase dryness or frizz.",
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    if (isTechnicalHairIngredient(matched)) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "General Information",
        functions,
        explanation:
          hairRel?.considerations ||
          `Standard cosmetic formulation ingredient (${functions.join(", ")}).`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const matchedGoals = computeHairGoalMatches(matched, allTargets, profile.hair_pattern);
    if (matchedGoals.length > 0) {
      const item: IngredientAnalysisItem = {
        input_name: rawName,
        matched_id: matched.id,
        canonical_name: canonName,
        category: "Matches Selected Goal",
        functions,
        explanation: `Matches your haircare goals: ${matchedGoals.join(" and ")}. ${hairRel?.considerations ?? ""}`,
        cautions,
        limitations,
        evidence_notes: evidence,
        confidence_level: confidence,
        sources,
        basis: "Curated Cosmetic Literature",
      };
      reportItems.push(item);
      counts[item.category] += 1;
      continue;
    }

    const item: IngredientAnalysisItem = {
      input_name: rawName,
      matched_id: matched.id,
      canonical_name: canonName,
      category: "General Information",
      functions,
      explanation:
        `Recognized cosmetic haircare/scalp component with functions: ${functions.join(", ")}. ` +
        `${hairRel?.considerations || "Formulation component."}`,
      cautions,
      limitations,
      evidence_notes: evidence,
      confidence_level: confidence,
      sources,
      basis: "Curated Cosmetic Literature",
    };
    reportItems.push(item);
    counts[item.category] += 1;
  }

  const knownCount = reportItems.length - counts["Unknown / Unlisted"];
  const compositeCount = reportItems.filter((item) => item.is_composite).length;
  const { verdict, summary } = computeVerdict(reportItems, counts);

  return {
    domain: "hair",
    verdict,
    verdict_summary: summary,
    total_ingredients: reportItems.length,
    known_count: knownCount,
    unknown_count: counts["Unknown / Unlisted"],
    composite_count: compositeCount,
    items: reportItems,
    category_counts: counts,
    applied_profile: { ...profile },
    product_category: profile.product_category,
    disclaimer: EDUCATIONAL_DISCLAIMER,
  };
}

function itemComparisonKey(item: IngredientAnalysisItem): string {
  if (item.matched_id) return `id:${item.matched_id}`;
  return `name:${normalizeIngredientName(item.canonical_name || item.input_name)}`;
}

export function compareProducts(options: {
  domain: Domain;
  productAName: string;
  ingredientsA: string | string[];
  productBName: string;
  ingredientsB: string | string[];
  skinProfile: SkinProfile;
  hairProfile: HairProfile;
}): ProductComparisonResult {
  const { domain, productAName, ingredientsA, productBName, ingredientsB, skinProfile, hairProfile } =
    options;

  const reportA =
    domain === "skin"
      ? analyzeSkin(ingredientsA, skinProfile)
      : analyzeHair(ingredientsA, hairProfile);
  const reportB =
    domain === "skin"
      ? analyzeSkin(ingredientsB, skinProfile)
      : analyzeHair(ingredientsB, hairProfile);

  const mapA = new Map<string, IngredientAnalysisItem>();
  for (const item of reportA.items) {
    mapA.set(itemComparisonKey(item), item);
  }

  const mapB = new Map<string, IngredientAnalysisItem>();
  for (const item of reportB.items) {
    mapB.set(itemComparisonKey(item), item);
  }

  const commonIngredients: ComparisonIngredientSummary[] = [];
  const uniqueToA: IngredientAnalysisItem[] = [];
  const uniqueToB: IngredientAnalysisItem[] = [];

  for (const [key, itemA] of mapA.entries()) {
    const itemB = mapB.get(key);
    if (itemB) {
      commonIngredients.push({
        key,
        display_name: itemA.canonical_name,
        matched_id: itemA.matched_id,
        functions: Array.from(new Set([...itemA.functions, ...itemB.functions])).sort(),
        categoryA: itemA.category,
        categoryB: itemB.category,
      });
    } else {
      uniqueToA.push(itemA);
    }
  }

  for (const [key, itemB] of mapB.entries()) {
    if (!mapA.has(key)) {
      uniqueToB.push(itemB);
    }
  }

  const fnA = new Set(reportA.items.flatMap((it) => it.functions));
  const fnB = new Set(reportB.items.flatMap((it) => it.functions));

  const sharedFunctions = Array.from(fnA).filter((f) => fnB.has(f)).sort();
  const uniqueFunctionsA = Array.from(fnA).filter((f) => !fnB.has(f)).sort();
  const uniqueFunctionsB = Array.from(fnB).filter((f) => !fnA.has(f)).sort();

  return {
    domain,
    productAName: productAName.trim() || "Formula A",
    productBName: productBName.trim() || "Formula B",
    reportA,
    reportB,
    commonIngredients,
    uniqueToA,
    uniqueToB,
    sharedFunctions,
    uniqueFunctionsA,
    uniqueFunctionsB,
    noWinnerNote:
      "Rosécode deliberately does not declare a universal winner between formulas. Because ingredient concentration, vehicle, pH, and personal skin/scalp tolerance vary per formulation, use the shared actives, profile preference conflicts, and caution notes below to make an informed choice.",
  };
}
