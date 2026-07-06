import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";

function extractJson(text: string): unknown {
  if (!text) throw new Error("empty");
  let t = text
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  // strip ```json ... ``` or ``` ... ``` fences
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  try {
    return JSON.parse(t);
  } catch {
    const objectStart = t.indexOf("{");
    const arrayStart = t.indexOf("[");
    const first = [objectStart, arrayStart].filter((i) => i !== -1).sort((a, b) => a - b)[0] ?? -1;
    const last = first !== -1 && t[first] === "[" ? t.lastIndexOf("]") : t.lastIndexOf("}");
    if (first !== -1 && last > first) {
      const sliced = t
        .slice(first, last + 1)
        .replace(/,\s*([}\]])/g, "$1")
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
      return JSON.parse(sliced);
    }
    throw new Error("no json");
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asText(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") return JSON.stringify(value);
  return fallback;
}

function asTextList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => asText(item)).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(/\n|•|- /)
      .map((item) => item.replace(/^\d+[.)]\s*/, "").trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeDeepDesire(value: unknown): string {
  if (typeof value === "string") return value.trim();
  const record = asRecord(value);
  const parts = [
    asText(record.framework_type ?? record.type ?? record.self ?? record.framework),
    asText(record.emotional_charge ?? record.charge),
    asText(record.explanation ?? record.reason ?? record.summary),
  ].filter(Boolean);
  return parts.length ? parts.join(" — ") : asText(value);
}

function normalizeStrategy(value: unknown): z.infer<typeof StrategySchema> {
  const record = asRecord(value);
  const anglesValue = Array.isArray(record.angles) ? record.angles : [];
  const normalized = {
    avatar: asText(record.avatar),
    deep_desire: normalizeDeepDesire(record.deep_desire),
    objections: asTextList(record.objections).slice(0, 5),
    angles: anglesValue
      .map((item) => {
        const angle = asRecord(item);
        return {
          name: asText(angle.name ?? angle.angle ?? angle.title, "Angle"),
          reason: asText(angle.reason ?? angle.rationale ?? angle.why),
        };
      })
      .filter((angle) => angle.name && angle.reason)
      .slice(0, 3),
    hooks: asTextList(record.hooks).slice(0, 5),
    benefits: asTextList(record.benefits).slice(0, 5),
  };
  return StrategySchema.parse(normalized);
}

function normalizeMatrix(value: unknown): z.infer<typeof MatrixSchema> {
  const record = asRecord(value);
  const variantsValue = Array.isArray(record.variants) ? record.variants : [];
  const variants = variantsValue.map((variant, variantIndex) => {
    const variantRecord = asRecord(variant);
    const scenesValue = Array.isArray(variantRecord.scenes) ? variantRecord.scenes : [];
    return {
      name: asText(variantRecord.name ?? variantRecord.hook, `Variant ${variantIndex + 1}`),
      scenes: scenesValue.map((scene, sceneIndex) => {
        const sceneRecord = asRecord(scene);
        const duration = Number(sceneRecord.duration ?? sceneRecord.seconds ?? 5);
        return {
          type: asText(sceneRecord.type ?? sceneRecord.scene_type, `Scene ${sceneIndex + 1}`),
          duration: Number.isFinite(duration) ? Math.max(1, Math.round(duration)) : 5,
          visual: asText(sceneRecord.visual ?? sceneRecord.visual_description ?? sceneRecord.description),
          camera: asText(sceneRecord.camera ?? sceneRecord.camera_cue ?? sceneRecord.shot, "handheld close-up"),
          voiceover: asText(sceneRecord.voiceover ?? sceneRecord.vo ?? sceneRecord.script),
          overlay: asText(sceneRecord.overlay ?? sceneRecord.subtitle_overlay ?? sceneRecord.subtitle),
        };
      }),
    };
  });
  return MatrixSchema.parse({ variants });
}

async function loadGateway() {
  const { createLovableGateway } = await import("./ai-gateway.server");
  const provider = createLovableGateway();
  return (id: string) => provider(id);
}

const StrategyIn = z.object({
  name: z.string(),
  category: z.string().optional(),
  price: z.number().optional().nullable(),
  raw: z.string().min(1),
});

