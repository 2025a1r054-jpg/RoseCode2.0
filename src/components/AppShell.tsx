"use client";

import {
  BookOpen,
  GitCompare,
  Home,
  Menu,
  ScanLine,
  ShoppingBag,
  Sparkles,
  Waves,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useState } from "react";
import { useRosecode } from "./RosecodeProvider";

const NAV_ITEMS = [
  { href: "/", label: "Home Dashboard", icon: Home },
  { href: "/skin", label: "Skin Studio", icon: Sparkles },
  { href: "/hair", label: "Hair Studio", icon: Waves },
  { href: "/scanner", label: "AI Label Scanner", icon: ScanLine },
  { href: "/assistant", label: "Product Assistant", icon: ShoppingBag },
  { href: "/compare", label: "Compare Products", icon: GitCompare },
  { href: "/library", label: "Ingredient Library", icon: BookOpen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { skinProfile, hairProfile } = useRosecode();

  return (
    <div className="rc-shell">
      <div className="rc-mobile-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="rc-brand-mark" style={{ width: 32, height: 32, fontSize: "1rem" }}>
            R
          </div>
          <span style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem" }}>Rosécode</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          style={{
            background: "transparent",
            border: "none",
            color: "var(--ivory-50)",
            cursor: "pointer",
            padding: 4,
          }}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      <aside className={`rc-sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="rc-brand">
          <div className="rc-brand-mark">R</div>
          <div>
            <div className="rc-brand-title">Rosécode</div>
            <div className="rc-brand-sub">Cosmetic Intelligence</div>
          </div>
        </div>

        <nav className="rc-nav" aria-label="Main modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rc-nav-link ${active ? "active" : ""}`}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="rc-sidebar-card">
          <div
            style={{
              fontSize: "0.7rem",
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "var(--rose-400)",
              marginBottom: 8,
              fontWeight: 600,
            }}
          >
            Active Studio Profiles
          </div>
          <div style={{ marginBottom: 6 }}>
            <strong style={{ color: "var(--white)" }}>Skin:</strong>{" "}
            <span style={{ textTransform: "capitalize" }}>{skinProfile.skin_type}</span>
            {skinProfile.avoid_ingredients.length > 0 && (
              <span style={{ color: "var(--blush-200)" }}>
                {" "}
                · Avoid {skinProfile.avoid_ingredients.join(", ")}
              </span>
            )}
          </div>
          <div>
            <strong style={{ color: "var(--white)" }}>Hair:</strong>{" "}
            <span style={{ textTransform: "capitalize" }}>
              {hairProfile.hair_pattern} / {hairProfile.scalp_type} scalp
            </span>
          </div>
        </div>
      </aside>

      <div className="rc-main-wrap">
        <main className="rc-main">{children}</main>
        <footer className="rc-footer">
          Rosécode Cosmetic Intelligence Platform · Educational ingredient analysis only — not
          medical advice, diagnosis, or prescription. Deterministic rule matching paired with
          human-reviewed Gemini Vision OCR.
        </footer>
      </div>
    </div>
  );
}
