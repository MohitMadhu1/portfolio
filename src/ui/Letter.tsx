'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chapterForZone } from '@/content/story';
import { ZONES } from '@/content/zones';
import type { Card } from '@/content/cards';
import { toolMark } from '@/content/toolLogo';
import { pageSeconds, readSeconds, turnLetterPage } from '@/experience/info/letter';
import { continueOn } from '@/experience/input/autoWalk';
import { LANDMARKS_BY_ZONE, type LandmarkItem } from '@/experience/info/reveal';
import { sectionForZone } from '@/content/sections';
import { usePortfolioStore } from '@/experience/state/store';
import { ToolLogo } from './kit/ToolLogo';
import { BrandMark } from './BrandMark';
import { BrandBody } from './brand/BrandBody';
import { BRANDS } from '@/content/brands';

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
  if (card.brand) {
    // a job or project: laid out like a piece of its own website
    return (
      <article
        ref={ref}
        className={`letter__page letter__page--${dir > 0 ? 'fwd' : 'back'}`}
        style={{ animationDelay: `${lead}s` }}
      >
        <BrandBody
          card={card}
          d={delay}
          t={{ t0: lead, text: tText, stat: tStat, points: tPoints, chips: tChips }}
        />
      </article>
    );
  }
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
            <li
              key={p}
              className={`fly fly--${i % 2 ? 'r' : 'l'}`}
              style={delay(tPoints + i * STEP)}
            >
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
                  <span
                    key={t}
                    className="letter__chip fly fly--pop"
                    style={delay(tChips + gi * 0.18 + 0.1 + i * 0.03)}
                  >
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
 * Each page plays and turns by itself; Space or Next turns it now. Past the last page you walk on.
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
    if ((lb + 0.05) / (lum(c) + 0.05) >= 4.5)
      return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  return '#17161c';
}

/** How long a letter stays held after the mouse stops moving on it (ms). */
const PAUSE_AFTER_MOVE = 700;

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
  // the first page waits for the letter to arrive; later pages start at once
  const lead = page === 0 && dir > 0 ? 1.1 : 0;
  const brand = card.brand ? BRANDS[card.brand] : undefined;
  // moving the mouse on the letter holds its page; it plays on PAUSE_AFTER_MOVE after the mouse
  // stops (a cursor merely resting there, often still from the Start button, never holds it)
  const pageKey = `${stop.id}:${page}`;
  const [pausedOn, setPausedOn] = useState<string | null>(null);
  const moved = useRef(0);
  const resume = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(resume.current), []);
  const paused = pausedOn === pageKey;
  return (
    <>
      {brand ? (
        // the logo rises over the street as a big sticker, swaying a little, a new one per page
        <div className="brand-sky" key={brand.id} data-brand={brand.id} aria-hidden>
          <div className="brand-sky__plate">
            <BrandMark id={brand.id} />
          </div>
        </div>
      ) : null}
      <div
        className={paused ? 'letter is-paused' : 'letter'}
        data-hud
        onPointerMove={(e) => {
          // real movement only: a letter sliding in under a still cursor moves nothing
          if (e.pointerType !== 'mouse' || (!e.movementX && !e.movementY)) return;
          moved.current += Math.abs(e.movementX) + Math.abs(e.movementY);
          if (moved.current <= 6) return;
          if (!paused) setPausedOn(pageKey);
          clearTimeout(resume.current);
          resume.current = setTimeout(() => {
            moved.current = 0;
            setPausedOn(null);
          }, PAUSE_AFTER_MOVE);
        }}
        onPointerLeave={() => {
          clearTimeout(resume.current);
          moved.current = 0;
          setPausedOn(null);
        }}
        // a themed page takes its colours from its brand's stylesheet rules instead
        data-brand={card.brand}
        style={
          card.brand
            ? undefined
            : { ['--accent' as string]: accent, ['--accent-ink' as string]: accentInk }
        }
        aria-live="polite"
      >
        {/* a wax seal stamped with the chapter number */}
        <span className="letter__seal" aria-hidden>
          {sec.number}
        </span>
        <div className="letter__paper">
          <header className="letter__head">
            <span className="letter__stamp">{stamp}</span>
            <span className="letter__from">
              {card.brand ? (
                <BrandMark key={card.brand} id={card.brand} />
              ) : (
                <strong>{card.speaker ?? chapter?.place ?? zone.title}</strong>
              )}
              {/* the subtitle, unless it only repeats the stamp ("Skills" / "Skills") */}
              {!card.speaker &&
              chapter?.sub &&
              !stamp.toLowerCase().startsWith(chapter.sub.toLowerCase()) ? (
                <span>{chapter.sub}</span>
              ) : null}
            </span>
            {paused ? <span className="letter__paused">Paused</span> : null}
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
                    // every page plays and turns by itself, the last one too (then you walk on);
                    // pages met walking back were read already and wait
                    className={dir < 0 ? 'is-full' : 'is-run'}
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
              <button
                type="button"
                className="letter__nav"
                onClick={() => turnLetterPage(-1, { force: true })}
              >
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
            ) : null}
            <button
              type="button"
              key={`next-${stop.id}-${page}`}
              className="letter__nav letter__nav--next"
              // the same press as Space, with its pause between pages
              onClick={() => continueOn()}
            >
              <span className="letter__nav-fill" aria-hidden />
              <span className="letter__nav-label">
                {/* Space presses this button, so it is said on it: one control, not two */}
                <kbd className="letter__key letter__key--in hint-desk">Space</kbd>
                {last ? 'Walk on ›' : 'Next ›'}
              </span>
            </button>
          </footer>
        </div>
      </div>
    </>
  );
}
