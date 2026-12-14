'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { toon } from '@/experience/street/materials';

/** Shared, per-frame state of a stop, written by Landmark: how open its letter is, and the page. */
export type StopAnim = { k: number; page: number; found: boolean };
type P = { accent: string; anim: React.RefObject<StopAnim> };

const WOOD = '#9A6B43';
const DARK = '#33373B';
const CREAM = '#F4F1E8';
const GOLD = '#F2B632';
const RED = '#D9372B';
const SCREEN = '#BFE9FF';

const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

/** How tall each stop's scene stands, so its envelope floats just above it. */
export const PROP_HEIGHT: Record<string, number> = {
  'hello-street': 1.55,
  'campus-quad': 1.9,
  'broadcast-circuit': 1.75,
  'page-yard': 1.75,
  'xr-lab': 2.0,
  'project-district': 1.65,
  'paper-hall': 1.75,
  'trophy-plaza': 2.0,
  'club-street': 2.55,
  'toolbox-market': 1.35,
  'lighthouse-point': 1.9,
};

/** Hello: a mailbox whose flag goes up when your letter arrives. */
function Mailbox({ accent, anim }: P) {
  const flag = useRef<Group>(null);
  useFrame(() => {
    const k = anim.current?.k ?? 0;
    if (flag.current) flag.current.rotation.z = -Math.PI / 2 + ease(k) * (Math.PI / 2);
  });
  return (
    <group>
      <mesh material={toon(WOOD)} position={[0, 0.45, 0]}>
        <boxGeometry args={[0.12, 0.9, 0.12]} />
      </mesh>
      <mesh material={toon(accent)} position={[0, 1.12, 0]}>
        <boxGeometry args={[0.46, 0.42, 0.62]} />
      </mesh>
      <mesh material={toon(accent)} position={[0, 1.33, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.23, 0.23, 0.62, 16, 1, false, 0, Math.PI]} />
      </mesh>
      <mesh material={toon(DARK)} position={[0, 1.15, 0.315]}>
        <boxGeometry args={[0.3, 0.06, 0.01]} />
      </mesh>
      <group ref={flag} position={[0.25, 1.12, 0.1]}>
        <mesh material={toon(DARK)} position={[0, 0.22, 0]}>
          <boxGeometry args={[0.03, 0.44, 0.03]} />
        </mesh>
        <mesh material={toon(RED)} position={[0, 0.38, 0.09]}>
          <boxGeometry args={[0.03, 0.14, 0.18]} />
        </mesh>
      </group>
    </group>
  );
}

/** Education: a stack of books, and a graduation cap tossed in the air when the letter opens. */
function Graduation({ accent, anim }: P) {
  const cap = useRef<Group>(null);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    if (!cap.current || !a) return;
    // tossed on opening (a hop every few seconds while open), resting on the books otherwise
    const toss = a.k > 0.5 ? Math.max(0, Math.sin(((t * 0.8) % 2.5) * Math.PI / 1.2)) : 0;
    cap.current.position.y = 1.02 + a.k * 0.35 + toss * 0.6;
    cap.current.rotation.y = t * 0.6 + toss * 3;
    cap.current.rotation.x = toss * 0.5;
  });
  return (
    <group>
      <mesh material={toon(WOOD)} position={[0, 0.3, 0]}>
        <boxGeometry args={[0.7, 0.6, 0.55]} />
      </mesh>
      {[accent, '#3E7CB1', '#E9C46A'].map((c, i) => (
        <mesh key={c} material={toon(c)} position={[0.02 * (i - 1), 0.68 + i * 0.13, 0]} rotation={[0, (i - 1) * 0.25, 0]}>
          <boxGeometry args={[0.55 - i * 0.05, 0.12, 0.4]} />
        </mesh>
      ))}
      <group ref={cap} position={[0, 1.02, 0]}>
        <mesh material={toon(DARK)}>
          <cylinderGeometry args={[0.16, 0.18, 0.14, 12]} />
        </mesh>
        <mesh material={toon(DARK)} position={[0, 0.08, 0]}>
          <boxGeometry args={[0.52, 0.03, 0.52]} />
        </mesh>
        <mesh material={toon(GOLD)} position={[0.18, 0.0, 0.18]}>
          <boxGeometry args={[0.03, 0.18, 0.03]} />
        </mesh>
      </group>
    </group>
  );
}

