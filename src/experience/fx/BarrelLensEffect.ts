import { Effect } from 'postprocessing';
import { Uniform } from 'three';

const FRAGMENT_SHADER = /* glsl */ `
uniform float uK;
uniform float uVignette;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 p = uv * 2.0 - 1.0;
  float r2 = dot(p, p) * 0.5;
  vec2 q = p * (1.0 + uK * r2) / (1.0 + uK);
  vec2 warpedUv = clamp(q * 0.5 + 0.5, 0.001, 0.999);
  vec4 sampled = texture2D(inputBuffer, warpedUv);
  float vig = 1.0 - uVignette * r2 * r2;
  outputColor = vec4(sampled.rgb * vig, sampled.a);
}
`;

export class BarrelLensEffect extends Effect {
  constructor({ k = 0.16, vignette = 0.18 }: { k?: number; vignette?: number } = {}) {
    super('BarrelLensEffect', FRAGMENT_SHADER, {
      uniforms: new Map<string, Uniform<number>>([
        ['uK', new Uniform(k)],
        ['uVignette', new Uniform(vignette)],
      ]),
    });
  }

  setDistortion(k: number) {
    const uniform = this.uniforms.get('uK');
    if (uniform) uniform.value = k;
  }
}