const StrategySchema = z.object({
  avatar: z.string(),
  deep_desire: z.string(),
  objections: z.array(z.string()),
  angles: z.array(z.object({ name: z.string(), reason: z.string() })),
  hooks: z.array(z.string()),
  benefits: z.array(z.string()),
});

export const analyzeStrategy = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => StrategyIn.parse(d))
  .handler(async ({ data }) => {
    const model = (await loadGateway())("google/gemini-3-flash-preview");
    const prompt = `You are a Tunisian direct-response e-commerce strategist. Analyze this product intake and produce a JSON strategy brief.

Product: ${data.name}
Category: ${data.category ?? "n/a"}
Price: ${data.price ?? "n/a"} TND
Raw input (reviews, competitor copy, product specs):
"""
${data.raw.slice(0, 40000)}
"""

Return concise, high-signal fields:
- avatar: 2-4 sentences on the target customer's demographics, daily routine and core frustrations.
- deep_desire: Map to Sarah Levinger's self-framework. State whether the strongest pull is Actual/Ideal/Ought and the emotional charge (Negative-Strong, Positive-Strong, or Positive-Gentle), then explain in 1-2 sentences.
- objections: Top 3 objections real users raise (short strings).
- angles: 3 best-fitting angles from the 12 e-commerce angles (Daily Problem Solver, Instant Demonstration, Time Saver, Effort Reduction, Before/After, Convenience Upgrade, Family Comfort, Save Money, Replace Traditional, Multiple Benefits, Satisfaction Demo, Problem->Demo->Result). Each with a one-sentence reason.
- hooks: Exactly 5 distinct Tunisian Darija opening hooks (in Arabic script). Punchy, casual, spoken-language style.
- benefits: 5 specific product benefits (short, concrete, buyer-language).

Return ONLY valid JSON matching the schema.`;

    try {
      const { text } = await generateText({
        model,
        prompt,
      });
      return normalizeStrategy(extractJson(text));
    } catch (e) {
      console.error("Strategy generation failed", e);
      throw new Error("AI failed to produce a valid strategy. Try again with more input.");
    }
  });

const MatrixIn = z.object({
  projectName: z.string(),
  strategy: z.any(),
  selectedHooks: z.array(z.string()).min(1),
  skeleton: z.string(),
  triggers: z.array(z.string()),
});

const SceneSchema = z.object({
  type: z.string(),
  duration: z.number(),
  visual: z.string(),
  camera: z.string(),
  voiceover: z.string(),
  overlay: z.string().optional(),
});

const MatrixSchema = z.object({
  variants: z.array(
    z.object({
      name: z.string(),
      scenes: z.array(SceneSchema),
    }),
  ),
});

export const generateMatrix = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => MatrixIn.parse(d))
  .handler(async ({ data }) => {
    const model = (await loadGateway())("google/gemini-3-flash-preview");
    const prompt = `You are building a storyboard MATRIX for a Tunisian direct-response ad.
Product: ${data.projectName}
Skeleton format: ${data.skeleton}
Psychological triggers to weave in: ${data.triggers.join(", ")}
Strategy JSON: ${JSON.stringify(data.strategy).slice(0, 6000)}

Build one variant per selected hook. Each variant is a 5-scene storyboard where only the HOOK scene differs; the Problem, Demonstration, Trust, and CTA scenes are SHARED across variants (same visual/voiceover text) so the strategist can A/B test hooks in isolation.

Selected hooks (create one variant per hook, in order):
${data.selectedHooks.map((h, i) => `${i + 1}. ${h}`).join("\n")}

Rules:
- Every scene has: type (Hook | Problem | Demonstration | Trust | CTA), duration (integer seconds, 3-12), visual (English direction), camera (English direction e.g. "close-up handheld"), voiceover (Tunisian Darija in Arabic script).
- Keep voiceover pacing under 3 words/second (words / duration).
- Total storyboard should feel ~25-40s.
- Voiceover in colloquial Darija, not MSA. Use words like "توا", "برشة", "برك", "خاطر", "أما".

Return ONLY valid JSON: { "variants": [{ "name": string, "scenes": [...] }] }`;

    try {
      const { text } = await generateText({
        model,
        prompt,
      });
      return normalizeMatrix(extractJson(text));
    } catch (e) {
      console.error("Matrix generation failed", e);
      throw new Error("AI failed to produce a valid matrix. Try again.");
    }
  });
