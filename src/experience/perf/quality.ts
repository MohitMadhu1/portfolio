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

export function dprForTier(tier: QualityTier): [number, number] {
  if (tier === 'high') return [1, 2];
  if (tier === 'medium') return [1, 1.25];
  return [1, 1];
}
