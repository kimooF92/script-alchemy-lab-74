import { createServerFn } from "@tanstack/react-start";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import { z } from "zod";

function extractJson(text: string): unknown {
  if (!text) throw new Error("empty");
  let t = text.trim();
  // strip ```json ... ``` or ``` ... ``` fences
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  try {
    return JSON.parse(t);
  } catch {
    const first = t.indexOf("{");
    const last = t.lastIndexOf("}");
    if (first !== -1 && last > first) {
      return JSON.parse(t.slice(first, last + 1));
    }
    throw new Error("no json");
  }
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
      const { output } = await generateText({
        model,
        output: Output.object({ schema: StrategySchema }),
        prompt,
      });
      return output;
    } catch (e) {
      if (NoObjectGeneratedError.isInstance(e)) {
        try {
          return StrategySchema.parse(extractJson(e.text ?? ""));
        } catch (parseErr) {
          console.error("Strategy parse fallback failed", parseErr, "raw:", e.text?.slice(0, 500));
          throw new Error("AI failed to produce a valid strategy. Try again with more input.");
        }
      }
      throw e;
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
      const { output } = await generateText({
        model,
        output: Output.object({ schema: MatrixSchema }),
        prompt,
      });
      return output;
    } catch (e) {
      if (NoObjectGeneratedError.isInstance(e)) {
        try {
          return MatrixSchema.parse(extractJson(e.text ?? ""));
        } catch (parseErr) {
          console.error("Matrix parse fallback failed", parseErr, "raw:", e.text?.slice(0, 500));
          throw new Error("AI failed to produce a valid matrix. Try again.");
        }
      }
      throw e;
    }
  });
