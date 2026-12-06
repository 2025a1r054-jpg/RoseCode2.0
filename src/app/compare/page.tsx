"use client";

import { AlertTriangle, CheckCircle2, GitCompare, Scale, ShieldAlert } from "lucide-react";
import React, { useMemo } from "react";
import { useRosecode } from "@/components/RosecodeProvider";
import { compareProducts } from "@/lib/analyzer";
import { getAllCatalogProducts } from "@/lib/products";

export default function ComparePage() {
  const { skinProfile, hairProfile, compareDraft, setCompareDraft } = useRosecode();

  const domainProducts = useMemo(
    () => getAllCatalogProducts().filter((p) => p.domain === compareDraft.domain),
    [compareDraft.domain],
  );

  const comparison = useMemo(() => {
    return compareProducts({
      domain: compareDraft.domain,
      productAName: compareDraft.productAName,
      ingredientsA: compareDraft.ingredientsA,
      productBName: compareDraft.productBName,
      ingredientsB: compareDraft.ingredientsB,
      skinProfile,
      hairProfile,
    });
  }, [compareDraft, skinProfile, hairProfile]);

  const loadCatalogPreset = (slot: "A" | "B", productId: string) => {
    const found = domainProducts.find((p) => p.id === productId);
    if (!found) return;
    if (slot === "A") {
      setCompareDraft((prev) => ({
        ...prev,
        productAName: `${found.brand} ${found.product_name}`,
        ingredientsA: found.relevant_ingredients.join(", "),
      }));
    } else {
      setCompareDraft((prev) => ({
        ...prev,
        productBName: `${found.brand} ${found.product_name}`,
        ingredientsB: found.relevant_ingredients.join(", "),
      }));
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div className="rc-eyebrow">
          <GitCompare size={14} /> Side-by-Side Formulation Diff
        </div>
        <h1 className="rc-h1">Compare Products</h1>
        <p className="rc-lead">
          Inspect shared ingredients, unique compounds, cosmetic roles, and profile conflicts
          between two formulations without arbitrary &ldquo;winner&rdquo; scoring.
        </p>
      </div>

      {/* Domain Switch & Inputs */}
      <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="rc-chip-row">
          <button
            type="button"
            className={`rc-chip ${compareDraft.domain === "skin" ? "active" : ""}`}
            onClick={() => setCompareDraft((p) => ({ ...p, domain: "skin" }))}
          >
            Evaluate with Active Skin Profile ({skinProfile.skin_type})
          </button>
          <button
            type="button"
            className={`rc-chip ${compareDraft.domain === "hair" ? "active" : ""}`}
            onClick={() => setCompareDraft((p) => ({ ...p, domain: "hair" }))}
          >
            Evaluate with Active Hair Profile ({hairProfile.hair_pattern})
          </button>
        </div>

        <div className="rc-grid-2">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <label className="rc-label" style={{ margin: 0 }}>
              Load Catalog Preset into Product A
            </label>
            <select
              className="rc-select"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) loadCatalogPreset("A", e.target.value);
              }}
            >
              <option value="">Choose from catalog...</option>
              {domainProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} — {p.product_name}
                </option>
              ))}
            </select>
            <input
              className="rc-input"
              value={compareDraft.productAName}
              onChange={(e) => setCompareDraft((p) => ({ ...p, productAName: e.target.value }))}
              placeholder="Product A Name"
            />
            <textarea
              className="rc-textarea rc-mono"
              rows={4}
              value={compareDraft.ingredientsA}
              onChange={(e) => setCompareDraft((p) => ({ ...p, ingredientsA: e.target.value }))}
              placeholder="Paste Product A INCI list..."
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <label className="rc-label" style={{ margin: 0 }}>
              Load Catalog Preset into Product B
            </label>
            <select
              className="rc-select"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) loadCatalogPreset("B", e.target.value);
              }}
            >
              <option value="">Choose from catalog...</option>
              {domainProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} — {p.product_name}
                </option>
              ))}
            </select>
            <input
              className="rc-input"
              value={compareDraft.productBName}
              onChange={(e) => setCompareDraft((p) => ({ ...p, productBName: e.target.value }))}
              placeholder="Product B Name"
            />
            <textarea
              className="rc-textarea rc-mono"
              rows={4}
              value={compareDraft.ingredientsB}
              onChange={(e) => setCompareDraft((p) => ({ ...p, ingredientsB: e.target.value }))}
              placeholder="Paste Product B INCI list..."
            />
          </div>
        </div>
      </div>

      {/* Ethical No-Winner Notice */}
      <div className="rc-card-plum">
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
          <Scale size={18} color="var(--rose-400)" />
          <strong style={{ color: "var(--white)", fontFamily: "var(--font-serif)", fontSize: "1.15rem" }}>
            Objective Formulation Comparison (No Universal Winner)
          </strong>
        </div>
        <p style={{ margin: 0, color: "var(--blush-200)" }}>{comparison.noWinnerNote}</p>
      </div>

      {/* Verdicts Side-by-Side */}
      <div className="rc-grid-2">
        <div className="rc-card">
          <div className="rc-label">{comparison.productAName}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h3 className="rc-h3" style={{ margin: 0 }}>
              Profile Fit: {comparison.reportA.verdict}
            </h3>
            <span className="rc-badge rc-badge-info">
              {comparison.reportA.total_ingredients} Ingredients
            </span>
          </div>
          <p style={{ margin: "10px 0 0", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
            {comparison.reportA.verdict_summary}
          </p>
        </div>

        <div className="rc-card">
          <div className="rc-label">{comparison.productBName}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h3 className="rc-h3" style={{ margin: 0 }}>
              Profile Fit: {comparison.reportB.verdict}
            </h3>
            <span className="rc-badge rc-badge-info">
              {comparison.reportB.total_ingredients} Ingredients
            </span>
          </div>
          <p style={{ margin: "10px 0 0", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
            {comparison.reportB.verdict_summary}
          </p>
        </div>
      </div>

      {/* Common vs Unique Breakdown */}
      <div className="rc-card">
        <h2 className="rc-h2">
          Shared Ingredients ({comparison.commonIngredients.length})
        </h2>
        {comparison.commonIngredients.length === 0 ? (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>No overlapping ingredients found.</p>
        ) : (
          <div className="rc-chip-row">
            {comparison.commonIngredients.map((c) => (
              <span key={c.key} className="rc-chip-tag">
                <CheckCircle2 size={13} color="var(--status-good-fg)" /> {c.display_name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="rc-grid-2">
        <div className="rc-card">
          <h3 className="rc-h3">
            Unique to {comparison.productAName} ({comparison.uniqueToA.length})
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {comparison.uniqueToA.map((item, idx) => (
              <div
                key={`${item.input_name}-${idx}`}
                style={{
                  padding: "9px 12px",
                  borderRadius: 10,
                  background: "var(--ivory-50)",
                  border: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div>
                  <strong>{item.canonical_name}</strong>
                  {item.functions.length > 0 && (
                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      {item.functions.join(", ").replaceAll("_", " ")}
                    </div>
                  )}
                </div>
                <span className="rc-chip-tag">{item.category}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rc-card">
          <h3 className="rc-h3">
            Unique to {comparison.productBName} ({comparison.uniqueToB.length})
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {comparison.uniqueToB.map((item, idx) => (
              <div
                key={`${item.input_name}-${idx}`}
                style={{
                  padding: "9px 12px",
                  borderRadius: 10,
                  background: "var(--ivory-50)",
                  border: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div>
                  <strong>{item.canonical_name}</strong>
                  {item.functions.length > 0 && (
                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      {item.functions.join(", ").replaceAll("_", " ")}
                    </div>
                  )}
                </div>
                <span className="rc-chip-tag">{item.category}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Function Overlap & Conflicts Summary */}
      <div className="rc-grid-2">
        <div className="rc-card">
          <h3 className="rc-h3">Functional Profile Overlap</h3>
          <div className="rc-label">Shared Functions</div>
          <div className="rc-chip-row" style={{ marginBottom: 12 }}>
            {comparison.sharedFunctions.map((f) => (
              <span key={f} className="rc-chip-tag">
                {f.replaceAll("_", " ")}
              </span>
            ))}
          </div>
          <div className="rc-label">Unique to {comparison.productAName}</div>
          <div className="rc-chip-row" style={{ marginBottom: 12 }}>
            {comparison.uniqueFunctionsA.length > 0 ? (
              comparison.uniqueFunctionsA.map((f) => (
                <span key={f} className="rc-badge rc-badge-info">
                  {f.replaceAll("_", " ")}
                </span>
              ))
            ) : (
              <span style={{ fontSize: "0.86rem", color: "var(--text-muted)" }}>None</span>
            )}
          </div>
          <div className="rc-label">Unique to {comparison.productBName}</div>
          <div className="rc-chip-row">
            {comparison.uniqueFunctionsB.length > 0 ? (
              comparison.uniqueFunctionsB.map((f) => (
                <span key={f} className="rc-badge rc-badge-info">
                  {f.replaceAll("_", " ")}
                </span>
              ))
            ) : (
              <span style={{ fontSize: "0.86rem", color: "var(--text-muted)" }}>None</span>
            )}
          </div>
        </div>

        <div className="rc-card">
          <h3 className="rc-h3">Profile Cautions & Conflicts</h3>
          {[
            { name: comparison.productAName, report: comparison.reportA },
            { name: comparison.productBName, report: comparison.reportB },
          ].map(({ name, report }) => {
            const flags = report.items.filter(
              (i) => i.category === "Potential Concern" || i.category === "User Preference Conflict",
            );
            return (
              <div key={name} style={{ marginBottom: 12 }}>
                <div className="rc-label">{name}</div>
                {flags.length === 0 ? (
                  <div style={{ fontSize: "0.88rem", color: "var(--status-good-fg)" }}>
                    No sensitivity or avoidance triggers detected.
                  </div>
                ) : (
                  flags.map((f, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: "0.86rem",
                        color: "var(--status-warn-fg)",
                        marginBottom: 4,
                      }}
                    >
                      {f.category === "User Preference Conflict" ? (
                        <ShieldAlert size={14} />
                      ) : (
                        <AlertTriangle size={14} />
                      )}
                      <span>
                        <strong>{f.canonical_name}:</strong> {f.explanation}
                      </span>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
