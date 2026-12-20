import { getGPUTier } from 'detect-gpu';
import type { QualityTier } from '@/experience/state/store';

export async function detectInitialQualityTier(): Promise<QualityTier> {
  try {
    const result = await getGPUTier();
    if (result.tier <= 1) return 'low';
    if (result.tier === 2 || result.isMobile) return 'medium';
    return 'high';
  } catch {
    return 'medium';
  }
}

/**
 * Output pixels each tier can afford. The ink pass renders ~1.3× this (see LENS_SUPERSAMPLE
 * in InkRenderer), so the fisheye never has to stretch a smaller picture up.
 */
const PIXEL_BUDGET = { high: 2.6e6, medium: 1.7e6, low: 1.1e6 } as const;

/**
 * Canvas pixel ratio: as sharp as the screen allows (up to its own devicePixelRatio), but
 * never more pixels than the tier's budget, so a big retina screen doesn't melt a laptop GPU.
 */
export function dprForTier(tier: QualityTier): number {
  if (typeof window === 'undefined') return 1;
  const css = Math.max(1, window.innerWidth * window.innerHeight);
  const fit = Math.sqrt(PIXEL_BUDGET[tier] / css);
  return Math.max(0.75, Math.min(window.devicePixelRatio || 1, fit));
}
