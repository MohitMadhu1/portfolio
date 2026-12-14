'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chapterForZone } from '@/content/story';
import { ZONES } from '@/content/zones';
import type { Card } from '@/content/cards';
import { toolMark } from '@/content/toolLogo';
import { LETTER_NUDGE, letterWheel, lockLetterPage, pageSeconds, readSeconds, turnLetterPage } from '@/experience/info/letter';
import { LANDMARKS_BY_ZONE, type LandmarkItem } from '@/experience/info/reveal';
import { sectionForZone } from '@/content/sections';
import { usePortfolioStore } from '@/experience/state/store';
import { ToolLogo } from './kit/ToolLogo';

/** Seconds between one element of a page arriving and the next. */
const STEP = 0.22;

/** The headline, word by word, each word flying in from alternate sides. */
function FlyWords({ text, delay }: { text: string; delay: number }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <span
          key={`${w}-${i}`}
          className={`fly-word fly-word--${i % 2 ? 'r' : 'l'}`}
          style={{ animationDelay: `${delay + i * 0.06}s` }}
        >
          {w}{' '}
        </span>
      ))}
    </>
  );
}

/** A number that counts up to its value ("9.59", "1,800+", "40%"), keeping its decimals and signs. */
function CountUp({ value, delay }: { value: string; delay: number }) {
  const m = value.match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
  const [shown, setShown] = useState(m ? `${m[1]}0${m[3]}` : value);
  useEffect(() => {
    if (!m) return;
    const target = parseFloat(m[2].replace(/,/g, ''));
    const decimals = m[2].includes('.') ? m[2].split('.')[1].length : 0;
    const comma = m[2].includes(',');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const t0 = performance.now() + delay * 1000;
    const tick = (now: number) => {
      const k = reduce ? 1 : Math.max(0, Math.min(1, (now - t0) / 900));
      const eased = 1 - Math.pow(1 - k, 3);
      let n = (target * eased).toFixed(decimals);
      if (comma) n = Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals });
      setShown(`${m[1]}${n}${m[3]}`);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delay]);
  return <>{shown}</>;
}

