"use client";

import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
  Waves,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useMemo, useRef, useState } from "react";
import { useRosecode } from "@/components/RosecodeProvider";
import { lookupIngredient } from "@/lib/ingredients";
import type { ScanLabelResponse } from "@/lib/types";

interface ProcessedImageInfo {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  fingerprint: string;
  sizeKb: number;
}

async function preprocessImageClient(file: File): Promise<ProcessedImageInfo> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1600;
  let targetW = bitmap.width;
  let targetH = bitmap.height;

  if (Math.max(targetW, targetH) > maxDim) {
    const scale = maxDim / Math.max(targetW, targetH);
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas context unavailable for image normalization.");
  }

  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  const outMime = file.type === "image/png" && targetW * targetH < 900_000 ? "image/png" : "image/jpeg";
  const dataUrl = canvas.toDataURL(outMime, 0.9);
  const sizeKb = Math.round((dataUrl.length * 0.75) / 1024);
  const fingerprint = `${file.name}:${file.size}:${targetW}x${targetH}:${dataUrl.slice(0, 96)}`;

  return {
    dataUrl,
    mimeType: outMime,
    width: targetW,
    height: targetH,
    fingerprint,
    sizeKb,
  };
}

export default function ScannerPage() {
  const router = useRouter();
  const {
    scannerDraft,
    setScannerDraft,
    setSkinIngredientsText,
    setHairIngredientsText,
  } = useRosecode();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanCacheRef = useRef<Map<string, ScanLabelResponse>>(new Map());

  const [imageInfo, setImageInfo] = useState<ProcessedImageInfo | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string>("");
  const [latencyInfo, setLatencyInfo] = useState<string>("");
  const [newTokenInput, setNewTokenInput] = useState<string>("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError("");
    try {
      const processed = await preprocessImageClient(file);
      setImageInfo(processed);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Could not process the selected image file.",
      );
    }
  };

  const runVisionScan = async () => {
    if (!imageInfo || scanning) return;
    setScanError("");

    const cached = scanCacheRef.current.get(imageInfo.fingerprint);
    if (cached) {
      setScannerDraft({
        ingredients: cached.ingredients,
        uncertainItems: cached.uncertain_items,
        unreadableSegments: cached.unreadable_segments,
        warnings: cached.warnings,
        lastImageHash: imageInfo.fingerprint,
      });
      setLatencyInfo("Loaded from local scan cache (zero duplicate API call)");
      return;
    }

    setScanning(true);
    try {
      const res = await fetch("/api/scan-label", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: imageInfo.dataUrl,
          mimeType: imageInfo.mimeType,
        }),
      });
      const data = (await res.json()) as ScanLabelResponse;

      if (!res.ok || data.error) {
        setScanError(data.error || "Unable to extract ingredients from image.");
        if (data.warnings?.length) {
          setScannerDraft((prev) => ({ ...prev, warnings: data.warnings }));
        }
        return;
      }

      scanCacheRef.current.set(imageInfo.fingerprint, data);
      setScannerDraft({
        ingredients: data.ingredients ?? [],
        uncertainItems: data.uncertain_items ?? [],
        unreadableSegments: data.unreadable_segments ?? [],
        warnings: data.warnings ?? [],
        lastImageHash: imageInfo.fingerprint,
      });
      setLatencyInfo(
        `${data.model_used ?? "Gemini Vision"} completed in ${data.latency_ms ?? 0} ms`,
      );
    } catch {
      setScanError(
        "Network error while contacting /api/scan-label. You can still type or paste ingredients into the manual review editor below.",
      );
    } finally {
      setScanning(false);
    }
  };

  const recognitionStats = useMemo(() => {
    let recognized = 0;
    for (const item of scannerDraft.ingredients) {
      if (lookupIngredient(item)) recognized += 1;
    }
    return {
      total: scannerDraft.ingredients.length,
      recognized,
      unlisted: scannerDraft.ingredients.length - recognized,
    };
  }, [scannerDraft.ingredients]);

  const addReviewIngredient = () => {
    const tokens = newTokenInput
      .split(/[,;\n\r]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    setScannerDraft((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, ...tokens],
    }));
    setNewTokenInput("");
  };

  const updateTokenAt = (index: number, value: string) => {
    setScannerDraft((prev) => {
      const next = [...prev.ingredients];
      next[index] = value;
      return { ...prev, ingredients: next };
    });
  };

  const removeTokenAt = (index: number) => {
    setScannerDraft((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== index),
    }));
  };

  const promoteUncertainItem = (token: string) => {
    setScannerDraft((prev) => ({
      ...prev,
      uncertainItems: prev.uncertainItems.filter((x) => x !== token),
      ingredients: [...prev.ingredients, token.replace(/\?/g, "").trim()],
    }));
  };

  const handOffToStudio = (target: "skin" | "hair") => {
    const joined = scannerDraft.ingredients
      .map((s) => s.trim())
      .filter(Boolean)
      .join(", ");
    if (!joined) return;
    if (target === "skin") {
      setSkinIngredientsText(joined);
      router.push("/skin");
    } else {
      setHairIngredientsText(joined);
      router.push("/hair");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div className="rc-eyebrow">
          <ScanLine size={14} /> Hybrid Gemini Vision + Human Review
        </div>
        <h1 className="rc-h1">Smart AI Label Scanner</h1>
        <p className="rc-lead">
          Upload a clear photo of any cosmetic product&apos;s Ingredients block. Blurry or obscured
          words are quarantined separately for your confirmation before rule evaluation.
        </p>
      </div>

      {/* Upload & Preview Panel */}
      <div className="rc-grid-2">
        <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="rc-h3" style={{ margin: 0 }}>
            1. Upload & Normalize Label Image
          </h2>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: "2px dashed var(--border-strong)",
              borderRadius: 16,
              padding: "28px 18px",
              background: "var(--ivory-50)",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
              color: "var(--plum-900)",
            }}
          >
            <Upload size={26} color="var(--rose-500)" />
            <strong>Click to choose a PNG, JPG, or WebP packaging photo</strong>
            <span style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
              Auto-resized in-browser (max 1600px) to speed up OCR while preserving small INCI text
            </span>
          </button>

          {imageInfo && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                padding: "10px 14px",
                borderRadius: 12,
                background: "var(--blush-100)",
                fontSize: "0.85rem",
              }}
            >
              <span>
                Normalized: <strong>{imageInfo.width}×{imageInfo.height}px</strong> ({imageInfo.sizeKb}{" "}
                KB)
              </span>
              <button
                type="button"
                className="rc-btn rc-btn-primary"
                onClick={runVisionScan}
                disabled={scanning}
              >
                {scanning ? (
                  <>
                    <Loader2 size={16} className="spin" /> Scanning Label...
                  </>
                ) : (
                  <>
                    <ScanLine size={16} /> Extract Ingredients with Gemini
                  </>
                )}
              </button>
            </div>
          )}

          {latencyInfo && (
            <div style={{ fontSize: "0.82rem", color: "var(--status-good-fg)" }}>{latencyInfo}</div>
          )}

          {scanError && (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                background: "var(--status-warn-bg)",
                border: "1px solid var(--status-warn-border)",
                color: "var(--status-warn-fg)",
                fontSize: "0.88rem",
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{scanError}</span>
            </div>
          )}
        </div>

        <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="rc-h3" style={{ margin: 0 }}>
            Image Preview
          </h2>
          <div
            style={{
              position: "relative",
              flex: 1,
              minHeight: 220,
              borderRadius: 14,
              overflow: "hidden",
              background: "var(--blush-100)",
              border: "1px solid var(--border-subtle)",
              display: "grid",
              placeItems: "center",
            }}
          >
            {imageInfo ? (
              <Image
                src={imageInfo.dataUrl}
                alt="Uploaded cosmetic ingredient label preview"
                width={imageInfo.width}
                height={imageInfo.height}
                unoptimized
                style={{ maxWidth: "100%", maxHeight: 300, width: "auto", height: "auto", objectFit: "contain" }}
              />
            ) : (
              <Image
                src="/images/scanner_pipette.jpg"
                alt="Editorial dropper and cosmetic label illustration"
                fill
                sizes="(max-width: 980px) 100vw, 520px"
                style={{ objectFit: "cover" }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Warnings & Uncertain / Unreadable Panels */}
      {(scannerDraft.warnings.length > 0 ||
        scannerDraft.uncertainItems.length > 0 ||
        scannerDraft.unreadableSegments.length > 0) && (
        <div className="rc-card-blush" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="rc-h3" style={{ margin: 0 }}>
            OCR Uncertainty & Quality Notices (Not Guessed)
          </h2>

          {scannerDraft.warnings.map((w, i) => (
            <div key={i} style={{ fontSize: "0.88rem", color: "var(--status-warn-fg)" }}>
              • {w}
            </div>
          ))}

          {scannerDraft.uncertainItems.length > 0 && (
            <div>
              <div className="rc-label">Uncertain / Partially Legible Tokens (Click to Promote & Edit)</div>
              <div className="rc-chip-row">
                {scannerDraft.uncertainItems.map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    className="rc-chip"
                    style={{
                      background: "var(--status-warn-bg)",
                      borderColor: "var(--status-warn-border)",
                    }}
                    onClick={() => promoteUncertainItem(tok)}
                  >
                    <Plus size={13} /> {tok}
                  </button>
                ))}
              </div>
            </div>
          )}

          {scannerDraft.unreadableSegments.length > 0 && (
            <div>
              <div className="rc-label">Unreadable Label Segments</div>
              <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                {scannerDraft.unreadableSegments.join(" · ")}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Human-in-the-loop Verification Editor */}
      <div className="rc-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div>
            <h2 className="rc-h2" style={{ margin: 0 }}>
              2. Human Review & Confirmation Editor
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
              Verify extracted INCI spelling before analysis: {recognitionStats.total} items (
              {recognitionStats.recognized} matched in catalog · {recognitionStats.unlisted} unlisted)
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              className="rc-btn rc-btn-primary"
              disabled={scannerDraft.ingredients.length === 0}
              onClick={() => handOffToStudio("skin")}
            >
              <Sparkles size={16} /> Analyze in Skin Studio <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="rc-btn rc-btn-rose"
              disabled={scannerDraft.ingredients.length === 0}
              onClick={() => handOffToStudio("hair")}
            >
              <Waves size={16} /> Analyze in Hair Studio <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Add or paste manually */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input
            className="rc-input"
            style={{ flex: 1, minWidth: 240 }}
            placeholder="Add or paste ingredient(s), comma-separated (works even without API key)..."
            value={newTokenInput}
            onChange={(e) => setNewTokenInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addReviewIngredient();
              }
            }}
          />
          <button type="button" className="rc-btn rc-btn-outline" onClick={addReviewIngredient}>
            <Plus size={16} /> Add Ingredient(s)
          </button>
        </div>

        {scannerDraft.ingredients.length === 0 ? (
          <div
            style={{
              padding: 20,
              borderRadius: 12,
              background: "var(--ivory-50)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-muted)",
              fontSize: "0.92rem",
            }}
          >
            No ingredients queued yet. Upload a label image and click &ldquo;Extract Ingredients with
            Gemini&rdquo;, or paste comma-separated INCI names above to review manually.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {scannerDraft.ingredients.map((item, idx) => {
              const matched = lookupIngredient(item);
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 10px",
                    borderRadius: 12,
                    background: "var(--ivory-50)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <span className="rc-mono" style={{ fontSize: "0.78rem", width: 28, color: "var(--text-muted)" }}>
                    #{idx + 1}
                  </span>
                  <input
                    className="rc-input rc-mono"
                    style={{ padding: "7px 10px", flex: 1 }}
                    value={item}
                    onChange={(e) => updateTokenAt(idx, e.target.value)}
                  />
                  {matched ? (
                    <span className="rc-badge rc-badge-good">
                      <Check size={12} /> {matched.name}
                    </span>
                  ) : (
                    <span className="rc-badge rc-badge-info">Unlisted</span>
                  )}
                  <button
                    type="button"
                    className="rc-btn rc-btn-outline"
                    style={{ padding: "7px 10px" }}
                    onClick={() => removeTokenAt(idx)}
                    aria-label={`Remove ${item}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