/** Work: a desk with a monitor; code lines type themselves while the letter is open. */
function Desk({ accent, anim }: P) {
  const lines = useRef<(Mesh | null)[]>([]);
  const chair = useRef<Group>(null);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    lines.current.forEach((m, i) => {
      if (!m) return;
      const typing = a && a.k > 0.3 ? (Math.sin(t * 2.2 + i * 1.3) * 0.5 + 0.5) : 0.35;
      m.scale.x = 0.15 + typing * (0.55 + (i % 3) * 0.15);
      m.position.x = -0.24 + m.scale.x * 0.25;
    });
    if (chair.current) chair.current.rotation.y = Math.sin(t * 0.7) * 0.4;
  });
  return (
    <group>
      <mesh material={toon(WOOD)} position={[0, 0.78, 0]}>
        <boxGeometry args={[1.2, 0.06, 0.6]} />
      </mesh>
      {[-0.54, 0.54].map((x) =>
        [-0.24, 0.24].map((z) => (
          <mesh key={`${x}${z}`} material={toon(DARK)} position={[x, 0.38, z]}>
            <boxGeometry args={[0.05, 0.76, 0.05]} />
          </mesh>
        )),
      )}
      <mesh material={toon(DARK)} position={[0, 0.9, -0.08]}>
        <boxGeometry args={[0.08, 0.2, 0.08]} />
      </mesh>
      <mesh material={toon(DARK)} position={[0, 1.27, -0.08]}>
        <boxGeometry args={[0.66, 0.46, 0.05]} />
      </mesh>
      <mesh position={[0, 1.27, -0.05]}>
        <planeGeometry args={[0.6, 0.4]} />
        <meshBasicMaterial color="#1D2733" />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} ref={(m) => void (lines.current[i] = m)} position={[-0.1, 1.42 - i * 0.07, -0.045]}>
          <planeGeometry args={[0.5, 0.03]} />
          <meshBasicMaterial color={i % 2 ? SCREEN : accent} />
        </mesh>
      ))}
      <mesh material={toon(CREAM)} position={[0.42, 0.87, 0.1]}>
        <cylinderGeometry args={[0.05, 0.045, 0.12, 10]} />
      </mesh>
      <mesh material={toon('#D8D4CA')} position={[-0.05, 0.82, 0.14]}>
        <boxGeometry args={[0.44, 0.02, 0.14]} />
      </mesh>
      <group ref={chair} position={[0, 0, 0.62]}>
        <mesh material={toon(accent)} position={[0, 0.5, 0]}>
          <boxGeometry args={[0.42, 0.07, 0.42]} />
        </mesh>
        <mesh material={toon(accent)} position={[0, 0.8, 0.19]}>
          <boxGeometry args={[0.42, 0.5, 0.06]} />
        </mesh>
        <mesh material={toon(DARK)} position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.5, 6]} />
        </mesh>
      </group>
    </group>
  );
}

