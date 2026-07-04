import { FUSHA_TO_DARIJA } from "./seed-data";

export function countWords(text: string): number {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function pacing(text: string, durationSec: number) {
  const words = countWords(text);
  const wps = durationSec > 0 ? words / durationSec : 0;
  return { words, wps, alert: wps > 3.0 };
}

export type FushaHit = { term: string; suggestions: string[]; index: number };

export function findFushaTerms(text: string): FushaHit[] {
  if (!text) return [];
  const hits: FushaHit[] = [];
  for (const [term, suggestions] of Object.entries(FUSHA_TO_DARIJA)) {
    let idx = 0;
    while ((idx = text.indexOf(term, idx)) !== -1) {
      hits.push({ term, suggestions, index: idx });
      idx += term.length;
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}
