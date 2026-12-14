import { Color, DataTexture, MeshToonMaterial, NearestFilter, RedFormat } from 'three';

let gradient: DataTexture | null = null;

/** Two hard steps plus a narrow mid band, like a cel-shaded illustration. */
export function toonGradient(): DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([120, 120, 190, 255, 255, 255]);
  gradient = new DataTexture(data, data.length, 1, RedFormat);
  gradient.minFilter = NearestFilter;
  gradient.magFilter = NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

const cache = new Map<string, MeshToonMaterial>();

/** Shared toon material per colour (and per "tinted" flag, which uses instance colours). */
export function toon(hex: string, key = hex): MeshToonMaterial {
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new MeshToonMaterial({ color: new Color(hex), gradientMap: toonGradient() });
  m.name = key;
  cache.set(key, m);
  return m;
}

/** Kit / boy material names exported from Blender → display colour. */
export const KIT_COLORS: Record<string, string> = {
  trim: '#ECE7DA',
  concrete: '#B8B3A6',
  dark: '#34353F',
  glass: '#40546A',
  roof: '#9A5E4E',
  metal: '#9AA1AA',
  green: '#7CC25E',
  green2: '#549B4A',
  wood: '#8C5E3E',
  yellow: '#F2C230',
  red: '#D9453B',
  white: '#F4F1E8',
  orange: '#F28C28',
  blue: '#3B7DD8',
  asphalt: '#5E6470',
  skin: '#C98E66',
  hair: '#24202F',
  hoodie: '#F2692B',
  hoodie2: '#C9501E',
  pants: '#2E3656',
  shoe: '#F3F0E8',
  sole: '#F2692B',
  bag: '#DCD8CE',
  bag2: '#BDB7AA',
  strap: '#3A3A46',
  phones: '#34343E',
  eye: '#1B1824',
  mouth: '#7E3B33',
};

/** Materials whose colour is set per instance (house walls, signs, accents). */
export const TINTED = new Set(['wall', 'wall2', 'accent']);
