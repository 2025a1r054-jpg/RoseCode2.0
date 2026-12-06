"use client";

import { RotateCcw, ScanLine, Waves } from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { IngredientReportView } from "@/components/IngredientReportView";
import { useRosecode } from "@/components/RosecodeProvider";
import { analyzeHair } from "@/lib/analyzer";

const HAIR_PATTERNS = ["straight", "wavy", "curly", "coily", "not_sure"];
const SCALP_TYPES = ["normal", "oily", "dry", "sensitive", "not_sure"];
const HAIR_CHARACTERISTICS = ["fine", "medium", "coarse", "damaged_lengths", "color_treated"];
const HAIR_CONCERNS = [
  "Frizz",
  "Conditioning",
  "Manageability",
  "Dryness",
  "Hair Breakage",
  "Damaged Hair",
  "Dandruff / Flaking",
  "Scalp Sensitivity",
  "Oily Scalp",
  "Volume",
  "Roughness",
];
const AVOID_OPTIONS = ["Sulfates", "Silicones", "Parabens", "Fragrance", "Menthol"];
const CATEGORIES = [
  "shampoo",
  "conditioner",
  "hair_mask",
  "leave_in",
  "hair_oil_serum",
  "scalp_treatment",
  "other",
];

const SAMPLE_HAIR_FORMULAS = [
  {
    label: "Silky Curl Conditioner",
    text: "Aqua, Cetearyl Alcohol, Behentrimonium Chloride, Amodimethicone, Hydrolyzed Wheat Protein, Argania Spinosa Kernel Oil, Panthenol, Phenoxyethanol",
  },
  {
    label: "Clarifying Sulfate Shampoo",
    text: "Water, Sodium Lauryl Sulfate, Cocamidopropyl Betaine, Glycerin, Menthol, Parfum, Citric Acid, Sodium Benzoate",
  },
];

function toggleItem(arr: string[], val: string): string[] {
  return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
}

