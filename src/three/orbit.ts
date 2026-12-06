/**
 * Zero-dependency spherical orbit controls for the TrussLab 3D viewport.
 * Mouse drag orbits, scroll wheel zooms, and two-finger touch pinch-zooms —
 * all implemented with raw pointer events on the renderer's canvas.
 */
import type { PerspectiveCamera, Vector3 } from 'three';
import { Spherical, Vector3 as V3 } from 'three';

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export interface OrbitHandle {
  /** Re-apply camera position/orientation from the internal spherical state. */
  apply(): void;
  /** Recentre the orbit target and rescale the radius. */
  reset(target: Vector3, radius: number): void;
  dispose(): void;
}

export interface AttachOrbitOptions {
  target: Vector3;
  radius: number;
  phi: number;
  theta: number;
  minRadius: number;
  maxRadius: number;
}

export function attachOrbit(
  dom: HTMLElement,
  camera: PerspectiveCamera,
  opts: AttachOrbitOptions,
): OrbitHandle {
  const target = opts.target.clone();
  const state = { radius: opts.radius, phi: opts.phi, theta: opts.theta };

  const apply = (): void => {
    const sph = new Spherical(state.radius, state.phi, state.theta);
    camera.position.copy(target).add(new V3().setFromSpherical(sph));
    camera.lookAt(target);
  };
  apply();

  const pointers = new Map<number, { x: number; y: number }>();
  let pinchDistance = 0;

  const onPointerDown = (e: PointerEvent): void => {
    dom.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId)!;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);

    if (pointers.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      state.theta -= dx * 0.0085;
      state.phi = clamp(state.phi - dy * 0.0085, 0.12, Math.PI - 0.12);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0 && dist > 0) {
        state.radius = clamp(
          state.radius * (pinchDistance / dist),
          opts.minRadius,
          opts.maxRadius,
        );
      }
      pinchDistance = dist;
    }
    apply();
  };

  const releasePointer = (e: PointerEvent): void => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDistance = 0;
  };

  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0012);
    state.radius = clamp(state.radius * factor, opts.minRadius, opts.maxRadius);
    apply();
  };

  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', releasePointer);
  dom.addEventListener('pointercancel', releasePointer);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    apply,
    reset(newTarget, newRadius) {
      target.copy(newTarget);
      state.radius = newRadius;
      apply();
    },
    dispose() {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', releasePointer);
      dom.removeEventListener('pointercancel', releasePointer);
      dom.removeEventListener('wheel', onWheel);
    },
  };
}
