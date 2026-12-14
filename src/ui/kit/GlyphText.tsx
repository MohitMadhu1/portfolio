'use client';

import { Fragment } from 'react';

export const GLYPHS_PER_SECOND = 35;

/**
 * Text that appears glyph by glyph (each one pops in over 3 stepped frames) at 35 chars/s,
 * then keeps a slight stepped "boil". `instant` shows it all at once.
 */
export function GlyphText({
  text,
  delay = 0,
  instant = false,
  className = '',
}: {
  text: string;
  delay?: number;
  instant?: boolean;
  className?: string;
}) {
  let i = 0;
  const words = text.split(' ');
  return (
    <span className={`gt${instant ? ' gt--instant' : ''} ${className}`} aria-label={text}>
      {words.map((w, wi) => (
        <Fragment key={wi}>
          <span className="gt__word" aria-hidden>
            {[...w].map((ch, ci) => {
              const d = delay + i++ / GLYPHS_PER_SECOND;
              return (
                <span key={ci} className="gt__g" style={{ animationDelay: `${d.toFixed(3)}s` }}>
                  {ch}
                </span>
              );
            })}
          </span>
          {wi < words.length - 1 ? (i++, ' ') : null}
        </Fragment>
      ))}
    </span>
  );
}

/** Seconds until `text` is fully shown by GlyphText. */
export const revealSeconds = (text: string, delay = 0) => delay + text.length / GLYPHS_PER_SECOND;
