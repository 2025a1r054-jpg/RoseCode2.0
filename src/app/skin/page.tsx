"use client";

import { RotateCcw, ScanLine, Sparkles } from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { IngredientReportView } from "@/components/IngredientReportView";
import { useRosecode } from "@/components/RosecodeProvider";
import { analyzeSkin } from "@/lib/analyzer";

const SKIN_TYPES = ["oily", "dry", "normal", "combination", "sensitive", "not_sure"];
const SKIN_CONCERNS = [
  "Barrier Support",
  "Oiliness",
  "Blemishes",
  "Clogged Pores",
  "Dryness",
  "Dehydration",
  "Redness / Sensitivity",
  "Dark Spots",
  "Uneven Tone",
  "Rough Texture",
];
const AVOID_OPTIONS = ["Fragrance", "Sulfates", "Silicones", "Parabens", "Menthol", "Alcohol Denat"];
const SENSITIVITY_OPTIONS = ["Salicylic Acid", "Retinol", "Lactic Acid", "Glycolic Acid", "Fragrance"];
const CATEGORIES = ["cleanser", "toner", "serum", "moisturiser", "sunscreen", "exfoliant", "mask", "other"];

const SAMPLE_FORMULAS = [
  {
    label: "Barrier Niacinamide Serum",
    text: "Aqua, Glycerin, Niacinamide, Panthenol, Ceramide NP, Sodium Hyaluronate, Allantoin, Phenoxyethanol, Ethylhexylglycerin",
  },
  {
    label: "BHA + Fragrance Toner",
    text: "Water, Propanediol, Salicylic Acid, Betaine, Polysorbate 20, Parfum, Citric Acid, Phenoxyethanol",
  },
  {
    label: "Composite Blend & Unlisted Sample",
    text: "Water (and) Butylene Glycol (and) Niacinamide, Squalane, Madecassoside Complex, Tocopherol",
  },
];

function toggleArrayItem(arr: string[], value: string): string[] {
  return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
}

export default function SkinStudioPage() {
  const { skinProfile, setSkinProfile, skinIngredientsText, setSkinIngredientsText } = useRosecode();
  const [customAvoidInput, setCustomAvoidInput] = useState("");
  const [customSensInput, setCustomSensInput] = useState("");

  const report = useMemo(() => {
    return analyzeSkin(skinIngredientsText, skinProfile);
  }, [skinIngredientsText, skinProfile]);

  const addCustomTag = (kind: "avoid" | "sens") => {
    const raw = (kind === "avoid" ? customAvoidInput : customSensInput).trim();
    if (!raw) return;
    setSkinProfile((prev) => {
      const target = kind === "avoid" ? prev.avoid_ingredients : prev.known_sensitivities;
      if (target.includes(raw)) return prev;
      return kind === "avoid"
        ? { ...prev, avoid_ingredients: [...target, raw] }
        : { ...prev, known_sensitivities: [...target, raw] };
    });
    if (kind === "avoid") setCustomAvoidInput("");
    else setCustomSensInput("");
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
            <Sparkles size={14} /> Deterministic Rule Engine
          </div>
          <h1 className="rc-h1">Skin Intelligence Studio</h1>
          <p className="rc-lead">
            Configure your skin profile, paste or scan an INCI ingredient block, and inspect
            evidence-traced compatibility classifications in real time.
          </p>
        </div>
        <Link href="/scanner" className="rc-btn rc-btn-outline">
          <ScanLine size={16} /> Import via Label Scanner
        </Link>
      </div>

      {/* Profile Builder Card */}
      <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div>
          <span className="rc-label">Skin Baseline Type</span>
          <div className="rc-chip-row">
            {SKIN_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className={`rc-chip ${skinProfile.skin_type === t ? "active" : ""}`}
                onClick={() => setSkinProfile((p) => ({ ...p, skin_type: t }))}
                style={{ textTransform: "capitalize" }}
              >
                {t.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="rc-label">Targeted Skin Concerns</span>
          <div className="rc-chip-row">
            {SKIN_CONCERNS.map((c) => (
              <button
                key={c}
                type="button"
                className={`rc-chip ${skinProfile.concerns.includes(c) ? "active" : ""}`}
                onClick={() =>
                  setSkinProfile((p) => ({ ...p, concerns: toggleArrayItem(p.concerns, c) }))
                }
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="rc-grid-2">
          <div>
            <label htmlFor="skin-category" className="rc-label">
              Product Category
            </label>
            <select
              id="skin-category"
              className="rc-select"
              value={skinProfile.product_category}
              onChange={(e) =>
                setSkinProfile((p) => ({ ...p, product_category: e.target.value }))
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="skin-goal" className="rc-label">
              Primary Formulation Goal (Optional)
            </label>
            <input
              id="skin-goal"
              className="rc-input"
              value={skinProfile.main_goal}
              placeholder="e.g., barrier repair, hydration, calming"
              onChange={(e) => setSkinProfile((p) => ({ ...p, main_goal: e.target.value }))}
            />
          </div>
        </div>

        <div className="rc-grid-2">
          <div>
            <span className="rc-label">Avoid Ingredients (Routine Preferences)</span>
            <div className="rc-chip-row" style={{ marginBottom: 10 }}>
              {AVOID_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`rc-chip ${skinProfile.avoid_ingredients.includes(opt) ? "active" : ""}`}
                  onClick={() =>
                    setSkinProfile((p) => ({
                      ...p,
                      avoid_ingredients: toggleArrayItem(p.avoid_ingredients, opt),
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
                placeholder="Add custom ingredient to avoid..."
                value={customAvoidInput}
                onChange={(e) => setCustomAvoidInput(e.target.value)}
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

          <div>
            <span className="rc-label">Known Sensitivities / Triggers</span>
            <div className="rc-chip-row" style={{ marginBottom: 10 }}>
              {SENSITIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`rc-chip ${
                    skinProfile.known_sensitivities.includes(opt) ? "active" : ""
                  }`}
                  onClick={() =>
                    setSkinProfile((p) => ({
                      ...p,
                      known_sensitivities: toggleArrayItem(p.known_sensitivities, opt),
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
                placeholder="Add custom sensitivity trigger..."
                value={customSensInput}
                onChange={(e) => setCustomSensInput(e.target.value)}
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
                Add
              </button>
            </div>
          </div>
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
          <label htmlFor="skin-inci-input" className="rc-label" style={{ margin: 0 }}>
            INCI Ingredient List (Comma or Newline Separated)
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {SAMPLE_FORMULAS.map((s) => (
              <button
                key={s.label}
                type="button"
                className="rc-chip"
                onClick={() => setSkinIngredientsText(s.text)}
              >
                Load: {s.label}
              </button>
            ))}
            <button
              type="button"
              className="rc-chip"
              onClick={() => setSkinIngredientsText("")}
              title="Clear INCI input"
            >
              <RotateCcw size={13} /> Clear
            </button>
          </div>
        </div>

        <textarea
          id="skin-inci-input"
          className="rc-textarea rc-mono"
          rows={4}
          value={skinIngredientsText}
          onChange={(e) => setSkinIngredientsText(e.target.value)}
          placeholder="Paste ingredients e.g. Water, Glycerin, Niacinamide, Panthenol, Ceramide NP..."
        />
      </div>

      <IngredientReportView report={report} />
    </div>
  );
}
