import { Color, DataTexture, MeshToonMaterial, NearestFilter, RGBAFormat, Vector3 } from 'three';
import { PLANET_RADIUS } from '@/content/zones';

let sharedGradientMap: DataTexture | null = null;

export function getToonGradientMap(): DataTexture {
  if (sharedGradientMap) return sharedGradientMap;
  // 3-band ramp: shadow (0.55), mid (0.78), light (1.0)
  const data = new Uint8Array([140, 140, 140, 255, 199, 199, 199, 255, 255, 255, 255, 255]);
  const tex = new DataTexture(data, 3, 1, RGBAFormat);
  tex.minFilter = NearestFilter;
  tex.magFilter = NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedGradientMap = tex;
  return tex;
}

export type InkToonUniforms = {
  uShadowTint: { value: Color };
  uHorizonColor: { value: Color };
  uRimColor: { value: Color };
  uRimStrength: { value: number };
  uPlanetCenter: { value: Vector3 };
};

export function createInkToonMaterial(options: {
  color: string;
  emissive?: string;
  shadowTint?: string;
  horizonColor?: string;
  rimColor?: string;
  rimStrength?: number;
  vertexColors?: boolean;
}): MeshToonMaterial {
  const mat = new MeshToonMaterial({
    color: options.color,
    emissive: options.emissive ?? '#000000',
    gradientMap: getToonGradientMap(),
    vertexColors: options.vertexColors ?? false,
  });

  const uniforms: InkToonUniforms = {
    uShadowTint: { value: new Color(options.shadowTint ?? '#7A5C8E') },
    uHorizonColor: { value: new Color(options.horizonColor ?? '#FFE3B8') },
    uRimColor: { value: new Color(options.rimColor ?? '#FF5A1F') },
    uRimStrength: { value: options.rimStrength ?? 0.0 },
    uPlanetCenter: { value: new Vector3(0, -PLANET_RADIUS, 0) },
  };

  mat.userData.inkUniforms = uniforms;
  mat.customProgramCacheKey = () => `ink-toon-${options.rimStrength ? 'rim' : 'std'}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShadowTint = uniforms.uShadowTint;
    shader.uniforms.uHorizonColor = uniforms.uHorizonColor;
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uPlanetCenter = uniforms.uPlanetCenter;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPosInk;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        #ifdef USE_INSTANCING
          vWorldPosInk = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vWorldPosInk = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uShadowTint;
        uniform vec3 uHorizonColor;
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform vec3 uPlanetCenter;
        varying vec3 vWorldPosInk;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `
        // Hue-shift darker shadow bands toward zone shadowTint
        float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        float shadowMix = (1.0 - smoothstep(0.25, 0.62, luma)) * 0.28;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * uShadowTint * 1.45, shadowMix);

        // Optional 0.08 rim band on characters and hero props
        if (uRimStrength > 0.01) {
          vec3 nDir = normalize(vNormal);
          vec3 vDir = normalize(vViewPosition);
          float rim = 1.0 - max(0.0, dot(nDir, vDir));
          float rimBand = smoothstep(0.68, 0.76, rim);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uRimColor, rimBand * uRimStrength);
        }

        // Spherical atmosphere fade instead of linear fog (Section 15)
        vec3 fromCenter = normalize(vWorldPosInk - uPlanetCenter);
        float angleFromChar = acos(clamp(fromCenter.y, -1.0, 1.0));
        float atmo = smoothstep(0.28, 0.78, angleFromChar);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizonColor, atmo);

        #include <dithering_fragment>`,
      );
  };

  return mat;
}