/** XR research: a floating VR headset with hologram rings that pulse while the letter is open. */
function Headset({ accent, anim }: P) {
  const hs = useRef<Group>(null);
  const rings = useRef<(Mesh | null)[]>([]);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    if (hs.current) {
      hs.current.position.y = 1.35 + Math.sin(t * 1.6) * 0.06 + (a?.k ?? 0) * 0.2;
      hs.current.rotation.y = Math.sin(t * 0.8) * 0.6;
    }
    rings.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 0.6 + i / 3) % 1;
      const on = a ? a.k : 0;
      m.scale.setScalar(0.4 + p * 1.1);
      m.position.y = 0.85 + p * 0.9;
      m.visible = on > 0.05;
      ((m.material as { opacity: number }).opacity = (1 - p) * 0.8 * on);
    });
  });
  return (
    <group>
      <mesh material={toon(DARK)} position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.3, 0.38, 0.8, 16]} />
      </mesh>
      <mesh material={toon(accent)} position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.05, 16]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => void (rings.current[i] = m)} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.32, 0.015, 6, 32]} />
          <meshBasicMaterial color={accent} transparent opacity={0} />
        </mesh>
      ))}
      <group ref={hs} position={[0, 1.35, 0]}>
        <mesh material={toon(CREAM)}>
          <boxGeometry args={[0.5, 0.26, 0.24]} />
        </mesh>
        <mesh position={[0, 0, 0.125]}>
          <planeGeometry args={[0.44, 0.2]} />
          <meshBasicMaterial color={accent} />
        </mesh>
        <mesh material={toon(DARK)} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.2]} scale={[1, 1.4, 1]}>
          <torusGeometry args={[0.24, 0.03, 6, 20, Math.PI]} />
        </mesh>
      </group>
    </group>
  );
}

