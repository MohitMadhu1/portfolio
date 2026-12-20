'use client';
/* eslint-disable react-hooks/immutability --
   react-three-fiber's useFrame loop mutates three.js objects (uniforms, mixer weights,
   renderer flags) every frame by design; React state would re-render 60×/s. */

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Color,
  DepthTexture,
  type InstancedMesh,
  type Material,
  Mesh,
  MeshNormalMaterial,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Sphere,
  NoColorSpace,
  SRGBColorSpace,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import { BRANDS } from '@/content/brands';
import { PLANET_RADIUS, ZONES, zoneAtS } from '@/content/zones';
import { LANDMARK_BY_ID } from '@/experience/info/reveal';
import { usePortfolioStore } from '@/experience/state/store';

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
/** The dive camera's ease (StreetCamera), so the backdrop fades in step with it. */
function diveEase(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** A display-space hex colour as a vector, for colours applied after the grade. */
function hexVec(hex: string, out: Vector3): Vector3 {
  const n = parseInt(hex.slice(1), 16);
  return out.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const PLANET_CENTER = new Vector3(0, -PLANET_RADIUS, 0);
const pTmp = new Vector3();
const pTmp2 = new Vector3();
/** Extra angle (rad) kept past the horizon, so long shadows and tall roofs never pop. */
const CULL_SLACK = 0.12;
/** Street-view lens strength (uK) and the render-target oversize that cancels its magnification. */
const LENS_K = 0.14;
const LENS_SUPERSAMPLE = 1 + LENS_K;

const FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tColor;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform vec2 uRes;
uniform float uTime, uK, uSpace, uBoil, uNear, uFar, uNight, uWalk;
uniform vec3 uSkyTop, uSkyHorizon, uInk, uSpaceColor, uSunDir;
uniform mat4 uProjInv, uCamWorld;
uniform vec2 uPlanetUv;
uniform float uPlanetR, uCine, uAspect;
// a company's or project's look over the whole street (display-space colours)
uniform float uTheme;
uniform vec3 uThLow, uThMid, uThHigh, uThSkyTop, uThSkyHor;
varying vec2 vUv;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
float vz(float d){ return -perspectiveDepthToViewZ(d, uNear, uFar); }
vec2 barrel(vec2 uv){ vec2 p = uv * 2.0 - 1.0; float r2 = dot(p, p) * 0.5; p *= (1.0 + uK * r2) / (1.0 + uK); return p * 0.5 + 0.5; }
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }

vec3 skyColor(vec3 d, vec2 uv){
  float h = d.y;
  vec3 col = mix(uSkyHorizon, uSkyTop, smoothstep(-0.12, 0.55, h));
  // sun disc with an ink ring
  float sd = dot(d, normalize(uSunDir));
  col = mix(col, vec3(1.0, 0.97, 0.88), smoothstep(0.9975, 0.9982, sd) * (1.0 - uNight));
  col = mix(col, uInk, smoothstep(0.9969, 0.9972, sd) * (1.0 - smoothstep(0.9975, 0.9978, sd)) * (1.0 - uNight) * 0.8);
  // cel clouds: two hard-edged tones, drifting
  if (h > -0.08){
    vec2 cp = d.xz / (h + 0.22) * 1.25 + vec2(uTime * 0.012, uWalk * 0.0045);
    float n = fbm(cp * 1.15);
    float fade = smoothstep(-0.08, 0.12, h);
    float body = smoothstep(0.56, 0.575, n) * fade;
    // the lit tone only matters inside a cloud: skip its noise on clear sky (same picture)
    if (body > 0.0) {
      float n2 = fbm(cp * 1.15 + vec2(0.05, -0.07));
      float lit = smoothstep(0.6, 0.615, n2);
      vec3 cShade = mix(uSkyTop, vec3(1.0), 0.62);
      vec3 cLit = vec3(1.0, 0.995, 0.97);
      vec3 cc = mix(cShade, cLit, lit);
      cc = mix(cc, cc * vec3(0.55, 0.6, 0.85), uNight);
      col = mix(col, cc, body * (1.0 - uNight * 0.6));
    }
  }
  // stars at night
  vec2 g = floor(uv * uRes / 3.0);
  float star = step(0.9965, hash(g)) * smoothstep(0.0, 0.3, h);
  col += star * uNight * 0.9;
  return col;
}

void main(){
  vec2 uv = barrel(vUv);
  vec2 px = 1.0 / uRes;
  float jit = floor(uTime * 8.0) * uBoil;

  // lines stay put: no positional wobble or boil (that read as wobbly, not sketchy)
  vec2 suv = uv;

  float d = texture2D(tDepth, suv).x;
  vec4 cs = texture2D(tColor, uv);
  vec3 col = cs.rgb;

  // pixels nothing opaque was drawn into (incl. faded-out signs) count as sky
  float isSky = max(step(0.99999, d), step(cs.a, 0.02));
  float zC = vz(d);

  if (isSky > 0.5) {
    // the sky (and its cloud noise) is only worked out where it shows
    vec2 ndc = uv * 2.0 - 1.0;
    vec4 vp = uProjInv * vec4(ndc, 1.0, 1.0);
    vec3 vdir = normalize(vp.xyz / vp.w);
    vec3 wdir = normalize((uCamWorld * vec4(vdir, 0.0)).xyz);
    col = skyColor(wdir, uv);
  } else {
    // aerial perspective toward the horizon colour sells the planet's curve
    // (kept light from orbit: the whole planet is "far" there and would wash out to beige)
    // (kept light: a heavy wash read as a pale cloud lying over the far houses)
    col = mix(col, uSkyHorizon, smoothstep(45.0, 150.0, zC) * mix(0.28, 0.06, uSpace));
  }

  // ----- ink edges: depth discontinuities + normal creases
  float w = 1.5;
  vec2 o1 = vec2(px.x * w, 0.0), o2 = vec2(0.0, px.y * w);
  float dL = texture2D(tDepth, suv - o1).x, dR = texture2D(tDepth, suv + o1).x;
  float dU = texture2D(tDepth, suv + o2).x, dD = texture2D(tDepth, suv - o2).x;
  float zL = vz(dL), zR = vz(dR), zU = vz(dU), zD = vz(dD);
  float zMin = min(zC, min(min(zL, zR), min(zU, zD)));
  float lap = abs(zL + zR + zU + zD - 4.0 * zC) / max(zMin, 0.5);
  float dEdge = smoothstep(0.045, 0.11, lap);

  vec3 nC = texture2D(tNormal, suv).xyz * 2.0 - 1.0;
  vec3 nL = texture2D(tNormal, suv - o1).xyz * 2.0 - 1.0;
  vec3 nR = texture2D(tNormal, suv + o1).xyz * 2.0 - 1.0;
  vec3 nU = texture2D(tNormal, suv + o2).xyz * 2.0 - 1.0;
  vec3 nD = texture2D(tNormal, suv - o2).xyz * 2.0 - 1.0;
  float nd = max(max(1.0 - dot(nC, nL), 1.0 - dot(nC, nR)), max(1.0 - dot(nC, nU), 1.0 - dot(nC, nD)));
  float nEdge = smoothstep(0.18, 0.36, nd) * (1.0 - isSky);

  float e = max(dEdge, nEdge);
  e *= 1.0 - smoothstep(45.0, 140.0, zMin) * 0.85;

  // broken, imperfect strokes
  // fixed broken-stroke pattern: a few gaps along long lines, like a pen lifting
  float br = noise(uv * uRes * vec2(0.022, 0.03));
  e *= mix(0.45, 1.0, smoothstep(0.18, 0.34, br));

  vec3 ink = mix(uInk, col * 0.35, 0.22);
  col = mix(col, ink, clamp(e * 1.15, 0.0, 1.0) * 0.96);

  // space backdrop for the title / orbit shot
  // planet-centred distance, for the deep-space glow and the atmosphere halo
  vec2 pq = (uv - uPlanetUv) * vec2(uAspect, 1.0);
  float pr = length(pq) / max(uPlanetR, 1e-3);
  if (uSpace > 0.001 && isSky > 0.5) {
    // the title sky: a light pastel lavender, gently deeper toward the top, no glow
    // (the user chose this over twilight, day and sunset skies on 2026-12-13)
    vec2 P = vUv * uRes;
    vec3 sp = mix(lin(vec3(0.74, 0.70, 0.95)), lin(vec3(0.56, 0.54, 0.88)), smoothstep(0.0, 1.0, vUv.y));
    // stars: small dots, and a few chunky four-point sparkles
    float away = smoothstep(1.08, 1.3, pr);
    vec2 g = floor(P / 3.0);
    float h1 = hash(g);
    sp = mix(sp, vec3(1.0), step(0.9975, h1) * (0.55 + 0.3 * sin(uTime * 1.7 + h1 * 90.0)) * away);
    vec2 c = floor(P / 96.0);
    float h2 = hash(c + 5.3);
    if (h2 > 0.88) {
      vec2 o = vec2(hash(c + 1.7), hash(c + 9.1));
      vec2 lp = (P - (c + 0.2 + 0.6 * o) * 96.0) / 96.0;
      float R = (0.05 + 0.06 * fract(h2 * 13.0)) * (0.85 + 0.15 * sin(uTime * 2.2 + h2 * 50.0));
      float d = sqrt(abs(lp.x)) + sqrt(abs(lp.y));
      float star = smoothstep(sqrt(R), sqrt(R) - 0.03, d);
      sp = mix(sp, vec3(1.0), star * away);
    }
    col = mix(col, sp, uSpace);
  }
  // paper grain + vignette (deeper while a letter is read, to frame it like a film shot)
  float grain = hash(floor(vUv * uRes)) - 0.5;
  col *= 1.0 + grain * 0.035;
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * (0.34 + 0.5 * uCine);

  // colour grade, in display space: a touch more saturation, a soft S-curve,
  // cool shadows and warm highlights
  vec3 g = toSRGB(clamp(col, 0.0, 1.0));
  float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
  g = mix(vec3(l), g, 1.16);
  g = mix(g, g * g * (3.0 - 2.0 * g), 0.22);
  g *= mix(vec3(0.97, 0.99, 1.05), vec3(1.035, 1.0, 0.96), smoothstep(0.15, 0.85, l));

  // a themed page: the street is reprinted in the brand's three inks (shadows, mids, lights),
  // and the sky becomes its gradient with the clouds still faintly there
  if (uTheme > 0.001) {
    float lt = dot(g, vec3(0.2126, 0.7152, 0.0722));
    vec3 tone = lt < 0.5 ? mix(uThLow, uThMid, lt * 2.0) : mix(uThMid, uThHigh, lt * 2.0 - 1.0);
    vec3 tsky = mix(uThSkyHor, uThSkyTop, smoothstep(0.3, 1.0, vUv.y));
    tsky = mix(tsky, tone, 0.2);
    // about half strength: the street keeps its own colours under the brand's tint
    g = mix(g, mix(tone, tsky, isSky), uTheme * mix(0.4, 0.58, isSky));
  }
  gl_FragColor = vec4(clamp(g, 0.0, 1.0), 1.0);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/**
 * Renders the scene once for colour and once for normals + depth, then composites
 * sky, cel clouds, ink outlines (with boil and breakup), fisheye lens and grain.
 */
const inkPatched = new WeakSet<Material>();
const INK_N_VERT = `
#if !( defined( USE_ENVMAP ) || defined( USE_SKINNING ) ) && defined( INK_BASIC )
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <defaultnormal_vertex>
#endif
  vInkN = normalize( transformedNormal );
#include <begin_vertex>`;
function patchInkNormal(m: Material): boolean {
  if (inkPatched.has(m)) return true;
  const basic = m.type === 'MeshBasicMaterial';
  if (!basic && m.type !== 'MeshToonMaterial') return false;
  // the program cache key must change with the patch (and keep the material's own key)
  const key = m.customProgramCacheKey.call(m);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vInkN;${basic ? '\n#define INK_BASIC' : ''}`)
      .replace('#include <begin_vertex>', INK_N_VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInkN;\nlayout(location = 1) out highp vec4 gInkNormal;')
      .replace(/}\s*$/, '  gInkNormal = vec4( normalize( vInkN ) * 0.5 + 0.5, 1.0 );\n}\n');
  };
  m.customProgramCacheKey = () => `${key}|ink-n`;
  m.needsUpdate = true;
  inkPatched.add(m);
  return true;
}

export function InkRenderer() {
  const { gl, scene, camera, size } = useThree();

  const res = useMemo(() => {
    // 8-bit targets: half the memory traffic of half-float, and every phone GPU can draw into
    // them (some can't draw into multisampled half-float targets at all). The colour target
    // stores sRGB, so dark tones don't band. No MSAA: the ink lines cover the stair-steps,
    // and the lens supersampling below smooths the rest.
    // colour (sRGB) + normals (raw) in one pass, with the depth as a texture for the edges
    const colorRT = new WebGLRenderTarget(1, 1, { count: 2 });
    colorRT.textures[0].colorSpace = SRGBColorSpace;
    colorRT.textures[1].colorSpace = NoColorSpace;
    colorRT.depthTexture = new DepthTexture(1, 1);
    // the old separate normal + depth pass, kept for frames with things the one-pass path
    // can't take (text, see-through materials, custom shaders); sized only when first needed
    const normalRT = new WebGLRenderTarget(1, 1);
    normalRT.depthTexture = new DepthTexture(1, 1);
    const normalMat = new MeshNormalMaterial();
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: colorRT.textures[0] },
        tNormal: { value: colorRT.textures[1] },
        tDepth: { value: colorRT.depthTexture },
        uRes: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uK: { value: LENS_K },
        uSpace: { value: 1 },
        uBoil: { value: 1 },
        uNear: { value: 0.2 },
        uFar: { value: 400 },
        uNight: { value: 0 },
        uWalk: { value: 0 },
        uSkyTop: { value: new Color('#7FC8FF') },
        uSkyHorizon: { value: new Color('#FFE3B8') },
        uInk: { value: new Color('#1E1C2B') },
        uSpaceColor: { value: new Color('#1C1F4A') },
        uPlanetUv: { value: new Vector2(0.5, 0.5) },
        uPlanetR: { value: 0.3 },
        uCine: { value: 0 },
        uTheme: { value: 0 },
        uThLow: { value: new Vector3() },
        uThMid: { value: new Vector3() },
        uThHigh: { value: new Vector3() },
        uThSkyTop: { value: new Vector3() },
        uThSkyHor: { value: new Vector3() },
        uAspect: { value: 1 },
        uSunDir: { value: new Vector3(-0.35, 0.32, -0.88) },
        uProjInv: { value: camera.projectionMatrixInverse },
        uCamWorld: { value: camera.matrixWorld },
      },
    });
    const quadScene = new Scene();
    quadScene.add(new Mesh(new PlaneGeometry(2, 2), mat));
    const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return { colorRT, normalRT, normalMat, mat, quadScene, quadCam, want: [1, 1] };
  }, [camera]);

  // the canvas pixel ratio changes with the quality tier; the targets must follow it
  const dpr = useThree((s) => s.viewport.dpr);
  useEffect(() => {
    // the fisheye magnifies the centre by (1 + uK): render that much bigger so the lens
    // samples one texel per screen pixel there, instead of stretching (and blurring) the frame
    const w = Math.max(1, Math.floor(size.width * dpr * LENS_SUPERSAMPLE));
    const h = Math.max(1, Math.floor(size.height * dpr * LENS_SUPERSAMPLE));
    res.colorRT.setSize(w, h);
    if (res.normalRT.width > 1) res.normalRT.setSize(w, h);
    res.want = [w, h];
    res.mat.uniforms.uRes.value.set(w, h);
  }, [dpr, size, res]);

  useEffect(
    () => () => {
      res.colorRT.dispose();
      res.normalRT.dispose();
      res.normalMat.dispose();
      res.mat.dispose();
    },
    [res],
  );

  const cTop = useMemo(() => new Color(), []);
  const vTmp = useMemo(() => new Vector3(), []);
  const cHor = useMemo(() => new Color(), []);
  const cTmp = useMemo(() => new Color(), []);
  const hidden = useMemo<Object3D[]>(() => [], []);
  const culled = useMemo<Object3D[]>(() => [], []);
  const cull = useMemo(() => ({ s: new Sphere(), cam: new Vector3(), x: new Vector3() }), []);

  useFrame((state, delta) => {
    // send whatever the earlier frame callbacks queued before this frame's big passes
    // (with the flush after the colour pass below: measured on an Intel laptop GPU, the walk
    // missed a frame 1.5% of the time without them, 0.1% with them)
    (gl.getContext() as WebGL2RenderingContext).flush();
    const st = usePortfolioStore.getState();
    const u = res.mat.uniforms;
    const { zone, u: zu } = zoneAtS(st.s);
    const next = ZONES[(zone.index + 1) % ZONES.length];
    const bs = Math.max(0.5, 1 - 6 / zone.lengthS);
    const k0 = Math.max(0, Math.min(1, (zu - bs) / Math.max(1e-4, 1 - bs)));
    const k = k0 * k0 * (3 - 2 * k0);
    cTop.set(zone.palette.skyTop).lerp(cTmp.set(next.palette.skyTop), k);
    cHor.set(zone.palette.skyHorizon).lerp(cTmp.set(next.palette.skyHorizon), k);
    u.uSkyTop.value.copy(cTop);
    u.uSkyHorizon.value.copy(cHor);
    u.uNight.value = zone.palette.night + (next.palette.night - zone.palette.night) * k;
    u.uInk.value.set('#373F42').lerp(cTmp.set(zone.palette.shadowTint).multiplyScalar(0.4), 0.2);
    u.uTime.value = state.clock.elapsedTime;
    u.uWalk.value = st.s;
    u.uBoil.value = st.reducedMotion ? 0 : 1;
    const intro = st.introState;
    const space =
      intro === 'loading' || intro === 'title'
        ? 1
        : intro === 'diving'
          ? // follows the camera's own dive (2.8 s, eased): space stays until the street
            // fills the frame, so the bare day sky never shows behind the whole planet
            1 - smoothstep(0.55, 0.9, diveEase(st.diveElapsed / 2.8))
          : 0;
    u.uSpace.value = space;
    // a themed page (a job or project): ease the street into its brand's colours, and between
    // brands as the pages turn; back to the street's own when the letter closes
    const open = st.openBeatId ? LANDMARK_BY_ID.get(st.openBeatId) : undefined;
    const brandId = open?.cards[Math.min(st.letterPage, open.cards.length - 1)]?.brand;
    const ease = Math.min(1, delta * 2.2);
    if (brandId) {
      const w = BRANDS[brandId].world;
      const keys = ['uThLow', 'uThMid', 'uThHigh', 'uThSkyTop', 'uThSkyHor'] as const;
      const hexes = [w.low, w.mid, w.high, w.skyTop, w.skyHorizon];
      // the first brand is set at once (it fades in from 0); later ones blend across
      const snap = u.uTheme.value < 0.02;
      keys.forEach((key, i) => {
        hexVec(hexes[i], vTmp);
        if (snap) u[key].value.copy(vTmp);
        else u[key].value.lerp(vTmp, ease);
      });
    }
    u.uTheme.value += ((brandId && !st.reducedMotion ? 1 : 0) - u.uTheme.value) * ease;
    // cinematic framing while a letter is open
    u.uCine.value += ((st.openBeatId && !st.reducedMotion ? 1 : 0) - u.uCine.value) * Math.min(1, delta * 2.5);
    u.uAspect.value = size.width / Math.max(1, size.height);
    if (space > 0.001) {
      // where the planet sits on screen, and how big, for the halo
      camera.updateMatrixWorld();
      pTmp.copy(PLANET_CENTER).project(camera);
      u.uPlanetUv.value.set(pTmp.x * 0.5 + 0.5, pTmp.y * 0.5 + 0.5);
      const dist = pTmp2.setFromMatrixPosition(camera.matrixWorld).distanceTo(PLANET_CENTER);
      const fovY = ((camera as PerspectiveCamera).fov * Math.PI) / 180;
      const ang = Math.asin(Math.min(1, PLANET_RADIUS / Math.max(dist, PLANET_RADIUS + 0.01)));
      u.uPlanetR.value = (Math.tan(ang) / Math.tan(fovY / 2)) * 0.5;
    }
    u.uK.value = st.reducedMotion ? 0.05 : intro === 'diving' ? LENS_K + 0.35 * space : LENS_K;
    const cam = camera as PerspectiveCamera;
    u.uNear.value = cam.near;
    u.uFar.value = cam.far;
    camera.updateMatrixWorld();

    // 0) horizon culling: on a tiny planet most of the world is behind the curve, but
    //    it would still be drawn in all three passes. Hide what the camera cannot see.
    culled.length = 0;
    cull.cam.setFromMatrixPosition(camera.matrixWorld).sub(PLANET_CENTER);
    const camDist = cull.cam.length();
    if (camDist > PLANET_RADIUS + 0.01) {
      const camHorizon = Math.acos(PLANET_RADIUS / camDist);
      scene.traverseVisible((o) => {
        const m = o as Mesh;
        if (!m.isMesh || !m.geometry) return;
        // an instanced mesh's own bounds cover all its copies; the geometry's cover one
        const im = m as InstancedMesh;
        if (im.isInstancedMesh) {
          if (!im.boundingSphere) im.computeBoundingSphere();
          cull.s.copy(im.boundingSphere!);
        } else {
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          cull.s.copy(m.geometry.boundingSphere!);
        }
        cull.s.applyMatrix4(m.matrixWorld);
        cull.x.copy(cull.s.center).sub(PLANET_CENTER);
        const d = cull.x.length();
        // things that wrap the whole planet (the road ring, the wires) are never behind the curve;
        // their bounds sit a hair off-centre, which used to hide the road from some camera angles
        if (d < cull.s.radius) return;
        const top = d + cull.s.radius;
        if (top <= PLANET_RADIUS) return; // inside the planet: covered by the ground mesh anyway
        const reach = camHorizon + Math.acos(PLANET_RADIUS / top) + Math.asin(Math.min(1, cull.s.radius / d)) + CULL_SLACK;
        if (cull.x.angleTo(cull.cam) > reach) {
          m.visible = false;
          culled.push(m);
        }
      });
    }

    // text, points, lines, see-through and custom-shader things stay out of the edge buffer;
    // the one-pass path can't leave them out, so a frame with any of them uses two passes
    hidden.length = 0;
    let onePass = scene.background === null;
    scene.traverseVisible((o) => {
      const anyO = o as Object3D & {
        isTroikaText?: boolean;
        isPoints?: boolean;
        isLine?: boolean;
        isSprite?: boolean;
        isMesh?: boolean;
      };
      const mat = (o as Object3D & { material?: Material | Material[] }).material;
      const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
      const see = mats.some((m) => m.transparent);
      // see-through things (glass, fading signs, decals) would leave ghost outlines
      if (anyO.isTroikaText || anyO.isPoints || anyO.isLine || anyO.isSprite || see || o.userData.noInk) {
        hidden.push(o);
        return;
      }
      if (anyO.isMesh) for (const m of mats) if (!patchInkNormal(m)) onePass = false;
    });
    if (hidden.length) onePass = false;

    // 1) colour pass (shadows computed once here), writing the normals alongside
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    gl.setRenderTarget(res.colorRT);
    const ctx = gl.getContext() as WebGL2RenderingContext;
    // each target cleared once: depth, colour to transparent black (the sky test and the
    // lens's soft sampling at silhouettes rely on it), normals to what the separate normal
    // pass clears to (three's linear value of #8080ff)
    gl.clear(false, true, true);
    ctx.clearBufferfv(ctx.COLOR, 0, [0, 0, 0, 0]);
    ctx.clearBufferfv(ctx.COLOR, 1, [0.21586, 0.21586, 1, 1]);
    const autoClear = gl.autoClear;
    gl.autoClear = false;
    gl.render(scene, camera);
    gl.autoClear = autoClear;
    // hand the big pass to the GPU now, so it runs while the rest of the frame is built
    ctx.flush();

    // 2) only when needed: the separate normal + depth pass
    const normalPass = () => {
      if (res.normalRT.width !== res.want[0] || res.normalRT.height !== res.want[1])
        res.normalRT.setSize(res.want[0], res.want[1]);
      for (const o of hidden) o.visible = false;
      const bg = scene.background;
      scene.background = null;
      scene.overrideMaterial = res.normalMat;
      gl.setRenderTarget(res.normalRT);
      gl.setClearColor(0x8080ff, 1);
      gl.clear();
      gl.render(scene, camera);
      scene.overrideMaterial = null;
      scene.background = bg;
      for (const o of hidden) o.visible = true;
      gl.setClearColor(0x000000, 0);
    };
    if (!onePass) normalPass();
    u.tNormal.value = onePass ? res.colorRT.textures[1] : res.normalRT.texture;
    u.tDepth.value = onePass ? res.colorRT.depthTexture : res.normalRT.depthTexture;

    // 3) composite
    gl.setRenderTarget(null);
    // the quad covers every pixel: no clear needed first
    gl.autoClear = false;
    gl.render(res.quadScene, res.quadCam);
    gl.autoClear = autoClear;

    for (const o of culled) o.visible = true;
  }, 1);

  return null;
}
