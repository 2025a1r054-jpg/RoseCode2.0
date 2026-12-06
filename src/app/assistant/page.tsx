"use client";

import {
  ArrowRight,
  ExternalLink,
  GitCompare,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";
import { useRosecode } from "@/components/RosecodeProvider";
import {
  getProductCategories,
  recommendCatalogProducts,
} from "@/lib/products";
import type { CatalogProduct, Domain } from "@/lib/types";

const SKIN_TYPE_OPTS = ["oily", "dry", "normal", "combination", "sensitive", "not_sure"];
const HAIR_PATTERN_OPTS = ["straight", "wavy", "curly", "coily", "not_sure"];
const SCALP_OPTS = ["normal", "oily", "dry", "sensitive", "not_sure"];
const SKIN_CONCERN_OPTS = [
  "Barrier Support",
  "Oiliness",
  "Blemishes",
  "Clogged Pores",
  "Dryness",
  "Dehydration",
  "Redness / Sensitivity",
  "Dark Spots",
  "Uneven Tone",
];
const HAIR_CONCERN_OPTS = [
  "Frizz",
  "Conditioning",
  "Manageability",
  "Dryness",
  "Hair Breakage",
  "Dandruff / Flaking",
  "Scalp Sensitivity",
  "Oily Scalp",
];
const AVOID_CHIPS = ["Fragrance", "Sulfates", "Silicones", "Parabens"];
const BUDGET_PRESETS = [400, 600, 1000, 1500, 2500];

function ProductCard({
  product,
  priceDisplay,
  matchedConcerns,
  highlights,
  whyMatches,
  cautions,
  onInspectStudio,
  onSendCompare,
}: {
  product: CatalogProduct;
  priceDisplay: string;
  matchedConcerns: string[];
  highlights: string[];
  whyMatches: string;
  cautions: string[];
  onInspectStudio: () => void;
  onSendCompare: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className="rc-card"
      style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          style={{
            display: "flex",
            gap: 14,
            alignItems: "center",
          }}
        >
          <div
            style={{
              position: "relative",
              width: 78,
              height: 78,
              borderRadius: 14,
              overflow: "hidden",
              background: "var(--blush-100)",
              border: "1px solid var(--border-subtle)",
              flexShrink: 0,
            }}
          >
            <Image
              src={!imgFailed && product.image_url ? product.image_url : "/images/botanical_drops.jpg"}
              alt={`${product.brand} ${product.product_name}`}
              fill
              sizes="78px"
              onError={() => setImgFailed(true)}
              style={{ objectFit: "cover" }}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--mauve-600)",
                fontWeight: 700,
              }}
            >
              {product.brand} · {product.category}
            </div>
            <h3 className="rc-h3" style={{ margin: "3px 0 6px" }}>
              {product.product_name}
            </h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              <span
                className={
                  product.price_status === "verified"
                    ? "rc-badge rc-badge-good"
                    : "rc-badge rc-badge-warn"
                }
              >
                {priceDisplay}
              </span>
              {product.pack_size && <span className="rc-chip-tag">{product.pack_size}</span>}
            </div>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: "0.91rem", color: "var(--text-primary)" }}>
          {whyMatches}
        </p>

        {matchedConcerns.length > 0 && (
          <div className="rc-chip-row">
            {matchedConcerns.map((mc) => (
              <span key={mc} className="rc-badge rc-badge-good">
                {mc.replaceAll("_", " ")}
              </span>
            ))}
          </div>
        )}

        <div>
          <div className="rc-label" style={{ marginBottom: 6 }}>
            Key Catalog Ingredients
          </div>
          <div className="rc-chip-row">
            {highlights.slice(0, 6).map((ing) => (
              <span key={ing} className="rc-chip-tag rc-mono">
                {ing}
              </span>
            ))}
          </div>
        </div>

        {cautions.length > 0 && (
          <div
            style={{
              padding: "9px 12px",
              borderRadius: 10,
              background: "var(--status-warn-bg)",
              border: "1px solid var(--status-warn-border)",
              color: "var(--status-warn-fg)",
              fontSize: "0.82rem",
            }}
          >
            {cautions.join(" ")}
          </div>
        )}
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          borderTop: "1px solid var(--border-subtle)",
          paddingTop: 12,
        }}
      >
        <button type="button" className="rc-btn rc-btn-outline" onClick={onInspectStudio}>
          <Sparkles size={14} /> Inspect INCI
        </button>
        <button type="button" className="rc-btn rc-btn-outline" onClick={onSendCompare}>
          <GitCompare size={14} /> Compare
        </button>
        {product.official_url && (
          <a
            href={product.official_url}
            target="_blank"
            rel="noreferrer"
            className="rc-btn rc-btn-primary"
            style={{ marginLeft: "auto" }}
          >
            Source <ExternalLink size={14} />
          </a>
        )}
      </div>
    </div>
  );
}

