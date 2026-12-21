import { BRANDS, type BrandId } from '@/content/brands';

/** Three linked nodes, for the graph-network project, which has no logo of its own. */
function GraphGlyph() {
  return (
    <svg viewBox="0 0 40 28" width="30" height="21" aria-hidden>
      <path d="M6 20 L18 6 L33 12 L24 23 Z M18 6 L24 23" fill="none" stroke="currentColor" strokeWidth="1.6" />
      {[
        [6, 20],
        [18, 6],
        [33, 12],
        [24, 23],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" fill="currentColor" />
      ))}
    </svg>
  );
}

/**
 * A company's or project's logo, as on its own site: the file where there is one, or its
 * wordmark set in its own type (BCC's is built in HTML on its site, the projects' are text).
 */
export function BrandMark({ id }: { id: BrandId }) {
  const b = BRANDS[id];
  if (b.logo) {
    return (
      <span className={`brand-mark brand-mark--${id}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small static logo, no resizing wanted */}
        <img src={b.logo.src} alt={b.name} width={b.logo.w} height={b.logo.h} />
      </span>
    );
  }
  if (id === 'bcc') {
    return (
      <span className="brand-mark brand-mark--bcc" aria-label={b.name}>
        <b>BCC</b>
        <i aria-hidden />
        <span aria-hidden>
          Media
          <br />
          <em>Network</em>
        </span>
      </span>
    );
  }
  if (id === 'antiraging') {
    return (
      <span className="brand-mark brand-mark--antiraging" aria-label={b.name}>
        <i aria-hidden>[</i> AntiRAGing <i aria-hidden>]</i>
      </span>
    );
  }
  if (id === 'gnn') {
    return (
      <span className="brand-mark brand-mark--gnn" aria-label={b.name}>
        <GraphGlyph />
        Glitch<em>GNN</em>
      </span>
    );
  }
  return <span className={`brand-mark brand-mark--${id}`}>{b.name}</span>;
}
