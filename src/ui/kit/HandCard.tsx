'use client';

import { type CSSProperties, type ReactNode, useState } from 'react';

/** Four corners nudged by up to `amt` % so the card reads as hand-cut, not as a CSS rectangle. */
export function jitterPolygon(amt = 1.6): string {
  const j = () => (Math.random() * amt).toFixed(2);
  return `polygon(${j()}% ${j()}%, ${(100 - +j()).toFixed(2)}% ${j()}%, ${(100 - +j()).toFixed(2)}% ${(100 - +j()).toFixed(2)}%, ${j()}% ${(100 - +j()).toFixed(2)}%)`;
}

/**
 * Crooked paper card: slate outline + hard offset shadow (no blur) drawn on a separate
 * background layer, so the text on top stays crisp. Re-rolls its shape each time it mounts.
 */
export function HandCard({
  children,
  fill = 'var(--card)',
  className = '',
  style,
  jitter = 1.6,
}: {
  children: ReactNode;
  fill?: string;
  className?: string;
  style?: CSSProperties;
  jitter?: number;
}) {
  const [poly] = useState(() => jitterPolygon(jitter));
  return (
    <div className={`hc ${className}`} style={style}>
      <div className="hc__bg" aria-hidden>
        <div className="hc__fill" style={{ clipPath: poly, background: fill }} />
      </div>
      <div className="hc__content">{children}</div>
    </div>
  );
}