export default function ProductAssistantPage() {
  const router = useRouter();
  const {
    skinProfile,
    hairProfile,
    setSkinIngredientsText,
    setHairIngredientsText,
    setCompareDraft,
  } = useRosecode();

  const [domain, setDomain] = useState<Domain>("skin");
  const [skinType, setSkinType] = useState<string>(skinProfile.skin_type);
  const [hairPattern, setHairPattern] = useState<string>(hairProfile.hair_pattern);
  const [scalpType, setScalpType] = useState<string>(hairProfile.scalp_type);
  const [concerns, setConcerns] = useState<string[]>(skinProfile.concerns);
  const [avoidances, setAvoidances] = useState<string[]>(skinProfile.avoid_ingredients);
  const [category, setCategory] = useState<string>("All Categories");
  const [budgetInr, setBudgetInr] = useState<number>(600);
  const [includeUnverifiedPrice, setIncludeUnverifiedPrice] = useState<boolean>(false);

  const categories = useMemo(() => getProductCategories(domain), [domain]);

  const handleDomainSwitch = (next: Domain) => {
    setDomain(next);
    setCategory("All Categories");
    if (next === "skin") {
      setConcerns(skinProfile.concerns);
      setAvoidances(skinProfile.avoid_ingredients);
    } else {
      setConcerns(hairProfile.concerns);
      setAvoidances(hairProfile.avoid_ingredients);
    }
  };

  const result = useMemo(() => {
    return recommendCatalogProducts({
      domain,
      userType: domain === "skin" ? skinType : hairPattern,
      scalpType,
      concerns,
      category,
      maxBudgetInr: budgetInr,
      avoidIngredients: avoidances,
      knownSensitivities:
        domain === "skin" ? skinProfile.known_sensitivities : hairProfile.known_sensitivities,
      includeUnavailablePrice: includeUnverifiedPrice,
    });
  }, [
    domain,
    skinType,
    hairPattern,
    scalpType,
    concerns,
    category,
    budgetInr,
    avoidances,
    skinProfile.known_sensitivities,
    hairProfile.known_sensitivities,
    includeUnverifiedPrice,
  ]);

  const concernOptions = domain === "skin" ? SKIN_CONCERN_OPTS : HAIR_CONCERN_OPTS;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div className="rc-eyebrow">
          <ShoppingBag size={14} /> Catalog-Only INR Recommender
        </div>
        <h1 className="rc-h1">Product Assistant</h1>
        <p className="rc-lead">
          Filter real Indian-market products strictly from our verified 53-product local catalog.
          Rosécode never invents product names, unverified discounts, or hidden sponsorships.
        </p>
      </div>

      {/* Filters */}
      <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <button
            type="button"
            className={`rc-chip ${domain === "skin" ? "active" : ""}`}
            onClick={() => handleDomainSwitch("skin")}
          >
            Skincare Catalog
          </button>
          <button
            type="button"
            className={`rc-chip ${domain === "hair" ? "active" : ""}`}
            onClick={() => handleDomainSwitch("hair")}
          >
            Haircare Catalog
          </button>
        </div>

        <div className="rc-grid-2">
          {domain === "skin" ? (
            <div>
              <span className="rc-label">Skin Type</span>
              <div className="rc-chip-row">
                {SKIN_TYPE_OPTS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={`rc-chip ${skinType === opt ? "active" : ""}`}
                    onClick={() => setSkinType(opt)}
                    style={{ textTransform: "capitalize" }}
                  >
                    {opt.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <span className="rc-label">Hair Pattern</span>
                <div className="rc-chip-row">
                  {HAIR_PATTERN_OPTS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`rc-chip ${hairPattern === opt ? "active" : ""}`}
                      onClick={() => setHairPattern(opt)}
                      style={{ textTransform: "capitalize" }}
                    >
                      {opt.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="rc-label">Scalp Type</span>
                <div className="rc-chip-row">
                  {SCALP_OPTS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`rc-chip ${scalpType === opt ? "active" : ""}`}
                      onClick={() => setScalpType(opt)}
                      style={{ textTransform: "capitalize" }}
                    >
                      {opt.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="assistant-category" className="rc-label">
              Product Category
            </label>
            <select
              id="assistant-category"
              className="rc-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="rc-label">Target Concerns</span>
          <div className="rc-chip-row">
            {concernOptions.map((c) => (
              <button
                key={c}
                type="button"
                className={`rc-chip ${concerns.includes(c) ? "active" : ""}`}
                onClick={() =>
                  setConcerns((prev) =>
                    prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c],
                  )
                }
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="rc-grid-2">
          <div>
            <span className="rc-label">Avoidance Filters</span>
            <div className="rc-chip-row">
              {AVOID_CHIPS.map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`rc-chip ${avoidances.includes(a) ? "active" : ""}`}
                  onClick={() =>
                    setAvoidances((prev) =>
                      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
                    )
                  }
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="rc-label">
              Maximum Budget: ₹{budgetInr.toLocaleString("en-IN")} INR
            </span>
            <input
              type="range"
              min={250}
              max={3000}
              step={50}
              value={budgetInr}
              onChange={(e) => setBudgetInr(Number(e.target.value))}
              style={{ width: "100%", accentColor: "var(--rose-500)" }}
            />
            <div className="rc-chip-row" style={{ marginTop: 8 }}>
              {BUDGET_PRESETS.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={`rc-chip ${budgetInr === b ? "active" : ""}`}
                  onClick={() => setBudgetInr(b)}
                >
                  ₹{b}
                </button>
              ))}
            </div>
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                marginTop: 10,
                fontSize: "0.85rem",
                color: "var(--text-secondary)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={includeUnverifiedPrice}
                onChange={(e) => setIncludeUnverifiedPrice(e.target.checked)}
              />
              Include catalog entries marked &ldquo;Price unavailable&rdquo;
            </label>
          </div>
        </div>
      </div>

      {/* Results Header */}
      {result.overview && (
        <div
          className="rc-card-blush"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
          <strong style={{ color: "var(--plum-900)" }}>{result.overview}</strong>
          <span style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            Strictly filtered by INR ceiling, avoidances & deterministic INCI checks
          </span>
        </div>
      )}

      {result.recommendations.length === 0 ? (
        <div className="rc-card">
          <h3 className="rc-h3">No strict catalog matches under these constraints</h3>
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>{result.empty_reason}</p>
        </div>
      ) : (
        <div className="rc-grid-2">
          {result.recommendations.map((rec) => (
            <ProductCard
              key={rec.product.id}
              product={rec.product}
              priceDisplay={rec.price_display}
              matchedConcerns={rec.matched_concerns}
              highlights={rec.goal_ingredient_highlights}
              whyMatches={rec.why_it_matches}
              cautions={rec.cautions}
              onInspectStudio={() => {
                const inci = rec.product.relevant_ingredients.join(", ");
                if (rec.product.domain === "skin") {
                  setSkinIngredientsText(inci);
                  router.push("/skin");
                } else {
                  setHairIngredientsText(inci);
                  router.push("/hair");
                }
              }}
              onSendCompare={() => {
                setCompareDraft((prev) => ({
                  ...prev,
                  domain: rec.product.domain,
                  productAName: `${rec.product.brand} ${rec.product.product_name}`,
                  ingredientsA: rec.product.relevant_ingredients.join(", "),
                }));
                router.push("/compare");
              }}
            />
          ))}
        </div>
      )}

      <div className="rc-disclaimer">
        <strong>Catalog & Pricing Disclosure:</strong> {result.disclaimer}
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="button" className="rc-btn rc-btn-outline" onClick={() => router.push("/compare")}>
          Go to Product Comparison <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