/** One page: headline flies in, then each part arrives in turn, points from alternate sides. */
function Page({ card, dir, lead }: { card: Card; dir: 1 | -1; lead: number }) {
  // never a scrollbar: a long page is zoomed down until it fits
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      // measured from layout (offsets), not scroll size, so entrance animations don't count
      el.style.setProperty('zoom', '1');
      const paper = el.parentElement;
      if (!paper) return;
      const kids = [...el.children] as HTMLElement[];
      const needed = Math.max(0, ...kids.map((c) => c.offsetTop + c.offsetHeight)) + 8;
      const others = paper.offsetHeight - el.offsetHeight;
      const max = parseFloat(getComputedStyle(paper).maxHeight) || window.innerHeight * 0.74;
      const z = Math.max(0.62, Math.min(1, (max - others) / needed));
      el.style.setProperty('zoom', z < 0.99 ? z.toFixed(3) : '1');
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [card]);
  // each part arrives after the one before it
  const tText = lead + 0.25 + Math.min(0.7, card.title.split(' ').length * 0.06);
  const tStat = tText + (card.text ? STEP : 0);
  const tPoints = tStat + (card.stat ? STEP : 0);
  const tChips = tPoints + (card.points?.length ?? 0) * STEP;
  const delay = (t: number) => ({ animationDelay: `${t}s` });
  const allTools = card.chips?.length && card.chips.every((t) => toolMark(t));
  return (
    <article
      ref={ref}
      className={`letter__page letter__page--${dir > 0 ? 'fwd' : 'back'}`}
      style={{ animationDelay: `${lead}s` }}
    >
      <span className="letter__kicker" style={{ animationDelay: `${lead}s` }}>
        {card.label}
      </span>
      <h3
        className={`letter__title${card.hero ? ' letter__title--hero' : card.title.length > 56 ? ' letter__title--long' : ''}`}
      >
        <FlyWords text={card.title} delay={lead + 0.12} />
      </h3>
      {card.badge ? (
        <span className="letter__badge fly fly--pop" style={delay(tText - 0.1)}>
          <i aria-hidden />
          {card.badge}
        </span>
      ) : null}
      {card.text ? (
        <p className="letter__text fly fly--up" style={delay(tText)}>
          {card.text}
        </p>
      ) : null}
      {card.stat ? (
        <p className="letter__stat fly fly--pop" style={delay(tStat)}>
          <span className="letter__num">
            <CountUp value={card.stat.value} delay={tStat} />
          </span>
          <span className="letter__cap">{card.stat.caption}</span>
        </p>
      ) : null}
      {card.points?.length ? (
        <ul className="letter__points">
          {card.points.map((p, i) => (
            <li key={p} className={`fly fly--${i % 2 ? 'r' : 'l'}`} style={delay(tPoints + i * STEP)}>
              {p}
            </li>
          ))}
        </ul>
      ) : null}
      {card.groups?.length ? (
        <div className="letter__groups">
          {card.groups.map((g, gi) => (
            <div key={g.label} className="letter__group">
              <span className="letter__group-label fly fly--l" style={delay(tChips + gi * 0.18)}>
                {g.label}
              </span>
              <span className="letter__chips">
                {g.items.map((t, i) => (
                  <span key={t} className="letter__chip fly fly--pop" style={delay(tChips + gi * 0.18 + 0.1 + i * 0.03)}>
                    <ToolLogo name={t} size={14} />
                    <span>{t}</span>
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {card.chips?.length ? (
        <div className={allTools && card.shape === 'garden' ? 'letter__tools' : 'letter__chips'}>
          {card.chips.map((t, i) => (
            <span
              key={t}
              className={`${allTools && card.shape === 'garden' ? 'letter__tool' : 'letter__chip'} fly fly--pop`}
              style={delay(tChips + i * 0.06)}
            >
              <ToolLogo name={t} size={allTools && card.shape === 'garden' ? 28 : 16} />
              <span>{t}</span>
            </span>
          ))}
        </div>
      ) : null}
    </article>
  );
}

/**
 * A stop's letter: opens on its own when you arrive, one card per page.
 * Scroll / ↓ / swipe up turns the page; past the last page you walk on.
 */

/** The colour, deepened toward ink until text in it reads on `bg` (WCAG 4.5:1). */
function readableOn(hex: string, bg: string): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const base = rgb(hex);
  const ink = [23, 22, 28];
  const lb = lum(rgb(bg));
  for (let k = 0; k <= 1.0001; k += 0.05) {
    const c = base.map((v, i) => Math.round(v + (ink[i] - v) * k));
    if ((lb + 0.05) / (lum(c) + 0.05) >= 4.5) return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  return '#17161c';
}

export function Letter({ stop }: { stop: LandmarkItem }) {
  const page = usePortfolioStore((st) => Math.min(st.letterPage, stop.cards.length - 1));
  const dir = usePortfolioStore((st) => st.letterDir);

  const zone = ZONES[stop.zoneIndex];
  const chapter = chapterForZone(zone.id);
  const card = stop.cards[page];
  const accent = card.accent ?? zone.palette.accent;
  const accentInk = readableOn(accent, '#fffdf6');
  const last = page === stop.cards.length - 1;
  // the CV section on the stamp, e.g. "Experience · 2/4" or "Projects · 1/2"
  const sec = sectionForZone(stop.zoneIndex);
  const siblings = LANDMARKS_BY_ZONE[stop.zoneIndex];
  const stamp =
    sec.parts > 1
      ? `${sec.section.title} · ${sec.part}/${sec.parts}`
      : siblings.length > 1
        ? `${sec.section.title} · ${siblings.indexOf(stop) + 1}/${siblings.length}`
        : sec.section.title;
  const swipe = useRef<{ y: number; used: boolean } | null>(null);
  // the first page waits for the letter to arrive; later pages start at once
  const lead = page === 0 && dir > 0 ? 1.1 : 0;
  // the reading timer: forward scrolling waits for it. Pages met walking backwards were read already.
  const lock = dir > 0 ? lead + readSeconds(card) : 1;
  const [open, setOpen] = useState<string | null>(null);
  const unlocked = open === `${stop.id}:${page}`;
  const [nudged, setNudged] = useState(0);
  useEffect(() => {
    lockLetterPage(lock);
    const key = `${stop.id}:${page}`;
    const t = window.setTimeout(() => setOpen(key), lock * 1000);
    return () => window.clearTimeout(t);
  }, [lock, stop.id, page]);
  useEffect(() => {
    const onNudge = () => setNudged((n) => n + 1);
    window.addEventListener(LETTER_NUDGE, onNudge);
    return () => window.removeEventListener(LETTER_NUDGE, onNudge);
  }, []);

  return (
    <div
      className="letter"
      data-hud
      style={{ ['--accent' as string]: accent, ['--accent-ink' as string]: accentInk }}
      aria-live="polite"
      onWheel={(e) => letterWheel(e)}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') swipe.current = { y: e.clientY, used: false };
      }}
      onPointerMove={(e) => {
        const sw = swipe.current;
        if (!sw || sw.used || Math.abs(e.clientY - sw.y) < 36) return;
        sw.used = true;
        turnLetterPage(e.clientY < sw.y ? 1 : -1);
      }}
      onPointerUp={() => {
        swipe.current = null;
      }}
    >
      {/* a wax seal stamped with the chapter number */}
      <span className="letter__seal" aria-hidden>
        {sec.number}
      </span>
      <div className="letter__paper">
        <header className="letter__head">
          <span className="letter__stamp">{stamp}</span>
          <span className="letter__from">
            <strong>{card.speaker ?? chapter?.place ?? zone.title}</strong>
            {/* the subtitle, unless it only repeats the stamp ("Skills" / "Skills") */}
            {!card.speaker && chapter?.sub && !stamp.toLowerCase().startsWith(chapter.sub.toLowerCase()) ? (
              <span>{chapter.sub}</span>
            ) : null}
          </span>
          {stop.cards.length > 1 ? (
            <span className="letter__count">
              {page + 1}/{stop.cards.length}
            </span>
          ) : null}
        </header>
        {/* story-style bars: the current one fills while the page plays, then the page turns */}
        <div className="letter__bars" aria-hidden>
          {stop.cards.map((c, i) => (
            <span key={c.id} className={`letter__bar${i < page ? ' is-done' : ''}`}>
              {i === page ? (
                <i
                  key={`${c.id}-${page}`}
                  className={last || dir < 0 ? 'is-full' : 'is-run'}
                  style={{
                    animationDuration: `${Math.max(pageSeconds(c), readSeconds(c) + 1.5)}s`,
                    animationDelay: `${lead + 0.5}s`,
                  }}
                  onAnimationEnd={() => turnLetterPage(1, { force: true })}
                />
              ) : null}
            </span>
          ))}
        </div>
        <Page key={card.id} card={card} dir={dir} lead={lead} />
        <footer className="letter__foot">
          {page > 0 ? (
            <button type="button" className="letter__nav" onClick={() => turnLetterPage(-1, { force: true })}>
              ‹ Back
            </button>
          ) : (
            <span />
          )}
          {card.links?.length ? (
            // links live in the footer, so they are always in sight
            <span className="letter__links" key={card.id}>
              {card.links.map((l, i) => (
                <a
                  key={l.href}
                  className="letter__btn fly fly--pop"
                  style={{ animationDelay: `${0.5 + i * 0.12}s` }}
                  href={l.href}
                  target={l.href.startsWith('mailto:') ? undefined : '_blank'}
                  rel="noreferrer"
                >
                  {l.label} ↗
                </a>
              ))}
            </span>
          ) : (
            <span className="letter__hint" aria-hidden>
              {unlocked ? (
                <>
                  <span className="letter__arrow">↓</span>
                  <span className="hint-desk">{last ? 'Scroll to walk on' : 'Scroll for the next page'}</span>
                  <span className="hint-touch">{last ? 'Swipe up to walk on' : 'Swipe up for the next page'}</span>
                </>
              ) : (
                <span key={nudged} className={`letter__reading${nudged ? ' is-nudged' : ''}`}>
                  Take a moment to read…
                </span>
              )}
            </span>
          )}
          <button
            type="button"
            key={`next-${stop.id}-${page}`}
            className={`letter__nav letter__nav--next${unlocked ? '' : ' is-locked'}`}
            style={{ ['--lock' as string]: `${lock}s` }}
            onClick={() => turnLetterPage(1)}
          >
            <span className="letter__nav-fill" aria-hidden />
            <span className="letter__nav-label">{last ? 'Walk on ›' : 'Next ›'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