/** Projects: a laptop on a crate whose lid opens and screen lights up. */
function Laptop({ accent, anim }: P) {
  const lid = useRef<Group>(null);
  const bars = useRef<(Mesh | null)[]>([]);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    const k = ease(a?.k ?? 0);
    if (lid.current) lid.current.rotation.x = -0.2 - k * 1.25;
    bars.current.forEach((m, i) => {
      if (!m) return;
      m.scale.y = k * (0.3 + (Math.sin(t * 3 + i) * 0.5 + 0.5) * 0.7);
      m.position.y = 0.02 + m.scale.y * 0.09;
    });
  });
  return (
    <group>
      <mesh material={toon(WOOD)} position={[0, 0.45, 0]}>
        <boxGeometry args={[0.9, 0.9, 0.7]} />
      </mesh>
      <mesh material={toon(DARK)} position={[0, 0.93, 0.08]}>
        <boxGeometry args={[0.7, 0.05, 0.46]} />
      </mesh>
      <group ref={lid} position={[0, 0.955, -0.15]}>
        <mesh material={toon(DARK)} position={[0, 0, 0.23]}>
          <boxGeometry args={[0.7, 0.03, 0.46]} />
        </mesh>
        <group position={[0, -0.02, 0.23]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <planeGeometry args={[0.62, 0.38]} />
            <meshBasicMaterial color="#1D2733" />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} ref={(m) => void (bars.current[i] = m)} position={[-0.2 + i * 0.1, 0, 0.005]}>
              <planeGeometry args={[0.06, 0.18]} />
              <meshBasicMaterial color={i % 2 ? SCREEN : accent} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/** Papers: an open book on a lectern whose pages turn, one per page of the letter. */
function Book({ accent, anim }: P) {
  const leaf = useRef<Group>(null);
  const last = useRef({ page: -1, t0: -9 });
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    if (!a || !leaf.current) return;
    if (a.k > 0.5 && a.page !== last.current.page) last.current = { page: a.page, t0: t };
    const p = Math.min(1, (t - last.current.t0) / 0.9);
    leaf.current.rotation.z = -ease(p) * Math.PI;
  });
  return (
    <group>
      <mesh material={toon(WOOD)} position={[0, 0.55, 0]}>
        <boxGeometry args={[0.14, 1.1, 0.14]} />
      </mesh>
      <mesh material={toon(WOOD)} position={[0, 1.12, 0]} rotation={[0.5, 0, 0]}>
        <boxGeometry args={[0.9, 0.05, 0.62]} />
      </mesh>
      <group position={[0, 1.2, 0.03]} rotation={[0.5, 0, 0]}>
        <mesh material={toon(accent)} position={[0, -0.02, 0]}>
          <boxGeometry args={[0.84, 0.04, 0.56]} />
        </mesh>
        <mesh material={toon(CREAM)} position={[-0.2, 0.02, 0]}>
          <boxGeometry args={[0.38, 0.04, 0.5]} />
        </mesh>
        <mesh material={toon(CREAM)} position={[0.2, 0.02, 0]}>
          <boxGeometry args={[0.38, 0.04, 0.5]} />
        </mesh>
        <group ref={leaf} position={[0, 0.05, 0]}>
          <mesh material={toon('#FFFDF5')} position={[0.19, 0, 0]}>
            <boxGeometry args={[0.38, 0.01, 0.5]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Wins: a podium with a golden trophy that rises and spins while the letter is open. */
function Trophy({ accent, anim }: P) {
  const cup = useRef<Group>(null);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    const k = ease(a?.k ?? 0);
    if (cup.current) {
      cup.current.position.y = 0.9 + k * 0.45 + Math.sin(t * 2) * 0.04 * k;
      cup.current.rotation.y = t * (0.4 + k * 1.6);
    }
  });
  return (
    <group>
      {[
        [0, 0.45, 0.55, accent],
        [-0.55, 0.3, 0.5, '#B9C3CB'],
        [0.55, 0.2, 0.5, '#D08C4B'],
      ].map(([x, h, w, c]) => (
        <mesh key={String(x)} material={toon(c as string)} position={[x as number, (h as number) / 2, 0]}>
          <boxGeometry args={[w as number, h as number, 0.5]} />
        </mesh>
      ))}
      <group ref={cup} position={[0, 0.9, 0]}>
        <mesh material={toon(GOLD)} position={[0, -0.36, 0]}>
          <boxGeometry args={[0.26, 0.08, 0.26]} />
        </mesh>
        <mesh material={toon(GOLD)} position={[0, -0.22, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 0.22, 8]} />
        </mesh>
        <mesh material={toon(GOLD)} position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.2, 0.09, 0.3, 14]} />
        </mesh>
        {[-1, 1].map((d) => (
          <mesh key={d} material={toon(GOLD)} position={[d * 0.21, 0.04, 0]} rotation={[0, 0, d * 0.2]}>
            <torusGeometry args={[0.07, 0.02, 6, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Leadership: a flag that runs up its pole and waves while the letter is open. */
function Flag({ accent, anim }: P) {
  const flag = useRef<Group>(null);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    const k = ease(a?.k ?? 0);
    if (flag.current) {
      flag.current.position.y = 1.0 + k * 1.25;
      flag.current.rotation.y = Math.sin(t * 3.2) * 0.25;
      flag.current.scale.x = 0.9 + Math.sin(t * 5) * 0.08;
    }
  });
  return (
    <group>
      <mesh material={toon(DARK)} position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.22, 0.26, 0.16, 12]} />
      </mesh>
      <mesh material={toon('#C9CED2')} position={[0, 1.25, 0]}>
        <cylinderGeometry args={[0.03, 0.035, 2.5, 8]} />
      </mesh>
      <mesh material={toon(GOLD)} position={[0, 2.52, 0]}>
        <sphereGeometry args={[0.06, 10, 8]} />
      </mesh>
      <group ref={flag} position={[0, 1.0, 0]}>
        <mesh material={toon(accent)} position={[0.32, 0, 0]}>
          <boxGeometry args={[0.6, 0.38, 0.02]} />
        </mesh>
        <mesh material={toon(CREAM)} position={[0.32, 0, 0.012]}>
          <circleGeometry args={[0.09, 5]} />
        </mesh>
      </group>
    </group>
  );
}

/** Skills: a toolbox whose lid pops open, a wrench and a hammer rising out of it. */
function Toolbox({ accent, anim }: P) {
  const lid = useRef<Group>(null);
  const tools = useRef<Group>(null);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    const k = ease(a?.k ?? 0);
    if (lid.current) lid.current.rotation.x = -k * 1.9;
    if (tools.current) {
      tools.current.position.y = 0.55 + k * 0.4;
      tools.current.rotation.y = Math.sin(t) * 0.4 * k;
    }
  });
  return (
    <group>
      <mesh material={toon(WOOD)} position={[0, 0.25, 0]}>
        <boxGeometry args={[0.9, 0.5, 0.5]} />
      </mesh>
      <mesh material={toon(accent)} position={[0, 0.72, 0]}>
        <boxGeometry args={[0.8, 0.36, 0.44]} />
      </mesh>
      <group ref={tools} position={[0, 0.55, 0]}>
        <mesh material={toon('#AEB7BE')} position={[-0.15, 0.3, 0]} rotation={[0, 0, 0.3]}>
          <boxGeometry args={[0.06, 0.5, 0.04]} />
        </mesh>
        <mesh material={toon('#AEB7BE')} position={[-0.22, 0.55, 0]} rotation={[0, 0, 0.3]}>
          <torusGeometry args={[0.07, 0.025, 6, 12, Math.PI * 1.5]} />
        </mesh>
        <mesh material={toon(WOOD)} position={[0.16, 0.3, 0]} rotation={[0, 0, -0.25]}>
          <boxGeometry args={[0.05, 0.5, 0.05]} />
        </mesh>
        <mesh material={toon(DARK)} position={[0.22, 0.55, 0]} rotation={[0, 0, -0.25]}>
          <boxGeometry args={[0.22, 0.08, 0.08]} />
        </mesh>
      </group>
      <group ref={lid} position={[0, 0.9, -0.22]}>
        <mesh material={toon(accent)} position={[0, 0.02, 0.22]}>
          <boxGeometry args={[0.82, 0.05, 0.46]} />
        </mesh>
        <mesh material={toon(DARK)} position={[0, 0.1, 0.22]}>
          <torusGeometry args={[0.1, 0.02, 6, 12, Math.PI]} />
        </mesh>
      </group>
    </group>
  );
}

