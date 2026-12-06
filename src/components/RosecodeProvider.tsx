"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Domain, HairProfile, SkinProfile } from "@/lib/types";

export interface CompareDraft {
  domain: Domain;
  productAName: string;
  ingredientsA: string;
  productBName: string;
  ingredientsB: string;
}

interface RosecodeContextValue {
  skinProfile: SkinProfile;
  setSkinProfile: React.Dispatch<React.SetStateAction<SkinProfile>>;
  hairProfile: HairProfile;
  setHairProfile: React.Dispatch<React.SetStateAction<HairProfile>>;
  skinIngredientsText: string;
  setSkinIngredientsText: React.Dispatch<React.SetStateAction<string>>;
  hairIngredientsText: string;
  setHairIngredientsText: React.Dispatch<React.SetStateAction<string>>;
  scannerDraft: {
    ingredients: string[];
    uncertainItems: string[];
    unreadableSegments: string[];
    warnings: string[];
    lastImageHash: string;
  };
  setScannerDraft: React.Dispatch<
    React.SetStateAction<{
      ingredients: string[];
      uncertainItems: string[];
      unreadableSegments: string[];
      warnings: string[];
      lastImageHash: string;
    }>
  >;
  compareDraft: CompareDraft;
  setCompareDraft: React.Dispatch<React.SetStateAction<CompareDraft>>;
}

const DEFAULT_SKIN_PROFILE: SkinProfile = {
  skin_type: "oily",
  concerns: ["Barrier Support", "Oiliness"],
  product_category: "serum",
  main_goal: "barrier repair",
  avoid_ingredients: ["Fragrance"],
  known_sensitivities: [],
};

const DEFAULT_HAIR_PROFILE: HairProfile = {
  hair_pattern: "wavy",
  scalp_type: "normal",
  hair_characteristics: ["medium"],
  concerns: ["Frizz", "Conditioning"],
  hair_goals: ["Smooth cuticles"],
  product_category: "conditioner",
  avoid_ingredients: [],
  known_sensitivities: [],
};

const DEFAULT_SKIN_INCI =
  "Aqua, Glycerin, Niacinamide, Panthenol, Ceramide NP, Sodium Hyaluronate, Allantoin, Phenoxyethanol, Ethylhexylglycerin";

const DEFAULT_HAIR_INCI =
  "Aqua, Cetearyl Alcohol, Behentrimonium Chloride, Amodimethicone, Hydrolyzed Wheat Protein, Argania Spinosa Kernel Oil, Panthenol, Phenoxyethanol";

const DEFAULT_COMPARE: CompareDraft = {
  domain: "skin",
  productAName: "Barrier Niacinamide Serum",
  ingredientsA: "Aqua, Niacinamide, Glycerin, Panthenol, Ceramide NP, Allantoin, Phenoxyethanol",
  productBName: "Clarifying BHA Gel",
  ingredientsB: "Aqua, Propanediol, Salicylic Acid, Betaine, Sodium Hydroxide, Phenoxyethanol, Fragrance",
};

const STORAGE_KEY = "rosecode_studio_state_v2";

const RosecodeContext = createContext<RosecodeContextValue | null>(null);

export function RosecodeProvider({ children }: { children: React.ReactNode }) {
  const [skinProfile, setSkinProfile] = useState<SkinProfile>(DEFAULT_SKIN_PROFILE);
  const [hairProfile, setHairProfile] = useState<HairProfile>(DEFAULT_HAIR_PROFILE);
  const [skinIngredientsText, setSkinIngredientsText] = useState<string>(DEFAULT_SKIN_INCI);
  const [hairIngredientsText, setHairIngredientsText] = useState<string>(DEFAULT_HAIR_INCI);
  const [compareDraft, setCompareDraft] = useState<CompareDraft>(DEFAULT_COMPARE);
  const [scannerDraft, setScannerDraft] = useState<{
    ingredients: string[];
    uncertainItems: string[];
    unreadableSegments: string[];
    warnings: string[];
    lastImageHash: string;
  }>({
    ingredients: [],
    uncertainItems: [],
    unreadableSegments: [],
    warnings: [],
    lastImageHash: "",
  });

  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.skinProfile) setSkinProfile(parsed.skinProfile);
          if (parsed.hairProfile) setHairProfile(parsed.hairProfile);
          if (typeof parsed.skinIngredientsText === "string") {
            setSkinIngredientsText(parsed.skinIngredientsText);
          }
          if (typeof parsed.hairIngredientsText === "string") {
            setHairIngredientsText(parsed.hairIngredientsText);
          }
          if (parsed.compareDraft) setCompareDraft(parsed.compareDraft);
        }
      } catch {
        // Ignore storage read errors safely
      } finally {
        if (active) setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          skinProfile,
          hairProfile,
          skinIngredientsText,
          hairIngredientsText,
          compareDraft,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    hydrated,
    skinProfile,
    hairProfile,
    skinIngredientsText,
    hairIngredientsText,
    compareDraft,
  ]);

  return (
    <RosecodeContext.Provider
      value={{
        skinProfile,
        setSkinProfile,
        hairProfile,
        setHairProfile,
        skinIngredientsText,
        setSkinIngredientsText,
        hairIngredientsText,
        setHairIngredientsText,
        scannerDraft,
        setScannerDraft,
        compareDraft,
        setCompareDraft,
      }}
    >
      {children}
    </RosecodeContext.Provider>
  );
}

export function useRosecode() {
  const ctx = useContext(RosecodeContext);
  if (!ctx) {
    throw new Error("useRosecode must be used inside RosecodeProvider");
  }
  return ctx;
}
