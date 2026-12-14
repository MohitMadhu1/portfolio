import type { Metadata } from 'next';
import Link from 'next/link';
import { CV } from '@/content/cv';
import { YEAR_WEEKS, getGitHubHeatmap } from '@/content/githubHeatmap';
import { GhActivity } from './GhActivity';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: `Résumé · ${CV.identity.name}`,
  description: CV.careerObjective,
};

function CharacterPortraitSvg() {
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      role="img"
      aria-label="Stylised character portrait of Mohit Madhu"
    >
      <rect width="64" height="64" rx="10" fill="#FFE3B8" />
      <path
        d="M14 58c2-11 10-16 18-16s16 5 18 16"
        fill="#FF5A1F"
        stroke="#17161C"
        strokeWidth="2.5"
      />
      <circle cx="32" cy="29" r="13" fill="#F2C29B" stroke="#17161C" strokeWidth="2.5" />
      <path d="M19 26c1-9 7-13 13-13 8 0 13 5 13 13-3-3-7-4-13-4s-9 1-13 4Z" fill="#17161C" />
      <circle cx="27" cy="30" r="1.8" fill="#17161C" />
      <circle cx="37" cy="30" r="1.8" fill="#17161C" />
      <path
        d="M28 35c2.5 2 5.5 2 8 0"
        fill="none"
        stroke="#17161C"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M16 29a16 16 0 0 1 32 0" fill="none" stroke="#2B2B33" strokeWidth="3" />
      <rect
        x="13"
        y="25"
        width="5"
        height="9"
        rx="2"
        fill="#2B2B33"
        stroke="#17161C"
        strokeWidth="1.5"
      />
      <rect
        x="46"
        y="25"
        width="5"
        height="9"
        rx="2"
        fill="#2B2B33"
        stroke="#17161C"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export default async function ResumePage() {
  const heatmap = await getGitHubHeatmap(YEAR_WEEKS);
  return (
    <main className="resume-page">
      <div className="resume-topbar no-print">
        <Link className="hud-pill" href="/">
          ← Walk the 3D planet
        </Link>
        <a
          className="hud-pill"
          href={CV.identity.resumePdfPath}
          target="_blank"
          rel="noopener noreferrer"
        >
          Download Résumé (PDF)
        </a>
      </div>

      <article className="resume-card">
        <header className="resume-header">
          <div>
            <h1>{CV.identity.name}</h1>
            <p className="resume-now">Now: {CV.identity.now}</p>
            <div className="resume-contacts">
              <span>{CV.identity.location}</span>
              <a href={`tel:${CV.identity.phone.replace(/\s+/g, '')}`}>{CV.identity.phone}</a>
              <a href={`mailto:${CV.identity.email}`}>{CV.identity.email}</a>
              <a href={CV.identity.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn
              </a>
              <a href={CV.identity.github} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              <a href={CV.identity.leetcode} target="_blank" rel="noopener noreferrer">
                LeetCode
              </a>
            </div>
          </div>
          <div className="resume-avatar">
            <CharacterPortraitSvg />
          </div>
        </header>

        <section className="resume-section">
          <h2>Career Objective</h2>
          <p>{CV.careerObjective}</p>
        </section>

        <section className="resume-section">
          <h2>Education</h2>
          <div className="resume-item">
            <div className="resume-item-head">
              <span>{CV.education.institution}</span>
              <span>{CV.education.location}</span>
            </div>
            <div className="resume-item-sub">
              <span>
                {CV.education.degree}, CGPA {CV.education.cgpa}
              </span>
              <span>{CV.education.period}</span>
            </div>
            <p>
              <strong>Coursework:</strong> {CV.education.coursework.join(', ')}
            </p>
          </div>
        </section>

        <section className="resume-section">
          <h2>Experience</h2>
          {CV.experience.map((exp) => (
            <div className="resume-item" key={exp.id}>
              <div className="resume-item-head">
                <span>
                  {exp.role},{' '}
                  {exp.organizationUrl ? (
                    <a href={exp.organizationUrl} target="_blank" rel="noopener noreferrer">
                      {exp.organization}
                    </a>
                  ) : (
                    exp.organization
                  )}
                </span>
                <span>{exp.period}</span>
              </div>
              <div className="resume-item-sub">
                <span>{exp.location}</span>
              </div>
              <ul className="resume-list">
                {exp.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
                {exp.bonusBullet ? <li>{exp.bonusBullet}</li> : null}
              </ul>
              <div className="tag-row">
                {exp.techTags.map((tag) => (
                  <span className="tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="resume-section">
          <h2>Projects</h2>
          {CV.projects.map((project) => (
            <div className="resume-item" key={project.id}>
              <div className="resume-item-head">
                <span>
                  {project.name}: {project.subtitle} ({project.year})
                </span>
                <span>
                  {project.repo ? (
                    <a href={project.repo} target="_blank" rel="noopener noreferrer">
                      GitHub
                    </a>
                  ) : null}
                  {project.repo && project.demo ? ' · ' : null}
                  {project.demo ? (
                    <a href={project.demo} target="_blank" rel="noopener noreferrer">
                      Live Demo
                    </a>
                  ) : null}
                </span>
              </div>
              <ul className="resume-list">
                {project.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
              <div className="tag-row">
                {project.stack.map((tech) => (
                  <span className="tag" key={tech}>
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="resume-section">
          <h2>Publications</h2>
          {CV.publications.map((pub) => (
            <div className="resume-item" key={pub.id}>
              <div className="resume-item-head">
                <span>{pub.title}</span>
                <span>{pub.venue}</span>
              </div>
              <div className="resume-item-sub">
                <span>{pub.role}</span>
              </div>
              <ul className="resume-list">
                {pub.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="resume-section">
          <h2>Achievements &amp; Certifications</h2>
          <ul className="resume-list">
            {CV.achievements.map((ach) => (
              <li key={ach.id}>
                <strong>{ach.title}:</strong> {ach.description}{' '}
                {ach.link ? (
                  <a href={ach.link} target="_blank" rel="noopener noreferrer">
                    Profile →
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section className="resume-section">
          <h2>Positions of Responsibility</h2>
          {CV.positions.map((pos) => (
            <div className="resume-item" key={pos.id}>
              <div className="resume-item-head">
                <span>
                  {pos.role}, {pos.organization}
                </span>
                <span>{pos.period}</span>
              </div>
              <ul className="resume-list">
                {pos.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="resume-section">
          <h2>Technical Skills</h2>
          <ul className="resume-list">
            {CV.skills.map((cat) => (
              <li key={cat.id}>
                <strong>{cat.label}:</strong> {cat.items.join(', ')}
              </li>
            ))}
          </ul>
        </section>

        {heatmap.source === 'unavailable' ? null : <GhActivity heatmap={heatmap} />}

        <footer className="resume-footer">{CV.credits}</footer>
      </article>
    </main>
  );
}
