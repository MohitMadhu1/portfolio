import { toolMark } from '@/content/toolLogo';

/** A tool's logo (or lettered badge) at text size, for chips. Renders nothing for non-tools. */
export function ToolLogo({ name, size = 16 }: { name: string; size?: number }) {
  const mark = toolMark(name);
  if (!mark) return null;
  if (mark.kind === 'badge') {
    return (
      <span className="tool-badge" style={{ fontSize: size * 0.5, width: size, height: size }} aria-hidden>
        {mark.text}
      </span>
    );
  }
  return (
    <svg className="tool-logo" viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d={mark.icon.path} fill={mark.colour} />
    </svg>
  );
}
