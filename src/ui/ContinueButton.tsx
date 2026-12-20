'use client';

import { continueOn } from '@/experience/input/autoWalk';
import { MAX_ROAD_S, usePortfolioStore } from '@/experience/state/store';
import { HandCard } from './kit/HandCard';

/**
 * Bottom-right while Mohit walks between stops: skips on to the next one.
 * Phones tap it; on a computer it also shows that Space does the same.
 * Letters and the narration box carry their own Next buttons, so it steps aside for them.
 */
export function ContinueButton() {
  const show = usePortfolioStore(
    (st) =>
      st.introState === 'walking' &&
      !st.openBeatId &&
      !(st.cutscene && st.cutscene.release === null) &&
      !st.fastTravel?.active &&
      st.s < MAX_ROAD_S - 2.5,
  );
  if (!show) return null;
  return (
    <button type="button" className="continue-btn" data-hud onClick={() => continueOn()}>
      {/* the same "Space next" tag as the opening narration and the letters */}
      <HandCard className="space-tag" jitter={4}>
        <kbd className="continue-btn__key">Space</kbd>
        <span className="continue-btn__label">skip ahead ›</span>
      </HandCard>
    </button>
  );
}
