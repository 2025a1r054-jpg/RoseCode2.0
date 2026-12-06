export type Domain = "skin" | "hair";

export type AnalysisCategory =
  | "Matches Selected Goal"
  | "Potential Concern"
  | "User Preference Conflict"
  | "General Information"
  | "Unknown / Unlisted";

export type EvidenceBasis =
  | "Curated Cosmetic Literature"
  | "User Profile & Preference"
  | "Insufficient Database Evidence";

export type CompatibilityVerdict = "Good match" | "Mixed match" | "Needs review";

export interface SourceReference {
  title: string;
  url: string;
  notes?: string;
}

export interface SkinRelevance {
  beneficial_for_types: string[];
  targeted_concerns: string[];
  considerations: string;
}

export interface HairRelevance {
  beneficial_for_patterns: string[];
  beneficial_for_scalp: string[];
  targeted_concerns: string[];
  considerations: string;
}

export interface IngredientRecord {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  functions: string[];
  skin_relevance: SkinRelevance;
  hair_relevance: HairRelevance;
  potential_cautions: string[];
  evidence_notes: string;
  confidence_or_evidence_level: string;
  limitations: string;
  source_references: SourceReference[];
  is_category?: boolean;
  representative_members?: string[];
}

export interface CompositeIngredientMatch {
  raw_input: string;
  component_names: string[];
  recognized_ingredients: IngredientRecord[];
  unrecognized_parts: string[];
  is_fully_recognized: boolean;
  is_partially_recognized: boolean;
}

export interface SkinProfile {
  skin_type: string; // oily | dry | normal | combination | sensitive | not_sure
  concerns: string[];
  product_category: string;
  main_goal: string;
  avoid_ingredients: string[];
  known_sensitivities: string[];
}

export interface HairProfile {
  hair_pattern: string; // straight | wavy | curly | coily | not_sure
  scalp_type: string; // oily | dry | normal | sensitive | not_sure
  hair_characteristics: string[];
  concerns: string[];
  hair_goals: string[];
  product_category: string;
  avoid_ingredients: string[];
  known_sensitivities: string[];
}

export interface IngredientAnalysisItem {
  input_name: string;
  matched_id?: string | null;
  canonical_name: string;
  category: AnalysisCategory;
  functions: string[];
  explanation: string;
  cautions: string[];
  limitations: string;
  evidence_notes: string;
  confidence_level: string;
  sources: SourceReference[];
  basis: EvidenceBasis;
  is_composite?: boolean;
  composite_components?: string[];
  unrecognized_components?: string[];
}

export interface AnalysisReport {
  domain: Domain;
  verdict: CompatibilityVerdict;
  verdict_summary: string;
  total_ingredients: number;
  known_count: number;
  unknown_count: number;
  composite_count: number;
  items: IngredientAnalysisItem[];
  category_counts: Record<AnalysisCategory, number>;
  applied_profile: Record<string, unknown>;
  product_category: string;
  disclaimer: string;
}

export interface ProductCompatibility {
  skin_types: string[];
  hair_patterns: string[];
  scalp_types: string[];
}

export interface CatalogProduct {
  id: string;
  domain: Domain;
  product_name: string;
  brand: string;
  category: string;
  price_inr: number | null;
  price_status: "verified" | "indicative" | "unavailable" | string;
  pack_size: string;
  official_url: string;
  source_url: string;
  last_verified_date: string;
  compatibility: ProductCompatibility;
  concerns_addressed: string[];
  relevant_ingredients: string[];
  key_highlights?: string[];
  cautions?: string[];
  educational_summary?: string;
  image_url?: string;
}

export interface ProductRecommendation {
  product: CatalogProduct;
  score: number;
  price_display: string;
  matched_concerns: string[];
  goal_ingredient_highlights: string[];
  why_it_matches: string;
  cautions: string[];
}

export interface ProductAssistantResult {
  recommendations: ProductRecommendation[];
  overview: string;
  empty_reason: string;
  filtered_out_summary: Record<string, number>;
  disclaimer: string;
}

export interface ComparisonIngredientSummary {
  key: string;
  display_name: string;
  matched_id?: string | null;
  functions: string[];
  categoryA?: AnalysisCategory;
  categoryB?: AnalysisCategory;
}

export interface ProductComparisonResult {
  domain: Domain;
  productAName: string;
  productBName: string;
  reportA: AnalysisReport;
  reportB: AnalysisReport;
  commonIngredients: ComparisonIngredientSummary[];
  uniqueToA: IngredientAnalysisItem[];
  uniqueToB: IngredientAnalysisItem[];
  sharedFunctions: string[];
  uniqueFunctionsA: string[];
  uniqueFunctionsB: string[];
  noWinnerNote: string;
}

export interface ScanLabelResponse {
  ingredients: string[];
  uncertain_items: string[];
  unreadable_segments: string[];
  warnings: string[];
  raw_text?: string;
  model_used?: string;
  latency_ms?: number;
  error?: string;
  error_code?: string;
}
