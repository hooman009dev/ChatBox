export type RenderTier = "low" | "medium" | "high" | "ultra";
export type QualityPreference = "auto" | RenderTier;
export const QUALITY_KEY = "chatbox_render_quality";
export const TIERS: RenderTier[] = ["low", "medium", "high", "ultra"];
export function needsQualityWarning(choice: QualityPreference, recommended: RenderTier): boolean {
  return choice !== "auto" && TIERS.indexOf(choice) > TIERS.indexOf(recommended);
}
export function parseQuality(value: string | null): QualityPreference {
  return value === "low" || value === "medium" || value === "high" || value === "ultra" ? value : "auto";
}
export function deviceTier({ cores, memory, reducedMotion, saveData }: { cores?: number; memory?: number; reducedMotion?: boolean; saveData?: boolean }): RenderTier {
  if (reducedMotion || (cores !== undefined && cores <= 2) || (memory !== undefined && memory <= 2)) return "low";
  if (saveData || (cores !== undefined && cores <= 4) || (memory !== undefined && memory <= 4) || (cores === undefined && memory === undefined)) return "medium";
  if ((cores ?? 0) >= 8 && (memory === undefined || memory >= 8)) return "ultra";
  return "high";
}
/** Ignore background/resume gaps; compare sustained pacing, not a single hiccup. */
export function frameTier(samples: number[], ceiling: RenderTier): RenderTier {
  const valid = samples.filter(ms => ms >= 3 && ms < 5000).sort((a, b) => a - b);
  if (valid.length < 45) return ceiling;
  const base = Math.min(16.7, valid[Math.floor(valid.length * .1)]);
  const slow = valid.filter(ms => ms > Math.max(22, base * 1.8)).length / valid.length;
  const p90 = valid[Math.floor(valid.length * .9)];
  const measured: RenderTier = p90 > 38 || slow > .3 ? "low" : p90 > 24 || slow > .12 ? "medium" : p90 <= 18.5 && slow < .03 ? "ultra" : "high";
  return TIERS[Math.min(TIERS.indexOf(ceiling), TIERS.indexOf(measured))];
}

export type QualityRamp = { tier: RenderTier; goodWindows: number; cooldownUntil: number };
export const initialQualityRamp = (): QualityRamp => ({ tier: "low", goodWindows: 0, cooldownUntil: 0 });
/** Hardware hints never select the initial quality or skip a measured tier. */
export function advanceQualityRamp(state: QualityRamp, observed: RenderTier, now: number, pressure = false): QualityRamp {
  const current = TIERS.indexOf(state.tier), target = TIERS.indexOf(observed);
  if (pressure || target < current) return { tier: pressure ? "low" : observed, goodWindows: 0, cooldownUntil: now + 30000 };
  if (target <= current || now < state.cooldownUntil) return { ...state, goodWindows: 0 };
  const goodWindows = state.goodWindows + 1;
  return goodWindows >= 2 ? { tier: TIERS[current + 1], goodWindows: 0, cooldownUntil: state.cooldownUntil } : { ...state, goodWindows };
}
export function boundedQuality(preference: QualityPreference, safeTier: RenderTier): RenderTier {
  return preference === "auto" ? safeTier : preference;
}
