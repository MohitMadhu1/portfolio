import { Effect } from 'postprocessing';
import { Color, Texture, Uniform, Vector2 } from 'three';

const FRAGMENT_SHADER = /* glsl */ `
uniform float uK;
uniform float uVignette;
uniform float uTime;
uniform float uBoil;
uniform float uNight;
uniform float uEdgeStrength;
uniform float uArMode;
uniform float uPixelate;
uniform vec2 uResolution;
uniform vec3 uLineColor;
uniform sampler2D uNormalBuffer;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Barrel lens warp (Section 15)
  vec2 p = uv * 2.0 - 1.0;
  float r2 = dot(p, p) * 0.5;
  vec2 q = p * (1.0 + uK * r2) / (1.0 + uK);
  vec2 warpedUv = clamp(q * 0.5 + 0.5, 0.001, 0.999);

  // Optional 8-bit pixelation (Zone 6 level-up)
  if (uPixelate > 1.0) {
    vec2 grid = max(vec2(1.0), floor(uResolution / uPixelate));
    warpedUv = floor(warpedUv * grid) / grid;
  }

  float jitter = floor(uTime * 8.0) * uBoil;
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  vec2 wobble = vec2(
    noise2(warpedUv * 40.0 + jitter) - 0.5,
    noise2(warpedUv * 40.0 + jitter + 19.3) - 0.5
  ) * 0.6 * texel * uBoil;

  vec2 sampleUv = clamp(warpedUv + wobble, 0.001, 0.999);
  vec4 base = texture2D(inputBuffer, sampleUv);

  float edge = 0.0;
  if (uEdgeStrength > 0.01) {
    // Sobel over RGB color boundaries + normal buffer
    vec3 cTL = texture2D(inputBuffer, sampleUv + vec2(-texel.x, texel.y)).rgb;
    vec3 cTR = texture2D(inputBuffer, sampleUv + vec2(texel.x, texel.y)).rgb;
    vec3 cBL = texture2D(inputBuffer, sampleUv + vec2(-texel.x, -texel.y)).rgb;
    vec3 cBR = texture2D(inputBuffer, sampleUv + vec2(texel.x, -texel.y)).rgb;
    float colDiff = length(cTR - cBL) + length(cTL - cBR);

    vec3 nC = texture2D(uNormalBuffer, sampleUv).xyz * 2.0 - 1.0;
    vec3 nR = texture2D(uNormalBuffer, sampleUv + vec2(texel.x * 1.4, 0.0)).xyz * 2.0 - 1.0;
    vec3 nU = texture2D(uNormalBuffer, sampleUv + vec2(0.0, texel.y * 1.4)).xyz * 2.0 - 1.0;
    float normEdge = step(0.18, 1.0 - min(dot(nC, nR), dot(nC, nU)));

    float rawEdge = clamp(normEdge + smoothstep(0.16, 0.38, colDiff) * 0.85, 0.0, 1.0);
    // Line breakup (ink pen feel)
    float breakup = step(0.32, noise2(sampleUv * 220.0 + jitter));
    edge = rawEdge * mix(1.0, breakup, 0.55) * uEdgeStrength;
  }

  vec3 col = mix(base.rgb, uLineColor, edge * 0.85);

  // Diagonal hatching inside shadow bands in night zones
  if (uNight > 0.25) {
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float hatchMask = (1.0 - smoothstep(0.18, 0.42, luma)) * uNight;
    float hatchLine = step(0.62, fract((gl_FragCoord.x - gl_FragCoord.y) / 6.0));
    col *= 1.0 - 0.18 * hatchLine * hatchMask;
  }

  // Optional Zone 5 AR scanlines
  if (uArMode > 0.01) {
    float scan = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.6 + uTime * 4.0);
    col += vec3(0.18, 0.95, 1.0) * (edge * 0.5 + scan * 0.04) * uArMode;
  }

  // Optional 8-bit palette quantisation
  if (uPixelate > 1.0) {
    col = floor(col * 8.0 + 0.5) / 8.0;
  }

  // Subtle paper grain
  float grain = 0.96 + 0.04 * hash21(floor(gl_FragCoord.xy * 0.5) + jitter);
  col *= grain;

  // Vignette
  float vig = 1.0 - uVignette * r2 * r2;
  outputColor = vec4(col * vig, base.a);
}
`;

export class SketchEffect extends Effect {
  constructor(normalBuffer: Texture | null) {
    super('SketchEffect', FRAGMENT_SHADER, {
      uniforms: new Map<string, Uniform<unknown>>([
        ['uK', new Uniform(0.16)],
        ['uVignette', new Uniform(0.18)],
        ['uTime', new Uniform(0)],
        ['uBoil', new Uniform(1)],
        ['uNight', new Uniform(0)],
        ['uEdgeStrength', new Uniform(1)],
        ['uArMode', new Uniform(0)],
        ['uPixelate', new Uniform(0)],
        ['uResolution', new Uniform(new Vector2(1280, 720))],
        ['uLineColor', new Uniform(new Color('#17161C'))],
        ['uNormalBuffer', new Uniform(normalBuffer)],
      ]),
    });
  }

  updateState(params: {
    k: number;
    time: number;
    boil: number;
    night: number;
    edgeStrength: number;
    width: number;
    height: number;
    lineColor: Color;
    arMode?: number;
    pixelate?: number;
  }) {
    (this.uniforms.get('uK') as Uniform<number>).value = params.k;
    (this.uniforms.get('uTime') as Uniform<number>).value = params.time;
    (this.uniforms.get('uBoil') as Uniform<number>).value = params.boil;
    (this.uniforms.get('uNight') as Uniform<number>).value = params.night;
    (this.uniforms.get('uEdgeStrength') as Uniform<number>).value = params.edgeStrength;
    (this.uniforms.get('uResolution') as Uniform<Vector2>).value.set(params.width, params.height);
    (this.uniforms.get('uLineColor') as Uniform<Color>).value.copy(params.lineColor);
    (this.uniforms.get('uArMode') as Uniform<number>).value = params.arMode ?? 0;
    (this.uniforms.get('uPixelate') as Uniform<number>).value = params.pixelate ?? 0;
  }
}
