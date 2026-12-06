import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import type { ScanLabelResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BASE64_BYTES = 8 * 1024 * 1024; // ~8 MB cap after client-side resizing
const API_TIMEOUT_MS = 25_000;

function buildExtractionPrompt(): string {
  return [
    "You are an exact cosmetic INCI ingredient label transcription assistant.",
    "Carefully examine the uploaded cosmetic packaging image and transcribe the Ingredients / Composition block ONLY.",
    "",
    "Strict Transcription Rules:",
    "1. Preserve the EXACT original printed order of ingredients.",
    "2. Rejoin multi-line wrapped chemical names across line breaks (e.g. 'Sodium' + 'Hyaluronate' -> 'Sodium Hyaluronate').",
    "3. Keep chemical locants intact inside ingredients (e.g. '1,2-Hexanediol', 'C10-30 Alkyl Acrylate Crosspolymer').",
    "4. Carefully distinguish Color Index prefixes like 'CI 77891' or 'CI 77492' from chloride salts.",
    "5. Preserve parenthetical INCI aliases when printed as a single token (e.g. 'Water (Aqua)').",
    "6. Do NOT include marketing claims, instructions, warnings, batch codes, manufacturer addresses, or brand slogans in 'ingredients'.",
    "7. NEVER guess blurry, glared, cut-off, or obscured words:",
    "   - Place partially legible or ambiguous tokens inside 'uncertain_items'.",
    "   - Place completely illegible regions inside 'unreadable_segments'.",
    "   - Add helpful image quality notices (e.g. glare, curved bottle edge, truncated label) to 'warnings'.",
    "",
    "Return ONLY valid JSON with exact keys:",
    "{",
    '  "ingredients": string[],',
    '  "uncertain_items": string[],',
    '  "unreadable_segments": string[],',
    '  "warnings": string[]',
    "}",
  ].join("\n");
}

function isUncertainToken(token: string): boolean {
  const s = token.trim().toLowerCase();
  return (
    s.includes("?") ||
    s.includes("[uncertain") ||
    s.includes("unreadable") ||
    s.includes("illegible") ||
    s.endsWith("...") ||
    s.startsWith("...")
  );
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of val) {
    if (typeof entry !== "string") continue;
    const cleaned = entry.trim().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function parseModelJsonResponse(rawText: string): ScanLabelResponse {
  let cleaned = (rawText || "").trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }

  let parsed: Record<string, unknown> = {};
  try {
    const obj = JSON.parse(cleaned);
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      parsed = obj as Record<string, unknown>;
    }
  } catch {
    const lines = cleaned
      .split(/[,;\n\r]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const uncertain = lines.filter(isUncertainToken);
    const certain = lines.filter((l) => !isUncertainToken(l));
    return {
      ingredients: certain,
      uncertain_items: uncertain,
      unreadable_segments: [],
      warnings: [
        "Model output required fallback list parsing; please review every extracted ingredient before analysis.",
      ],
    };
  }

  const rawIngredients = normalizeStringArray(parsed.ingredients);
  const uncertainItems = normalizeStringArray(parsed.uncertain_items);
  const unreadableSegments = normalizeStringArray(parsed.unreadable_segments);
  const warnings = normalizeStringArray(parsed.warnings);

  const cleanIngredients: string[] = [];
  const uncertainSet = new Set(uncertainItems.map((u) => u.toLowerCase()));

  for (const item of rawIngredients) {
    if (isUncertainToken(item)) {
      if (!uncertainSet.has(item.toLowerCase())) {
        uncertainItems.push(item);
        uncertainSet.add(item.toLowerCase());
      }
    } else {
      cleanIngredients.push(item);
    }
  }

  return {
    ingredients: cleanIngredients,
    uncertain_items: uncertainItems,
    unreadable_segments: unreadableSegments,
    warnings,
  };
}

function classifyGeminiError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const msg = err instanceof Error ? err.message : String(err ?? "Unknown OCR error");
  const lower = msg.toLowerCase();

  if (lower.includes("abort") || lower.includes("timeout") || lower.includes("timed out")) {
    return {
      status: 504,
      code: "OCR_TIMEOUT",
      message:
        "The Gemini Vision scan timed out. Try cropping tightly around the Ingredients section or paste the ingredient list manually.",
    };
  }
  if (lower.includes("401") || lower.includes("403") || lower.includes("api key") || lower.includes("permission")) {
    return {
      status: 401,
      code: "INVALID_CREDENTIALS",
      message:
        "Gemini API credentials appear invalid or unauthorized. Verify GEMINI_API_KEY in .env.local or Vercel environment variables.",
    };
  }
  if (lower.includes("404") || lower.includes("not found")) {
    return {
      status: 502,
      code: "MODEL_NOT_FOUND",
      message:
        "Configured Gemini Vision model was unavailable. Check GEMINI_MODEL in your server environment configuration.",
    };
  }
  if (lower.includes("429") || lower.includes("quota") || lower.includes("rate limit")) {
    return {
      status: 429,
      code: "RATE_LIMIT",
      message:
        "Gemini API rate limit or quota reached. Wait a moment and retry, or enter the ingredient list manually.",
    };
  }
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("overloaded")) {
    return {
      status: 503,
      code: "SERVICE_UNAVAILABLE",
      message:
        "Gemini Vision service is temporarily busy. Please retry in a few seconds or continue with manual entry.",
    };
  }

  return {
    status: 500,
    code: "OCR_FAILED",
    message:
      "Unable to extract ingredients from this image right now. You can retry with a clearer crop or edit ingredients manually.",
  };
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = (process.env.GEMINI_MODEL || "gemini-4-hydrogen").trim();

  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return NextResponse.json(
      {
        ingredients: [],
        uncertain_items: [],
        unreadable_segments: [],
        warnings: [
          "GEMINI_API_KEY is not configured on the server. Manual ingredient entry and editing remain fully operational.",
        ],
        error_code: "MISSING_API_KEY",
        error:
          "Server GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to .env.local (local) or Vercel Project Settings -> Environment Variables, or type/paste your INCI list directly in the review editor below.",
      } satisfies ScanLabelResponse,
      { status: 503 },
    );
  }

  let base64Data = "";
  let mimeType = "image/jpeg";

  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          {
            ingredients: [],
            uncertain_items: [],
            unreadable_segments: [],
            warnings: [],
            error_code: "MISSING_FILE",
            error: "No image file provided in the multipart upload.",
          } satisfies ScanLabelResponse,
          { status: 400 },
        );
      }
      mimeType = file.type || "image/jpeg";
      const arrayBuf = await file.arrayBuffer();
      base64Data = Buffer.from(arrayBuf).toString("base64");
    } else {
      const body = (await request.json()) as {
        imageBase64?: string;
        mimeType?: string;
      };
      if (!body?.imageBase64 || typeof body.imageBase64 !== "string") {
        return NextResponse.json(
          {
            ingredients: [],
            uncertain_items: [],
            unreadable_segments: [],
            warnings: [],
            error_code: "MISSING_IMAGE",
            error: "Request body must include imageBase64.",
          } satisfies ScanLabelResponse,
          { status: 400 },
        );
      }
      const dataUrlMatch = body.imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (dataUrlMatch) {
        mimeType = dataUrlMatch[1];
        base64Data = dataUrlMatch[2];
      } else {
        mimeType = body.mimeType || "image/jpeg";
        base64Data = body.imageBase64;
      }
    }
  } catch {
    return NextResponse.json(
      {
        ingredients: [],
        uncertain_items: [],
        unreadable_segments: [],
        warnings: [],
        error_code: "INVALID_PAYLOAD",
        error: "Unable to read uploaded image payload.",
      } satisfies ScanLabelResponse,
      { status: 400 },
    );
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      {
        ingredients: [],
        uncertain_items: [],
        unreadable_segments: [],
        warnings: [],
        error_code: "UNSUPPORTED_FORMAT",
        error: "Unsupported image type. Please upload a PNG, JPG, or WebP label photograph.",
      } satisfies ScanLabelResponse,
      { status: 415 },
    );
  }

  if (!base64Data || base64Data.length > MAX_BASE64_BYTES * 1.4) {
    return NextResponse.json(
      {
        ingredients: [],
        uncertain_items: [],
        unreadable_segments: [],
        warnings: [],
        error_code: "PAYLOAD_TOO_LARGE",
        error: "Image payload exceeds the 8 MB server limit. Please resize or crop the label image.",
      } satisfies ScanLabelResponse,
      { status: 413 },
    );
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: API_TIMEOUT_MS },
    });

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType,
          },
        },
        buildExtractionPrompt(),
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
        abortSignal: controller.signal,
      },
    });

    clearTimeout(timeoutHandle);

    const rawText = response.text ?? "";
    if (!rawText.trim()) {
      return NextResponse.json(
        {
          ingredients: [],
          uncertain_items: [],
          unreadable_segments: [],
          warnings: [
            "Gemini returned an empty response for this label image. Ensure the Ingredients list is brightly lit and clearly framed.",
          ],
          model_used: model,
          latency_ms: Date.now() - startedAt,
        } satisfies ScanLabelResponse,
        { status: 200 },
      );
    }

    const structured = parseModelJsonResponse(rawText);
    return NextResponse.json(
      {
        ...structured,
        model_used: model,
        latency_ms: Date.now() - startedAt,
      } satisfies ScanLabelResponse,
      { status: 200 },
    );
  } catch (err) {
    clearTimeout(timeoutHandle);
    const classified = classifyGeminiError(err);
    return NextResponse.json(
      {
        ingredients: [],
        uncertain_items: [],
        unreadable_segments: [],
        warnings: [],
        model_used: model,
        latency_ms: Date.now() - startedAt,
        error_code: classified.code,
        error: classified.message,
      } satisfies ScanLabelResponse,
      { status: classified.status },
    );
  }
}
