"use client";

import { BookOpen, ExternalLink, Search } from "lucide-react";
import React, { useMemo, useState } from "react";
import { getAllIngredients } from "@/lib/ingredients";
import type { IngredientRecord } from "@/lib/types";

export default function IngredientLibraryPage() {
  const allIngredients = useMemo(() => getAllIngredients(), []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of allIngredients) {
      if (item.category) set.add(item.category);
    }
    return ["All Categories", ...Array.from(set).sort()];
  }, [allIngredients]);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [domainFilter, setDomainFilter] = useState<"all" | "skin" | "hair">("all");
  const [selectedId, setSelectedId] = useState<string>(allIngredients[0]?.id ?? "");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allIngredients.filter((item) => {
      if (selectedCategory !== "All Categories" && item.category !== selectedCategory) {
        return false;
      }
      if (domainFilter === "skin" && (item.skin_relevance?.targeted_concerns?.length ?? 0) === 0) {
        return false;
      }
      if (domainFilter === "hair" && (item.hair_relevance?.targeted_concerns?.length ?? 0) === 0) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.name,
        item.category,
        ...(item.aliases ?? []),
        ...(item.functions ?? []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allIngredients, query, selectedCategory, domainFilter]);

  const activeItem: IngredientRecord | undefined =
    filtered.find((i) => i.id === selectedId) ?? filtered[0];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div className="rc-eyebrow">
          <BookOpen size={14} /> Curated Evidence Reference
        </div>
        <h1 className="rc-h1">Ingredient Library</h1>
        <p className="rc-lead">
          Explore {allIngredients.length} curated cosmetic compounds with INCI aliases, skin and
          hair functional notes, formulation limitations, and dermatological source citations.
        </p>
      </div>

      {/* Search & Filter Controls */}
      <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="rc-grid-2">
          <div>
            <label htmlFor="lib-search" className="rc-label">
              Search Name, Alias, or Function
            </label>
            <div style={{ position: "relative" }}>
              <Search
                size={16}
                style={{
                  position: "absolute",
                  left: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                }}
              />
              <input
                id="lib-search"
                className="rc-input"
                style={{ paddingLeft: 38 }}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Niacinamide, Panthenol, Aqua, Ceramide..."
              />
            </div>
          </div>

          <div>
            <label htmlFor="lib-category" className="rc-label">
              Ingredient Category
            </label>
            <select
              id="lib-category"
              className="rc-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rc-chip-row">
          <button
            type="button"
            className={`rc-chip ${domainFilter === "all" ? "active" : ""}`}
            onClick={() => setDomainFilter("all")}
          >
            All Relevance ({allIngredients.length})
          </button>
          <button
            type="button"
            className={`rc-chip ${domainFilter === "skin" ? "active" : ""}`}
            onClick={() => setDomainFilter("skin")}
          >
            Targeted Skin Actives
          </button>
          <button
            type="button"
            className={`rc-chip ${domainFilter === "hair" ? "active" : ""}`}
            onClick={() => setDomainFilter("hair")}
          >
            Targeted Hair & Scalp Actives
          </button>
        </div>
      </div>

      {/* Split Master-Detail View */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.35fr)",
          gap: 20,
          alignItems: "start",
        }}
      >
        <div
          className="rc-card"
          style={{
            maxHeight: 620,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            padding: 14,
          }}
        >
          <div className="rc-label" style={{ padding: "0 6px" }}>
            Showing {filtered.length} Ingredients
          </div>
          {filtered.length === 0 ? (
            <p style={{ padding: 8, color: "var(--text-muted)", margin: 0 }}>
              No matching ingredients in curated library.
            </p>
          ) : (
            filtered.map((item) => {
              const selected = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  style={{
                    textAlign: "left",
                    padding: "11px 13px",
                    borderRadius: 12,
                    border: selected
                      ? "1px solid var(--rose-500)"
                      : "1px solid var(--border-subtle)",
                    background: selected ? "var(--blush-200)" : "var(--ivory-50)",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontWeight: 700, color: "var(--plum-900)" }}>{item.name}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {item.category}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {activeItem && (
          <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <div className="rc-eyebrow" style={{ marginBottom: 4 }}>
                {activeItem.category}
              </div>
              <h2 className="rc-h2" style={{ marginBottom: 8 }}>
                {activeItem.name}
              </h2>
              {activeItem.aliases.length > 0 && (
                <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                  <strong>INCI & Regional Aliases:</strong> {activeItem.aliases.join(", ")}
                </div>
              )}
            </div>

            <div className="rc-chip-row">
              {activeItem.functions.map((f) => (
                <span key={f} className="rc-chip-tag">
                  {f.replaceAll("_", " ")}
                </span>
              ))}
            </div>

            <div className="rc-grid-2">
              <div className="rc-card-blush" style={{ padding: 14 }}>
                <div className="rc-label">Skin Intelligence</div>
                <p style={{ margin: "0 0 8px", fontSize: "0.88rem" }}>
                  {activeItem.skin_relevance?.considerations}
                </p>
                {(activeItem.skin_relevance?.targeted_concerns?.length ?? 0) > 0 && (
                  <div className="rc-chip-row">
                    {activeItem.skin_relevance.targeted_concerns.map((t) => (
                      <span key={t} className="rc-badge rc-badge-good">
                        {t.replaceAll("_", " ")}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rc-card-blush" style={{ padding: 14 }}>
                <div className="rc-label">Hair & Scalp Intelligence</div>
                <p style={{ margin: "0 0 8px", fontSize: "0.88rem" }}>
                  {activeItem.hair_relevance?.considerations}
                </p>
                {(activeItem.hair_relevance?.targeted_concerns?.length ?? 0) > 0 && (
                  <div className="rc-chip-row">
                    {activeItem.hair_relevance.targeted_concerns.map((t) => (
                      <span key={t} className="rc-badge rc-badge-good">
                        {t.replaceAll("_", " ")}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {activeItem.potential_cautions.length > 0 && (
              <div
                style={{
                  padding: "11px 14px",
                  borderRadius: 12,
                  background: "var(--status-warn-bg)",
                  border: "1px solid var(--status-warn-border)",
                  color: "var(--status-warn-fg)",
                  fontSize: "0.88rem",
                }}
              >
                <strong>Potential Cautions:</strong> {activeItem.potential_cautions.join(" ")}
              </div>
            )}

            <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
              <p style={{ margin: "0 0 8px" }}>
                <strong>Evidence Notes:</strong> {activeItem.evidence_notes}
              </p>
              <p style={{ margin: "0 0 8px" }}>
                <strong>Evidence Level:</strong> {activeItem.confidence_or_evidence_level}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Formulation Limitations:</strong> {activeItem.limitations}
              </p>
            </div>

            {activeItem.source_references.length > 0 && (
              <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
                <div className="rc-label">Scientific & Regulatory References</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {activeItem.source_references.map((ref, idx) => (
                    <a
                      key={idx}
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        color: "var(--mauve-600)",
                        fontSize: "0.86rem",
                        textDecoration: "underline",
                      }}
                    >
                      <ExternalLink size={13} />
                      {ref.title}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
