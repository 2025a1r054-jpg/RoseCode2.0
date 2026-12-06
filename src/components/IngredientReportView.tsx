"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Info,
  ShieldAlert,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import type { AnalysisCategory, AnalysisReport, IngredientAnalysisItem } from "@/lib/types";

const CATEGORY_ORDER: AnalysisCategory[] = [
  "Matches Selected Goal",
  "Potential Concern",
  "User Preference Conflict",
  "General Information",
  "Unknown / Unlisted",
];

function badgeClassForCategory(cat: AnalysisCategory): string {
  switch (cat) {
    case "Matches Selected Goal":
      return "rc-badge rc-badge-good";
    case "Potential Concern":
      return "rc-badge rc-badge-warn";
    case "User Preference Conflict":
      return "rc-badge rc-badge-alert";
    case "Unknown / Unlisted":
      return "rc-badge rc-badge-info";
    default:
      return "rc-badge rc-badge-info";
  }
}

function verdictBadgeClass(verdict: AnalysisReport["verdict"]): string {
  if (verdict === "Good match") return "rc-badge rc-badge-good";
  if (verdict === "Mixed match") return "rc-badge rc-badge-warn";
  return "rc-badge rc-badge-alert";
}

function IconForCategory({ cat }: { cat: AnalysisCategory }) {
  switch (cat) {
    case "Matches Selected Goal":
      return <CheckCircle2 size={14} />;
    case "Potential Concern":
      return <AlertTriangle size={14} />;
    case "User Preference Conflict":
      return <ShieldAlert size={14} />;
    case "Unknown / Unlisted":
      return <HelpCircle size={14} />;
    default:
      return <Info size={14} />;
  }
}

export function IngredientReportView({ report }: { report: AnalysisReport }) {
  const [selectedFilter, setSelectedFilter] = useState<string>("ALL");

  const filteredItems = useMemo(() => {
    if (selectedFilter === "ALL") return report.items;
    return report.items.filter((it) => it.category === selectedFilter);
  }, [report.items, selectedFilter]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Verdict Card */}
      <div className="rc-card-plum">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 12,
          }}
        >
          <div>
            <div
              style={{
                fontSize: "0.74rem",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "var(--rose-400)",
                fontWeight: 600,
              }}
            >
              Deterministic Compatibility Verdict
            </div>
            <h2
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "1.75rem",
                margin: "4px 0 0",
                color: "var(--white)",
              }}
            >
              {report.verdict}
            </h2>
          </div>
          <span className={verdictBadgeClass(report.verdict)} style={{ fontSize: "0.88rem" }}>
            {report.verdict} · {report.known_count}/{report.total_ingredients} Recognized
          </span>
        </div>
        <p style={{ margin: 0, color: "var(--blush-200)", maxWidth: "75ch" }}>
          {report.verdict_summary}
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="rc-chip-row">
        <button
          type="button"
          className={`rc-chip ${selectedFilter === "ALL" ? "active" : ""}`}
          onClick={() => setSelectedFilter("ALL")}
        >
          All ({report.total_ingredients})
        </button>
        {CATEGORY_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`rc-chip ${selectedFilter === cat ? "active" : ""}`}
            onClick={() => setSelectedFilter(cat)}
          >
            {cat} ({report.category_counts[cat] ?? 0})
          </button>
        ))}
      </div>

      {/* Breakdown Cards */}
      {filteredItems.length === 0 ? (
        <div className="rc-card">
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            No ingredients fell into the selected category filter.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {filteredItems.map((item: IngredientAnalysisItem, idx: number) => (
            <div key={`${item.input_name}-${idx}`} className="rc-card">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <h3 className="rc-h3" style={{ margin: 0 }}>
                      {item.canonical_name}
                    </h3>
                    {item.input_name.toLowerCase() !== item.canonical_name.toLowerCase() && (
                      <span className="rc-chip-tag rc-mono">INCI: {item.input_name}</span>
                    )}
                  </div>
                  {item.functions.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 6,
                        marginTop: 8,
                      }}
                    >
                      {item.functions.map((fn) => (
                        <span key={fn} className="rc-chip-tag">
                          {fn.replaceAll("_", " ")}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <span className={badgeClassForCategory(item.category)}>
                  <IconForCategory cat={item.category} />
                  {item.category}
                </span>
              </div>

              <p style={{ margin: "8px 0 10px", color: "var(--text-primary)" }}>
                {item.explanation}
              </p>

              {item.cautions.length > 0 && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 10,
                    background: "var(--status-warn-bg)",
                    border: "1px solid var(--status-warn-border)",
                    color: "var(--status-warn-fg)",
                    fontSize: "0.86rem",
                    marginBottom: 10,
                  }}
                >
                  <strong>Formulation Notes:</strong> {item.cautions.join(" ")}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 16,
                  fontSize: "0.82rem",
                  color: "var(--text-muted)",
                  borderTop: "1px solid var(--border-subtle)",
                  paddingTop: 10,
                }}
              >
                <span>
                  <strong>Basis:</strong> {item.basis}
                </span>
                {item.confidence_level && (
                  <span>
                    <strong>Evidence:</strong> {item.confidence_level}
                  </span>
                )}
                {item.limitations && (
                  <span>
                    <strong>Scope:</strong> {item.limitations}
                  </span>
                )}
              </div>

              {item.sources.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
                  {item.sources.map((src, sIdx) => (
                    <a
                      key={`${src.url}-${sIdx}`}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontSize: "0.8rem",
                        color: "var(--mauve-600)",
                        textDecoration: "underline",
                      }}
                    >
                      <ExternalLink size={12} />
                      {src.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="rc-disclaimer">
        <strong>Educational Notice:</strong> {report.disclaimer}
      </div>
    </div>
  );
}
