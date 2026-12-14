'use client';

import { useEffect, useState } from 'react';
import { CV } from '@/content/cv';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';

export function A11yMirror() {
  const zoneIndex = usePortfolioStore((state) => state.zoneIndex);
  const activeReadStop = usePortfolioStore((state) => state.activeReadStop);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const zone = ZONES[zoneIndex];
      if (!zone) return;
      const beatText = activeReadStop ? `: ${activeReadStop}` : '';
      setAnnouncement(`${zone.title}: ${zone.cvSection}${beatText}`);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [zoneIndex, activeReadStop]);

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      <main className="sr-only">
        <h1>{CV.identity.name}</h1>
        <p>{CV.identity.tagline}</p>
        <p>Now: {CV.identity.now}</p>
        <p>Location: {CV.identity.location}</p>
        <p>{CV.careerObjective}</p>

        <section aria-labelledby="a11y-edu">
          <h2 id="a11y-edu">Education</h2>
          <p>
            {CV.education.institution}, {CV.education.location}, {CV.education.degree}, CGPA{' '}
            {CV.education.cgpa} ({CV.education.period})
          </p>
          <p>Coursework: {CV.education.coursework.join(', ')}</p>
        </section>

        <section aria-labelledby="a11y-exp">
          <h2 id="a11y-exp">Experience</h2>
          {CV.experience.map((item) => (
            <article key={item.id}>
              <h3>
                {item.role}, {item.organization} ({item.period}, {item.location})
              </h3>
              <ul>
                {item.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
                {item.bonusBullet ? <li>{item.bonusBullet}</li> : null}
              </ul>
            </article>
          ))}
        </section>

        <section aria-labelledby="a11y-proj">
          <h2 id="a11y-proj">Projects</h2>
          {CV.projects.map((project) => (
            <article key={project.id}>
              <h3>
                {project.name}: {project.subtitle} ({project.year})
              </h3>
              <p>Stack: {project.stack.join(', ')}</p>
              <ul>
                {project.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section aria-labelledby="a11y-pub">
          <h2 id="a11y-pub">Publications</h2>
          {CV.publications.map((pub) => (
            <article key={pub.id}>
              <h3>
                {pub.title}, {pub.venue} ({pub.role})
              </h3>
              <ul>
                {pub.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section aria-labelledby="a11y-ach">
          <h2 id="a11y-ach">Achievements and Certifications</h2>
          <ul>
            {CV.achievements.map((ach) => (
              <li key={ach.id}>
                {ach.title}: {ach.description}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="a11y-por">
          <h2 id="a11y-por">Positions of Responsibility</h2>
          {CV.positions.map((pos) => (
            <article key={pos.id}>
              <h3>
                {pos.role}, {pos.organization} ({pos.period})
              </h3>
              <ul>
                {pos.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section aria-labelledby="a11y-skills">
          <h2 id="a11y-skills">Technical Skills</h2>
          <ul>
            {CV.skills.map((cat) => (
              <li key={cat.id}>
                {cat.label}: {cat.items.join(', ')}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="a11y-contact">
          <h2 id="a11y-contact">Contact</h2>
          <ul>
            <li>Phone: {CV.identity.phone}</li>
            <li>Email: {CV.identity.email}</li>
            <li>LinkedIn: {CV.identity.linkedin}</li>
            <li>GitHub: {CV.identity.github}</li>
            <li>LeetCode: {CV.identity.leetcode}</li>
          </ul>
        </section>
      </main>
    </>
  );
}