/** Contact: a mailbox with a paper plane looping round it, flying off higher while open. */
function PaperPlane({ accent, anim }: P) {
  const plane = useRef<Group>(null);
  useFrame((st) => {
    const a = anim.current;
    const t = st.clock.elapsedTime;
    const k = ease(a?.k ?? 0);
    if (plane.current) {
      const r = 0.6 + k * 0.4;
      const ang = t * (0.9 + k);
      plane.current.position.set(Math.cos(ang) * r, 1.55 + k * 0.4 + Math.sin(t * 2) * 0.1, Math.sin(ang) * r);
      plane.current.rotation.set(0, -ang, Math.sin(t * 2) * 0.3);
    }
  });
  return (
    <group>
      <Mailbox accent={accent} anim={anim} />
      <group ref={plane}>
        <mesh material={toon(CREAM)} rotation={[0, 0, 0]}>
          <coneGeometry args={[0.1, 0.34, 3]} />
        </mesh>
      </group>
    </group>
  );
}

const BY_ZONE: Record<string, (p: P) => React.ReactNode> = {
  'hello-street': Mailbox,
  'campus-quad': Graduation,
  'broadcast-circuit': Desk,
  'page-yard': Desk,
  'xr-lab': Headset,
  'project-district': Laptop,
  'paper-hall': Book,
  'trophy-plaza': Trophy,
  'club-street': Flag,
  'toolbox-market': Toolbox,
  'lighthouse-point': PaperPlane,
};

/** The scene at a stop, chosen by its zone; null when the zone has none. */
export function StopProp({ zoneId, accent, anim }: { zoneId: string } & P) {
  const C = BY_ZONE[zoneId];
  return C ? <C accent={accent} anim={anim} /> : null;
}
