import { TOOL_ICONS, type ToolIcon } from './toolIcons';

/** Tools with no logo in the set: concepts, or brands that asked to be removed. */
const BADGE_TOOLS: Record<string, string> = {
  SQL: 'SQL',
  'C#': 'C#',
  WebSockets: 'WS',
  OpenXR: 'XR',
  'REST APIs': 'REST',
  OAuth: 'OA',
  SSE: 'SSE',
  ChromaDB: 'Ch',
  RAG: 'RAG',
  AWS: 'AWS',
  'VS Code': 'VS',
};

export type ToolMark =
  | { kind: 'logo'; icon: ToolIcon; colour: string }
  | { kind: 'badge'; text: string; colour: string };

/** Logos that are near-white (Unity) or near-black read badly on a petal: soften them. */
function readable(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum > 0.82) return '#373f42';
  return hex;
}

/** How to draw a tool: its logo, or a lettered badge. null when it is not a tool. */
export function toolMark(name: string): ToolMark | null {
  const icon = TOOL_ICONS[name];
  if (icon) return { kind: 'logo', icon, colour: readable(icon.hex) };
  const text = BADGE_TOOLS[name];
  if (text) return { kind: 'badge', text, colour: '#373f42' };
  return null;
}
