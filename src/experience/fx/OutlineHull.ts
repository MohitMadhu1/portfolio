import { BackSide, Color, ShaderMaterial } from 'three';

/**
 * Constant screen-space pixel width inverted-hull outline material (Section 15.3).
 */
export function createOutlineHullMaterial(options?: {
  color?: string;
  widthPx?: number;
}): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    uniforms: {
      uInkColor: { value: new Color(options?.color ?? '#17161C') },
      uWidthPx: { value: options?.widthPx ?? 2.6 },
      uTime: { value: 0 },
      uBoil: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uWidthPx;
      uniform float uTime;
      uniform float uBoil;

      float hash3(vec3 p) {
        return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      }

      void main() {
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec3 clipNorm = mat3(projectionMatrix) * (normalMatrix * normalize(normal));
        vec2 offsetDir = length(clipNorm.xy) > 1e-4 ? normalize(clipNorm.xy) : vec2(0.0);
        float jitterTick = floor(uTime * 8.0) * uBoil;
        float wobble = 0.82 + 0.36 * hash3(floor(position * 6.0) + jitterTick);
        // Normalized around 1280x720 reference so clip-space offset stays stable
        vec2 pxScale = vec2(2.0 / 1280.0, 2.0 / 720.0);
        clipPos.xy += offsetDir * uWidthPx * wobble * pxScale * clipPos.w;
        gl_Position = clipPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInkColor;
      void main() {
        gl_FragColor = vec4(uInkColor, 1.0);
      }
    `,
  });
}