export default function HairStudioPage() {
  const { hairProfile, setHairProfile, hairIngredientsText, setHairIngredientsText } = useRosecode();
  const [customAvoid, setCustomAvoid] = useState("");
  const [customSens, setCustomSens] = useState("");

  const report = useMemo(() => {
    return analyzeHair(hairIngredientsText, hairProfile);
  }, [hairIngredientsText, hairProfile]);

  const addCustomTag = (kind: "avoid" | "sens") => {
    const raw = (kind === "avoid" ? customAvoid : customSens).trim();
    if (!raw) return;
    setHairProfile((prev) => {
      const target = kind === "avoid" ? prev.avoid_ingredients : prev.known_sensitivities;
      if (target.includes(raw)) return prev;
      return kind === "avoid"
        ? { ...prev, avoid_ingredients: [...target, raw] }
        : { ...prev, known_sensitivities: [...target, raw] };
    });
    if (kind === "avoid") setCustomAvoid("");
    else setCustomSens("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 16,
        }}
      >
        <div>
          <div className="rc-eyebrow">
            <Waves size={14} /> Hair & Scalp Rule Engine
          </div>
          <h1 className="rc-h1">Hair Intelligence Studio</h1>
          <p className="rc-lead">
            Assess surfactants, cationic conditioners, silicones, proteins, and scalp actives against
            your curl pattern and scalp tolerances.
          </p>
        </div>
        <Link href="/scanner" className="rc-btn rc-btn-outline">
          <ScanLine size={16} /> Import via Label Scanner
        </Link>
      </div>

      {/* Hair Profile Configuration */}
      <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div className="rc-grid-2">
          <div>
            <span className="rc-label">Hair Texture / Curl Pattern</span>
            <div className="rc-chip-row">
              {HAIR_PATTERNS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`rc-chip ${hairProfile.hair_pattern === p ? "active" : ""}`}
                  onClick={() => setHairProfile((prev) => ({ ...prev, hair_pattern: p }))}
                  style={{ textTransform: "capitalize" }}
                >
                  {p.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="rc-label">Scalp Baseline Type</span>
            <div className="rc-chip-row">
              {SCALP_TYPES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`rc-chip ${hairProfile.scalp_type === s ? "active" : ""}`}
                  onClick={() => setHairProfile((prev) => ({ ...prev, scalp_type: s }))}
                  style={{ textTransform: "capitalize" }}
                >
                  {s.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <span className="rc-label">Hair Fiber Characteristics</span>
          <div className="rc-chip-row">
            {HAIR_CHARACTERISTICS.map((ch) => (
              <button
                key={ch}
                type="button"
                className={`rc-chip ${
                  hairProfile.hair_characteristics.includes(ch) ? "active" : ""
                }`}
                onClick={() =>
                  setHairProfile((prev) => ({
                    ...prev,
                    hair_characteristics: toggleItem(prev.hair_characteristics, ch),
                  }))
                }
                style={{ textTransform: "capitalize" }}
              >
                {ch.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="rc-label">Hair & Scalp Concerns / Goals</span>
          <div className="rc-chip-row">
            {HAIR_CONCERNS.map((c) => (
              <button
                key={c}
                type="button"
                className={`rc-chip ${hairProfile.concerns.includes(c) ? "active" : ""}`}
                onClick={() =>
                  setHairProfile((prev) => ({
                    ...prev,
                    concerns: toggleItem(prev.concerns, c),
                  }))
                }
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="rc-grid-2">
          <div>
            <label htmlFor="hair-category" className="rc-label">
              Product Format
            </label>
            <select
              id="hair-category"
              className="rc-select"
              value={hairProfile.product_category}
              onChange={(e) =>
                setHairProfile((prev) => ({ ...prev, product_category: e.target.value }))
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className="rc-label">Avoidance Preferences</span>
            <div className="rc-chip-row" style={{ marginBottom: 10 }}>
              {AVOID_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`rc-chip ${
                    hairProfile.avoid_ingredients.includes(opt) ? "active" : ""
                  }`}
                  onClick={() =>
                    setHairProfile((prev) => ({
                      ...prev,
                      avoid_ingredients: toggleItem(prev.avoid_ingredients, opt),
                    }))
                  }
                >
                  {opt}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="rc-input"
                placeholder="Add custom avoidance..."
                value={customAvoid}
                onChange={(e) => setCustomAvoid(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomTag("avoid");
                  }
                }}
              />
              <button
                type="button"
                className="rc-btn rc-btn-outline"
                onClick={() => addCustomTag("avoid")}
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div>
          <span className="rc-label">Known Scalp Sensitivities</span>
          <div style={{ display: "flex", gap: 8, maxWidth: 480 }}>
            <input
              className="rc-input"
              placeholder="e.g., Menthol, Fragrance, SLS..."
              value={customSens}
              onChange={(e) => setCustomSens(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomTag("sens");
                }
              }}
            />
            <button
              type="button"
              className="rc-btn rc-btn-outline"
              onClick={() => addCustomTag("sens")}
            >
              Add Sensitivity
            </button>
          </div>
          {hairProfile.known_sensitivities.length > 0 && (
            <div className="rc-chip-row" style={{ marginTop: 10 }}>
              {hairProfile.known_sensitivities.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="rc-chip active"
                  onClick={() =>
                    setHairProfile((prev) => ({
                      ...prev,
                      known_sensitivities: prev.known_sensitivities.filter((x) => x !== s),
                    }))
                  }
                >
                  {s} ×
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* INCI Formula Input */}
      <div className="rc-card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginBottom: 10,
          }}
        >
          <label htmlFor="hair-inci-input" className="rc-label" style={{ margin: 0 }}>
            Haircare INCI Ingredient List
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {SAMPLE_HAIR_FORMULAS.map((s) => (
              <button
                key={s.label}
                type="button"
                className="rc-chip"
                onClick={() => setHairIngredientsText(s.text)}
              >
                Load: {s.label}
              </button>
            ))}
            <button
              type="button"
              className="rc-chip"
              onClick={() => setHairIngredientsText("")}
            >
              <RotateCcw size={13} /> Clear
            </button>
          </div>
        </div>

        <textarea
          id="hair-inci-input"
          className="rc-textarea rc-mono"
          rows={4}
          value={hairIngredientsText}
          onChange={(e) => setHairIngredientsText(e.target.value)}
          placeholder="Paste shampoo, conditioner, or serum INCI ingredients..."
        />
      </div>

      <IngredientReportView report={report} />
    </div>
  );
}
