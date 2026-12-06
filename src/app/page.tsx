"use client";

import {
  ArrowRight,
  BookOpen,
  GitCompare,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Waves,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import React from "react";
import { useRosecode } from "@/components/RosecodeProvider";
import { getIngredientCatalogMetadata } from "@/lib/ingredients";
import { getCatalogMetadata } from "@/lib/products";

const MODULE_CARDS = [
  {
    href: "/skin",
    title: "Skin Intelligence Studio",
    subtitle: "Rule-based INCI audit tailored to skin type, concerns, and sensitivities.",
    image: "/images/skin_studio.jpg",
    cta: "Launch Skin Studio",
    icon: Sparkles,
  },
  {
    href: "/hair",
    title: "Hair Intelligence Studio",
    subtitle: "Evaluate scalp compatibility, curl pattern alignment, and conditioning chemistry.",
    image: "/images/hair_studio.jpg",
    cta: "Launch Hair Studio",
    icon: Waves,
  },
  {
    href: "/scanner",
    title: "Smart AI Label Scanner",
    subtitle: "Upload packaging photos for Gemini Vision OCR with mandatory human review.",
    image: "/images/scanner_pipette.jpg",
    cta: "Scan Product Label",
    icon: ScanLine,
  },
  {
    href: "/assistant",
    title: "Product Assistant",
    subtitle: "Match INR Indian-market products strictly from curated brand catalogs.",
    image: "/images/botanical_drops.jpg",
    cta: "Find Catalog Matches",
    icon: ShoppingBag,
  },
  {
    href: "/compare",
    title: "Compare Products",
    subtitle: "Inspect overlapping actives, unique compounds, and trade-offs side by side.",
    image: "/images/routine_hands.jpg",
    cta: "Compare Formulas",
    icon: GitCompare,
  },
  {
    href: "/library",
    title: "Ingredient Library",
    subtitle: "Search 225 cosmetic compounds with aliases, cautions, and CIR/PubMed references.",
    image: "/images/hero_serum.jpg",
    cta: "Browse Reference Library",
    icon: BookOpen,
  },
];

export default function HomePage() {
  const { skinProfile, hairProfile } = useRosecode();
  const ingMeta = getIngredientCatalogMetadata();
  const catMeta = getCatalogMetadata();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {/* Editorial Hero */}
      <section
        className="rc-card-plum"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 0.9fr)",
          gap: 28,
          alignItems: "center",
        }}
      >
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "5px 12px",
              borderRadius: 999,
              background: "rgba(169, 117, 131, 0.25)",
              border: "1px solid rgba(232, 218, 221, 0.28)",
              fontSize: "0.75rem",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "var(--blush-200)",
              marginBottom: 14,
            }}
          >
            <ShieldCheck size={14} /> Hybrid Cosmetic Intelligence
          </div>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(2rem, 3.6vw, 3rem)",
              lineHeight: 1.1,
              margin: "0 0 14px",
              color: "var(--white)",
            }}
          >
            Decode beauty labels with scientific clarity.
          </h1>
          <p
            style={{
              margin: "0 0 22px",
              color: "var(--blush-200)",
              fontSize: "1.02rem",
              maxWidth: "56ch",
            }}
          >
            Rosécode pairs a deterministic INCI compatibility rule engine with human-in-the-loop
            Gemini Vision label extraction — helping you understand skincare & haircare formulas
            without hype or unverified claims.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <Link href="/scanner" className="rc-btn rc-btn-rose">
              <ScanLine size={17} /> Scan Product Label
            </Link>
            <Link
              href="/skin"
              className="rc-btn rc-btn-outline"
              style={{
                background: "rgba(255,255,255,0.08)",
                color: "var(--white)",
                borderColor: "rgba(232,218,221,0.35)",
              }}
            >
              Open Skin Studio <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div
          style={{
            position: "relative",
            borderRadius: 18,
            overflow: "hidden",
            border: "1px solid rgba(232, 218, 221, 0.22)",
            aspectRatio: "4 / 3",
          }}
        >
          <Image
            src="/images/hero_serum.jpg"
            alt="Cosmetic formulation serum dropper"
            fill
            sizes="(max-width: 980px) 100vw, 420px"
            style={{ objectFit: "cover" }}
            priority
          />
        </div>
      </section>

      {/* Live Metrics & Active Profile Summary */}
      <section className="rc-grid-4">
        <div className="rc-card">
          <div className="rc-label">Curated Ingredients</div>
          <div
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "2rem",
              fontWeight: 700,
              color: "var(--plum-900)",
            }}
          >
            {ingMeta.totalIngredients}
          </div>
          <div style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            Deterministic alias & composite resolution
          </div>
        </div>

        <div className="rc-card">
          <div className="rc-label">INR Catalog Products</div>
          <div
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "2rem",
              fontWeight: 700,
              color: "var(--plum-900)",
            }}
          >
            {catMeta.totalProducts}
          </div>
          <div style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            Verified brand links & price status tags
          </div>
        </div>

        <div className="rc-card">
          <div className="rc-label">Active Skin Profile</div>
          <div
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1.45rem",
              fontWeight: 700,
              textTransform: "capitalize",
              color: "var(--plum-900)",
            }}
          >
            {skinProfile.skin_type}
          </div>
          <div style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            {skinProfile.concerns.length} focus concerns ·{" "}
            {skinProfile.avoid_ingredients.length + skinProfile.known_sensitivities.length} flags
          </div>
        </div>

        <div className="rc-card">
          <div className="rc-label">Active Hair Profile</div>
          <div
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1.45rem",
              fontWeight: 700,
              textTransform: "capitalize",
              color: "var(--plum-900)",
            }}
          >
            {hairProfile.hair_pattern} · {hairProfile.scalp_type}
          </div>
          <div style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            {hairProfile.concerns.length} targeted goals
          </div>
        </div>
      </section>

      {/* Studio Module Grid */}
      <section>
        <div className="rc-eyebrow">Platform Studios</div>
        <h2 className="rc-h2" style={{ marginBottom: 16 }}>
          Seven integrated cosmetic intelligence workflows
        </h2>
        <div className="rc-grid-3">
          {MODULE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="rc-card"
                style={{
                  padding: 0,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  transition: "transform 0.16s ease, box-shadow 0.16s ease",
                }}
              >
                <div style={{ position: "relative", height: 158, overflow: "hidden", background: "var(--blush-200)" }}>
                  <Image
                    src={card.image}
                    alt={card.title}
                    fill
                    sizes="(max-width: 980px) 100vw, 360px"
                    style={{ objectFit: "cover" }}
                  />
                </div>
                <div
                  style={{
                    padding: 18,
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        color: "var(--mauve-600)",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        marginBottom: 6,
                      }}
                    >
                      <Icon size={15} /> Cosmetic Module
                    </div>
                    <h3 className="rc-h3" style={{ marginBottom: 6 }}>
                      {card.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                      {card.subtitle}
                    </p>
                  </div>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontWeight: 600,
                      fontSize: "0.88rem",
                      color: "var(--rose-500)",
                    }}
                  >
                    {card.cta} <ArrowRight size={15} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="rc-disclaimer">
        <strong>Scientific & Ethical Boundaries:</strong> Rosécode provides educational ingredient
        intelligence only. It never diagnoses dermatological or trichological conditions, prescribes
        treatments, infers concentration percentages from INCI order alone, or labels unlisted
        ingredients as harmful.
      </div>
    </div>
  );
}
