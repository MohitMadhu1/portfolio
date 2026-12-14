'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { CV } from '@/content/cv';
import { HandCard } from '@/ui/kit/HandCard';
import css from './socials.module.css';

const ID = CV.identity;

type Row = { label: string; handle: string; href: string; tile: string; icon: ReactNode; external?: boolean };

const ROWS: Row[] = [
  {
    label: 'Résumé',
    handle: 'PDF, one page',
    href: ID.resumePdfPath,
    tile: '#ff5a1f',
    external: true,
    icon: (
      <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
        <path d="M6 2.5h8l4.5 4.5V21.5H6z" fill="#fffdf8" stroke="#17161c" strokeWidth={1.8} strokeLinejoin="round" />
        <path d="M14 2.5V7h4.5" fill="none" stroke="#17161c" strokeWidth={1.8} strokeLinejoin="round" />
        <path d="M9 12h6M9 15h6M9 18h4" stroke="#17161c" strokeWidth={1.8} strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: 'Email',
    handle: ID.email,
    href: `mailto:${ID.email}`,
    tile: '#f6a21a',
    icon: (
      <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
        <rect x={3} y={5.5} width={18} height={13} rx={2} fill="#fffdf8" stroke="#17161c" strokeWidth={1.8} />
        <path d="M3.8 6.5 12 13l8.2-6.5" fill="none" stroke="#17161c" strokeWidth={1.8} strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'LinkedIn',
    handle: 'Mohit Madhu',
    href: ID.linkedin,
    tile: '#0a66c2',
    external: true,
    icon: <span className={css.glyph}>in</span>,
  },
  {
    label: 'GitHub',
    handle: `@${ID.githubUser}`,
    href: ID.github,
    tile: '#24292f',
    external: true,
    icon: (
      <svg viewBox="0 0 16 16" width={19} height={19} aria-hidden>
        <path
          fill="#fffdf8"
          d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
        />
      </svg>
    ),
  },
  {
    label: 'LeetCode',
    handle: 'Mohit_Madhu',
    href: ID.leetcode,
    tile: '#ffa116',
    external: true,
    icon: <span className={css.glyph} style={{ color: '#17161c' }}>LC</span>,
  },
];

/** The top-right "Socials" button and its card of links. */
export function Socials() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  return (
    <>
      <button type="button" className="hud-pill" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
        Socials
      </button>
      {open ? (
        <>
          <div className={css.scrim} onClick={() => setOpen(false)} aria-hidden />
          <div className={css.pop} role="dialog" aria-label="Links and contact" data-hud>
            <HandCard jitter={1.8}>
              <div className={css.body}>
                <div className={css.head}>
                  <p className={css.title}>Say hi</p>
                  <button type="button" className={css.close} aria-label="Close" onClick={() => setOpen(false)}>
                    ×
                  </button>
                </div>
                <ul className={css.list}>
                  {ROWS.map((r) => (
                    <li key={r.label} className={css.item}>
                      <a
                        className={css.row}
                        href={r.href}
                        target={r.external ? '_blank' : undefined}
                        rel={r.external ? 'noreferrer' : undefined}
                      >
                        <span className={css.tile} style={{ background: r.tile }}>
                          {r.icon}
                        </span>
                        <span className={css.text}>
                          <strong>{r.label}</strong>
                          <small>{r.handle}</small>
                        </span>
                        <span className={css.go} aria-hidden>
                          ↗
                        </span>
                      </a>
                      {r.label === 'Email' ? (
                        <button
                          type="button"
                          className={css.copy}
                          onClick={() => {
                            navigator.clipboard?.writeText(ID.email).then(() => setCopied(true), () => {});
                          }}
                        >
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </HandCard>
          </div>
        </>
      ) : null}
    </>
  );
}
