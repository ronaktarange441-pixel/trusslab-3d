/**
 * TrussScene — pure-Three.js CAD drafting viewport for the 3D twin-truss
 * bridge assembly. Everything (grid, deck, abutments, pin hinge, roller
 * bearing, gusset joints, dump truck, textures) is generated procedurally.
 */
import * as THREE from 'three';
import type { SolveResult, TrussPreset } from '../types';
import { attachOrbit } from './orbit';
import { makeTextSprite, makeWarningStripeTexture } from './procedural';

export const Z_FRONT = 1.4;
export const Z_REAR = -1.4;
const GROUND_Y = -1.5;
const TRUSS_RADIUS = 0.065;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

export interface TrussSceneProps {
  container: HTMLElement;
  preset: TrussPreset;
}

interface MemberPair {
  segA: THREE.Mesh;
  segB: THREE.Mesh;
}

export class TrussScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private readonly container: HTMLElement;
  private readonly orbit: ReturnType<typeof attachOrbit>;
  private readonly resizeObserver: ResizeObserver;

  private readonly geoms = new Set<THREE.BufferGeometry>();
  private readonly mats = new Set<THREE.Material>();
  private readonly textures = new Set<THREE.Texture>();

  private readonly joints: THREE.Mesh[] = [];
  private readonly frontMembers: MemberPair[] = [];
  private readonly rearMembers: MemberPair[] = [];
  private readonly zeroLabels: THREE.Sprite[] = [];
  private readonly ring: THREE.Mesh;
  private readonly loadArrows: THREE.ArrowHelper[] = [];
  private readonly reactionArrows: THREE.ArrowHelper[] = [];

  private readonly matTension = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    metalness: 0.45,
    roughness: 0.32,
  });
  private readonly matCompression = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.4,
    roughness: 0.35,
  });
  private readonly matBuckled = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.5,
    roughness: 0.28,
    emissive: new THREE.Color(0x9f1239),
    emissiveIntensity: 0.45,
  });
  private readonly matZero: THREE.MeshStandardMaterial;
  private readonly matJoint = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.6,
    roughness: 0.35,
  });
  private readonly matGusset = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.55,
    roughness: 0.35,
  });
  private readonly matDeck = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
    metalness: 0,
  });
  private readonly matConcrete = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.9,
    metalness: 0,
  });
  private readonly matSteel = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.75,
    roughness: 0.3,
  });
  private readonly matTire = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.92,
  });

  private truckGroup: THREE.Group | null = null;
  private readonly wheelGroups: THREE.Group[] = [];

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private rafId = 0;
  private disposed = false;

  private preset: TrussPreset;

  constructor(props: TrussSceneProps) {
    this.container = props.container;
    this.preset = props.preset;

    // Stripe texture used by zero-force members.
    const stripes = makeWarningStripeTexture();
    this.textures.add(stripes);
    this.matZero = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.3,
      roughness: 0.45,
      map: stripes,
    });

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'grab';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe2e8f0);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.038, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: new THREE.Color(0xb45309),
        emissiveIntensity: 0.35,
      }),
    );
    // Torus lies in the XY (truss) plane by default — no rotation needed.
    this.ring.visible = false;
    this.scene.add(this.ring);
    this.keepGeometry(this.ring.geometry);

    this.buildEnvironment();
    this.buildDeckAndSupports();
    this.buildTruss();
    this.buildTruck();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);

    const span = this.preset.span;
    this.orbit = attachOrbit(this.renderer.domElement, this.camera, {
      target: new THREE.Vector3(span / 2, 0.8, 0),
      radius: span * 2.1,
      minRadius: span * 0.9,
      maxRadius: span * 5.5,
      phi: 1.08,
      theta: 0.72,
    });

    this.resize();
    this.animate();
  }

  private keepGeometry(g: THREE.BufferGeometry): void {
    this.geoms.add(g);
  }

  private keepMaterial(m: THREE.Material | THREE.Material[]): void {
    if (Array.isArray(m)) {
      m.forEach((mm) => this.mats.add(mm));
    } else {
      this.mats.add(m);
    }
  }

  private buildEnvironment(): void {
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x94a3b8, 0.8);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(this.preset.span * 0.75, 9, this.preset.span * 0.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 60;
    key.shadow.bias = -0.0004;
    this.scene.add(key);
    this.scene.add(key.target);

    const fill = new THREE.DirectionalLight(0xffffff, 0.55);
    fill.position.set(-6, 5, -7);
    this.scene.add(fill);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0xe0e6ee, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(this.preset.span / 2, GROUND_Y, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.keepGeometry(floor.geometry);

    const grid = new THREE.GridHelper(40, 20, 0xc6d1de, 0xd3dbe6);
    grid.position.set(this.preset.span / 2, GROUND_Y + 0.005, 0);
    const gridMat = grid.material as THREE.LineBasicMaterial;
    gridMat.transparent = true;
    gridMat.opacity = 0.65;
    this.scene.add(grid);
  }

  private buildDeckAndSupports(): void {
    const span = this.preset.span;

    // Dark asphalt roadway deck (bridge presets only).
    if (this.preset.kind === 'bridge') {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(span + 0.7, 0.28, 2.6), this.matDeck);
      deck.position.set(span / 2, -0.14, 0);
      deck.receiveShadow = true;
      deck.castShadow = true;
      this.scene.add(deck);
      this.keepGeometry(deck.geometry);

      const centreline = new THREE.Mesh(
        new THREE.BoxGeometry(span + 0.2, 0.015, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }),
      );
      centreline.position.set(span / 2, -0.006, 0);
      this.scene.add(centreline);
      this.keepGeometry(centreline.geometry);
      this.keepMaterial(centreline.material);
    }

    const depth = this.preset.kind === 'bridge' ? 2.5 : 1.9;

    // Concrete bridge abutments under support A and support B.
    for (const x of [0, span]) {
      const abut = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.2, depth), this.matConcrete);
      abut.position.set(x, -0.6, 0);
      abut.castShadow = true;
      abut.receiveShadow = true;
      this.scene.add(abut);
      this.keepGeometry(abut.geometry);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, depth), this.matSteel);
      pad.position.set(x, -0.07, 0);
      this.scene.add(pad);
      this.keepGeometry(pad.geometry);
    }

    // Triangular pin hinge under support A.
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.2, 3), this.matSteel);
    hinge.rotation.set(Math.PI / 2, 0, Math.PI / 6);
    hinge.position.set(0, -0.5, 0);
    hinge.castShadow = true;
    this.scene.add(hinge);
    this.keepGeometry(hinge.geometry);

    const pinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.4, 16), this.matSteel);
    pinShaft.rotation.x = Math.PI / 2;
    pinShaft.position.set(0, -0.24, 0);
    pinShaft.castShadow = true;
    this.scene.add(pinShaft);
    this.keepGeometry(pinShaft.geometry);

    // Triangular roller bearing on steel cylinders under support B.
    const rollerBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 1.5), this.matSteel);
    rollerBase.position.set(span, -0.52, 0);
    this.scene.add(rollerBase);
    this.keepGeometry(rollerBase.geometry);

    const cyls = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 1.3, 16),
      this.matSteel,
    );
    cyls.rotation.x = Math.PI / 2;
    cyls.castShadow = true;
    for (const off of [-0.16, 0, 0.16]) {
      const roll = cyls.clone();
      roll.position.set(span + off, -0.33, 0);
      this.scene.add(roll);
    }
    this.keepGeometry(cyls.geometry);

    const rollerCap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 1.5), this.matSteel);
    rollerCap.position.set(span, -0.13, 0);
    this.scene.add(rollerCap);
    this.keepGeometry(rollerCap.geometry);
  }

  private buildTruss(): void {
    const preset = this.preset;

    const memberGeom = new THREE.CylinderGeometry(TRUSS_RADIUS, TRUSS_RADIUS, 1, 10);
    const gussetGeom = new THREE.CylinderGeometry(0.23, 0.25, 0.06, 8);
    const jointGeom = new THREE.SphereGeometry(0.16, 20, 16);
    this.keepGeometry(memberGeom);
    this.keepGeometry(gussetGeom);
    this.keepGeometry(jointGeom);

    // Gusset plates + spherical pin joints on both truss planes.
    for (const z of [Z_FRONT, Z_REAR]) {
      for (const node of preset.nodes) {
        const gusset = new THREE.Mesh(gussetGeom, this.matGusset);
        gusset.rotation.x = Math.PI / 2;
        gusset.position.set(node.x, node.y, z);
        gusset.castShadow = true;
        this.scene.add(gusset);

        const joint = new THREE.Mesh(jointGeom, this.matJoint);
        joint.position.set(node.x, node.y, z);
        joint.castShadow = true;
        joint.userData.nodeId = node.id;
        this.joints.push(joint);
        this.scene.add(joint);
      }
    }

    // Twin-truss members as two half segments each (midpoint kinking on buckle).
    const makeSeg = (): THREE.Mesh => {
      const seg = new THREE.Mesh(memberGeom, this.matTension);
      seg.castShadow = true;
      this.scene.add(seg);
      return seg;
    };

    for (const m of preset.members) {
      const a = preset.nodes[m.i];
      const b = preset.nodes[m.j];
      const front: MemberPair = { segA: makeSeg(), segB: makeSeg() };
      const rear: MemberPair = { segA: makeSeg(), segB: makeSeg() };
      this.frontMembers.push(front);
      this.rearMembers.push(rear);

      // "0 kN" tag sprite for potential zero-force members (front plane).
      const label = makeTextSprite('0 kN', { bg: '#d97706', fg: '#ffffff', fontSize: 42 });
      label.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.5, Z_FRONT + 0.55);
      label.visible = false;
      this.scene.add(label);
      this.zeroLabels.push(label);
      this.keepMaterial(label.material);
      if (label.material.map) this.textures.add(label.material.map);
    }

    // 3D load vectors (red) at every joint — updated by update().
    for (const node of preset.nodes) {
      const arrow = new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(node.x, node.y, Z_FRONT),
        1,
        0xdc2626,
        0.2,
        0.15,
      );
      arrow.visible = false;
      this.scene.add(arrow);
      this.loadArrows.push(arrow);
      this.keepGeometry(arrow.line.geometry as THREE.BufferGeometry);
    }

    // 3D reaction vectors (emerald) — RAx, RAy at A and RBy at B.
    const green = 0x059669;
    const mkReaction = (x: number, y: number): THREE.ArrowHelper => {
      const arrow = new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(x, y, Z_FRONT),
        1,
        green,
        0.2,
        0.16,
      );
      arrow.visible = false;
      this.scene.add(arrow);
      return arrow;
    };
    this.reactionArrows.push(mkReaction(0, 0));
    this.reactionArrows.push(mkReaction(0, 0));
    this.reactionArrows.push(mkReaction(preset.nodes[preset.nodes.length - 1].x, 0));
  }

  /** Procedural 3D dump truck — body, cab, dump bed and rolling wheels. */
  private buildTruck(): void {
    const group = new THREE.Group();

    const matBody = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.15,
      roughness: 0.45,
    });
    const matGlass = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.1,
      metalness: 0.2,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 0.95), this.matSteel);
    chassis.position.y = 0.38;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.8, 1.0), matBody);
    cab.position.set(0.82, 0.8, 0);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.92), matGlass);
    windshield.position.set(1.18, 0.96, 0);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 1.2), matBody);
    bed.position.set(-0.6, 0.82, 0);
    bed.rotation.z = 0.05;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 1.2), matBody);
    headboard.position.set(0.12, 0.86, 0);

    for (const wx of [-0.95, -0.52, -0.12, 0.28, 0.64]) {
      const wheelGroup = new THREE.Group();
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 16), this.matTire);
      wheel.rotation.x = Math.PI / 2;
      wheel.castShadow = true;
      wheelGroup.add(wheel);
      wheelGroup.position.set(wx, 0.22, 0);
      group.add(wheelGroup);
      this.wheelGroups.push(wheelGroup);
    }

    group.add(chassis, cab, windshield, bed, headboard);
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = true;
    });
    group.visible = false;
    this.scene.add(group);
    this.truckGroup = group;

    this.keepGeometry(chassis.geometry);
    this.keepGeometry(cab.geometry);
    this.keepGeometry(windshield.geometry);
    this.keepGeometry(bed.geometry);
    this.keepGeometry(headboard.geometry);
    this.keepMaterial(matBody);
    this.keepMaterial(matGlass);
    this.keepMaterial(this.matTire);
  }

  /** Drive / hide the truck, position it on the deck and spin its wheels. */
  setTruck(visible: boolean, x: number, dir: number): void {
    if (!this.truckGroup) return;
    this.truckGroup.visible = visible;
    if (!visible) return;
    this.truckGroup.position.set(x, 0, 0);
    this.truckGroup.rotation.y = dir < 0 ? Math.PI : 0;
    const spin = (x / 0.22) * (dir < 0 ? -1 : 1);
    this.wheelGroups.forEach((wg) => {
      wg.rotation.z = spin;
    });
  }

  private updateArrow(
    arrow: THREE.ArrowHelper,
    visible: boolean,
    dir: THREE.Vector3,
    mag: number,
    origin: THREE.Vector3,
  ): void {
    arrow.visible = visible;
    if (!visible) return;
    const len = THREE.MathUtils.clamp(mag * 0.022, 0.45, 2.2);
    arrow.setDirection(dir);
    arrow.setLength(len, 0.2, 0.16);
    arrow.position.copy(origin);
  }

  /** Refresh every dynamic piece of the scene from the latest solve result. */
  update(result: SolveResult, deflectionScale: number, selectedJoint: number): void {
    const scale = deflectionScale;
    const px = new Map<number, number>();
    const py = new Map<number, number>();
    for (const jr of result.nodes) {
      px.set(jr.id, jr.x + jr.ux * scale);
      py.set(jr.id, jr.y + jr.uy * scale);
    }

    // Member segments: deflected endpoints + midpoint kink when buckled.
    for (let k = 0; k < result.members.length; k++) {
      const m = result.members[k];
      const mat =
        m.isBuckled
          ? this.matBuckled
          : m.sign === 'T'
            ? this.matTension
            : m.sign === 'C'
              ? this.matCompression
              : this.matZero;

      this.placeMember(
        this.frontMembers[k],
        new THREE.Vector3(px.get(m.i)!, py.get(m.i)!, Z_FRONT),
        new THREE.Vector3(px.get(m.j)!, py.get(m.j)!, Z_FRONT),
        m.isBuckled,
        mat,
      );
      this.placeMember(
        this.rearMembers[k],
        new THREE.Vector3(px.get(m.i)!, py.get(m.i)!, Z_REAR),
        new THREE.Vector3(px.get(m.j)!, py.get(m.j)!, Z_REAR),
        m.isBuckled,
        mat,
      );

      const label = this.zeroLabels[k];
      if (label) {
        label.visible = m.sign === 'Z';
        if (m.sign === 'Z') {
          label.position.set(
            (px.get(m.i)! + px.get(m.j)!) / 2,
            (py.get(m.i)! + py.get(m.j)!) / 2 + 0.5,
            Z_FRONT + 0.55,
          );
        }
      }
    }

    // Joint spheres follow the scaled deflection field.
    for (const joint of this.joints) {
      const id = joint.userData.nodeId as number;
      joint.position.set(px.get(id)!, py.get(id)!, joint.position.z);
    }

    // Gold selection ring.
    if (selectedJoint >= 0 && px.has(selectedJoint)) {
      this.ring.visible = true;
      this.ring.position.set(px.get(selectedJoint)!, py.get(selectedJoint)!, Z_FRONT + 0.12);
    } else {
      this.ring.visible = false;
    }

    // Red 3D load vectors.
    for (const jr of result.nodes) {
      const arrow = this.loadArrows[jr.id];
      if (!arrow) continue;
      const mag = Math.hypot(jr.fx, jr.fy);
      if (mag < 0.05) {
        arrow.visible = false;
        continue;
      }
      const dir = new THREE.Vector3(jr.fx, jr.fy, 0).normalize();
      const origin = new THREE.Vector3(
        px.get(jr.id)!,
        py.get(jr.id)!,
        Z_FRONT,
      ).addScaledVector(dir, 0.55);
      this.updateArrow(arrow, true, dir, mag, origin);
    }

    // Emerald green reaction vectors: RAx, RAy at A and RBy at the roller.
    const a = result.nodes[0];
    if (Math.abs(a.rx) > 0.05) {
      const dir = new THREE.Vector3(Math.sign(a.rx), 0, 0);
      const origin = new THREE.Vector3(px.get(0)!, py.get(0)!, Z_FRONT).addScaledVector(
        dir,
        0.5,
      );
      this.updateArrow(this.reactionArrows[0], true, dir, Math.abs(a.rx), origin);
    } else {
      this.reactionArrows[0].visible = false;
    }
    if (Math.abs(a.ry) > 0.05) {
      const dir = new THREE.Vector3(0, Math.sign(a.ry), 0);
      const origin = new THREE.Vector3(px.get(0)!, py.get(0)!, Z_FRONT).addScaledVector(
        dir,
        0.5,
      );
      this.updateArrow(this.reactionArrows[1], true, dir, Math.abs(a.ry), origin);
    } else {
      this.reactionArrows[1].visible = false;
    }
    const roller = result.nodes.find((node) => node.support === 'roller');
    if (roller && Math.abs(roller.ry) > 0.05) {
      const dir = new THREE.Vector3(0, Math.sign(roller.ry), 0);
      const origin = new THREE.Vector3(px.get(roller.id)!, py.get(roller.id)!, Z_FRONT)
        .addScaledVector(dir, 0.5);
      this.updateArrow(this.reactionArrows[2], true, dir, Math.abs(roller.ry), origin);
    } else if (this.reactionArrows[2]) {
      this.reactionArrows[2].visible = false;
    }
  }

  private placeMember(
    pair: MemberPair,
    pi: THREE.Vector3,
    pj: THREE.Vector3,
    buckled: boolean,
    mat: THREE.Material,
  ): void {
    const d = pj.clone().sub(pi);
    const L = d.length();
    const mid = pi.clone().addScaledVector(d, 0.5);
    if (buckled) {
      let perp = new THREE.Vector3(-d.y, d.x, 0);
      if (perp.lengthSq() < 1e-12) perp = new THREE.Vector3(0, 1, 0);
      perp.normalize();
      mid.addScaledVector(perp, L * 0.09);
    }
    this.placeSeg(pair.segA, pi, mid, mat);
    this.placeSeg(pair.segB, mid, pj, mat);
  }

  private placeSeg(
    mesh: THREE.Mesh,
    pA: THREE.Vector3,
    pB: THREE.Vector3,
    mat: THREE.Material,
  ): void {
    const d = pB.clone().sub(pA);
    const len = d.length();
    if (len < 1e-9) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.copy(pA).addScaledVector(d, 0.5);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(Y_AXIS, d.normalize());
    mesh.material = mat;
  }

  /** Ray-cast a click/tap against the joint spheres; returns the node id. */
  selectJointAt(clientX: number, clientY: number): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.joints, false);
    if (hits.length === 0) return null;
    hits.sort((p, q) => p.distance - q.distance);
    return (hits[0].object.userData.nodeId as number) ?? null;
  }

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 2 || h < 2) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    this.renderer.render(this.scene, this.camera);
  };

  resetCamera(): void {
    const span = this.preset.span;
    this.orbit.reset(new THREE.Vector3(span / 2, 0.8, 0), span * 2.1);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.orbit.dispose();
    this.resizeObserver.disconnect();

    for (const g of this.geoms) g.dispose();
    for (const t of this.textures) t.dispose();
    for (const m of this.mats) {
      const anyM = m as THREE.Material & { dispose: () => void };
      anyM.dispose();
    }
    this.matTension.dispose();
    this.matCompression.dispose();
    this.matBuckled.dispose();
    this.matZero.dispose();
    this.matJoint.dispose();
    this.matGusset.dispose();
    this.matDeck.dispose();
    this.matConcrete.dispose();
    this.matSteel.dispose();
    this.matTire.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
