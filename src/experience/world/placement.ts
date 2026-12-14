import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { PLANET_CIRCUMFERENCE, PLANET_RADIUS, zoneAtS } from '@/content/zones';


export type RoadOffset = {
  lateral: number;
  elevation: number;
  rollRad: number;
};

/**
 * Gentle lateral wiggle (±0.8 m) and dip/climb (±0.4 m) inside each zone,
 * tapered to zero at zone boundaries so transitions remain seamless.
 */
export function roadOffsetAtS(s: number): RoadOffset {
  const { zone, u } = zoneAtS(s);
  // sin^4 envelope: the offset, its slope AND its bend all fade to zero at each area's ends, so the
  // road runs straight across every area edge. (With sin^2 the bend flipped direction at the edge,
  // which read as a kink as you walked over it.)
  const sinU = Math.sin(Math.PI * u);
  const sin2 = sinU * sinU;
  const envelope = sin2 * sin2;
  const dEnvelopeDu = 4 * sin2 * sinU * Math.cos(Math.PI * u) * Math.PI;
  const phase = u * Math.PI * 2 + zone.index * 1.37;
  const lateral = Math.sin(phase) * 0.8 * envelope;
  const elevation = Math.sin(phase * 1.5 + 0.6) * 0.4 * envelope;
  const dLateralDu = (Math.cos(phase) * Math.PI * 2 * envelope + Math.sin(phase) * dEnvelopeDu) * 0.8;
  const curvature = dLateralDu / Math.max(1, zone.lengthS);
  const rollRad = Math.max(-0.026, Math.min(0.026, -curvature * 0.18)); // ±1.5 deg max
  return { lateral, elevation, rollRad };
}

/**
 * Computes unit radial direction on the planet sphere at road arc `s` (metres)
 * and lateral offset `lateral` (metres, left negative, right positive).
 */
export function planetDirectionAt(s: number, lateral = 0): Vector3 {
  const a = s / PLANET_RADIUS;
  const xAngle = lateral / PLANET_RADIUS;
  const cosX = Math.cos(xAngle);
  return new Vector3(Math.sin(xAngle), cosX * Math.cos(a), -cosX * Math.sin(a)).normalize();
}

/**
 * World position in the planet's local frame at arc `s`, lateral `x`, height `h`.
 */
export function planetPositionAt(s: number, lateral = 0, height = 0): Vector3 {
  const dir = planetDirectionAt(s, lateral);
  return dir.multiplyScalar(PLANET_RADIUS + height);
}

const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _basis = new Matrix4();

/**
 * Local quaternion at (s, lateral): +Y along the surface normal, -Z along the road (direction of
 * walking), plus optional yaw (radians). Built from the road's own frame rather than the shortest
 * turn from +Y, which spins objects sideways on the far side of the planet (around s = half a lap).
 */
export function planetQuaternionAt(s: number, lateral = 0, yaw = 0): Quaternion {
  const a = s / PLANET_RADIUS;
  _y.copy(planetDirectionAt(s, lateral));
  _z.set(0, Math.sin(a), Math.cos(a)); // backward along the road; always perpendicular to _y
  _x.crossVectors(_y, _z).normalize();
  const q = new Quaternion().setFromRotationMatrix(_basis.makeBasis(_x, _y, _z));
  if (yaw !== 0) {
    q.multiply(new Quaternion().setFromEuler(new Euler(0, yaw, 0)));
  }
  return q;
}

export function wrapDistanceDelta(targetS: number, currentS: number): number {
  let d = targetS - currentS;
  if (d > PLANET_CIRCUMFERENCE / 2) d -= PLANET_CIRCUMFERENCE;
  if (d < -PLANET_CIRCUMFERENCE / 2) d += PLANET_CIRCUMFERENCE;
  return d;
}
