import type { CSSProperties } from 'react';
import type { Card } from '@/content/cards';
import { ToolLogo } from '../kit/ToolLogo';

/**
 * A job's or project's page, dressed in that company's or project's own look: BCC as its
 * Pitwall dashboard, BeHooked as its studio, AntiRAGing as its notebook, MockBack as its zine,
 * BillBhai as its landing page, the GNN as a paper, the HCI Lab in its logo's blue and gold.
 *
 * Every brand uses the same layout in the same order (label, title, line, number, points,
 * tools), so a visitor always knows where to look; only the stylesheet differs per brand
 * (`.bp--<brand>` in globals.css).
 */

type Delay = (t: number) => CSSProperties;
type Times = { t0: number; text: number; stat: number; points: number; chips: number };
type Props = { card: Card; d: Delay; t: Times };

const STEP = 0.2;

/** "Full Stack Developer Intern" -> ["Full Stack Developer", "Intern"]: the last word is set apart. */
function splitLast(s: string): [string, string] {
  const i = s.lastIndexOf(' ');
  return i < 0 ? ['', s] : [s.slice(0, i), s.slice(i + 1)];
}

export function BrandBody({ card, d, t }: Props) {
  if (!card.brand) return null;
  const [head, tail] = splitLast(card.title);
  return (
    <div className={`bp bp--${card.brand}`}>
      <span className="bp-kicker fly fly--up" style={d(t.t0)}>
        <i aria-hidden />
        {card.label}
      </span>
      <h3 className="bp-title fly fly--up" style={d(t.t0 + 0.08)}>
        <span className="bp-title__in">
          {head ? `${head} ` : null}
          <span className="bp-title__last">{tail}</span>
        </span>
      </h3>
      {card.text ? (
        <p className="bp-text fly fly--up" style={d(t.text)}>
          {card.text}
        </p>
      ) : null}
      {card.stat ? (
        <div className="bp-stat fly fly--pop" style={d(t.stat)}>
          <b>{card.stat.value}</b>
          <span>{card.stat.caption}</span>
        </div>
      ) : null}
      {card.points?.length ? (
        <ol className="bp-points">
          {card.points.map((p, i) => (
            <li key={p} className="fly fly--up" style={d(t.points + i * STEP)}>
              <i className="bp-mark" aria-hidden>
                {String(i + 1).padStart(2, '0')}
              </i>
              <span>{p}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {card.chips?.length ? (
        <div className="bp-chips fly fly--up" style={d(t.chips)}>
          {card.chips.map((c) => (
            <span key={c}>
              <ToolLogo name={c} size={14} />
              {c}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
