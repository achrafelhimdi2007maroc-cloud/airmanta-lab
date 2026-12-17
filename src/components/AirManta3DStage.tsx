import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BODY_SHAPES, SCENE_THEMES } from '../physics/presets';
import type { AirMantaDesign, AirMantaMetrics, BodyShapeId, SceneThemeId } from '../types/airmanta';

interface AirManta3DStageProps {
  design: AirMantaDesign;
  metrics: AirMantaMetrics;
  onChangeBodyShape: (shape: BodyShapeId) => void;
  onChangeSceneTheme: (theme: SceneThemeId) => void;
}

function heatColor(watts: number): THREE.Color {
  const t = Math.min(1, Math.max(0, watts / 8.0));
  const c = new THREE.Color();
  if (t < 0.35) {
    c.lerpColors(new THREE.Color('#2ba4cf'), new THREE.Color('#f4a623'), t / 0.35);
  } else {
    c.lerpColors(new THREE.Color('#f4a623'), new THREE.Color('#ff3318'), (t - 0.35) / 0.65);
  }
  return c;
}

function naca0011HalfThickness(u: number, chord: number, tRatio = 0.115): number {
  const x = Math.max(0, Math.min(1, u));
  const yt =
    5 *
    tRatio *
    (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
  return Math.max(0.0008, yt * chord);
}

/**
 * Builds the exact sculpted CATIA Festo Air_ray central manta body:
 * blunt rounded manta snout -> broad shoulder flanks -> smooth S-taper into circular tail cone,
 * with dorsal arch and smooth ventral transmission belly bulge.
 */
function buildSculptedMantaBody(
  bodyL: number,
  halfW: number,
  dorsalH: number,
  ventralH: number,
  hybridDomeBoost = 0
): { geometry: THREE.BufferGeometry; outlineLines: THREE.Vector3[][] } {
  const uSteps = 30;
  const tSteps = 32;

  const profileAt = (u: number) => {
    // Longitudinal X from nose (-0.48*L) to aft tail collar (+0.52*L)
    const x = (u - 0.48) * bodyL;

    // Half-width w(u): blunt manta nose, broad midsection, smooth inflected taper to circular cone
    let wFactor: number;
    if (u < 0.16) {
      const k = u / 0.16;
      wFactor = 0.38 + 0.62 * Math.sin((k * Math.PI) / 2);
      if (u === 0) wFactor = 0.04;
    } else if (u < 0.64) {
      const k = (u - 0.16) / 0.48;
      wFactor = 1.0 - 0.06 * k * k;
    } else {
      const k = (u - 0.64) / 0.36;
      // Smooth S-curve down to small circular tail-boom collar (r ~ 0.095*halfW)
      const sCurve = 0.5 * (1 + Math.cos(Math.PI * k));
      wFactor = 0.11 + 0.83 * Math.pow(sCurve, 1.35);
    }

    // Dorsal crown hTop(u)
    const dome = hybridDomeBoost * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 1.2);
    let hTopFactor: number;
    if (u < 0.14) {
      hTopFactor = Math.pow(u / 0.14, 0.55) * 0.72;
    } else if (u < 0.72) {
      const k = (u - 0.14) / 0.58;
      hTopFactor = 0.72 + 0.28 * Math.sin(k * Math.PI * 0.92);
    } else {
      const k = (u - 0.72) / 0.28;
      hTopFactor = 0.14 + 0.66 * Math.pow(1 - k, 1.6);
    }

    // Ventral belly hBot(u) with smooth under-belly nacelle bulge (like CATIA screenshot)
    const bellyBulge = 0.38 * Math.exp(-Math.pow((u - 0.56) / 0.22, 2));
    let hBotFactor: number;
    if (u < 0.14) {
      hBotFactor = Math.pow(u / 0.14, 0.6) * 0.55;
    } else if (u < 0.76) {
      hBotFactor = 0.55 + bellyBulge;
    } else {
      const k = (u - 0.76) / 0.24;
      hBotFactor = 0.14 + (0.55 + bellyBulge - 0.14) * Math.pow(1 - k, 1.5);
    }

    const w = Math.max(0.014, halfW * wFactor);
    const ht = Math.max(0.014, dorsalH * hTopFactor + dome);
    const hb = Math.max(0.014, ventralH * hBotFactor);
    // Slight vertical centering near tail cone
    const yCenter = u > 0.75 ? -0.008 * ((u - 0.75) / 0.25) : 0;
    return { x, w, ht, hb, yCenter };
  };

  const positions: number[] = [];
  const indices: number[] = [];

  const leftShoulder: THREE.Vector3[] = [];
  const rightShoulder: THREE.Vector3[] = [];
  const tailCollar: THREE.Vector3[] = [];

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const { x, w, ht, hb, yCenter } = profileAt(u);
    const isEnd = i === 0;
    for (let j = 0; j <= tSteps; j++) {
      const theta = (j / tSteps) * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      // Superellipse flattened manta cross-section becoming circular at aft tail cone
      const roundMix = u > 0.72 ? (u - 0.72) / 0.28 : 0;
      const expZ = 0.76 + 0.24 * roundMix;
      const expYTop = 0.74 + 0.26 * roundMix;
      const expYBot = 0.88 + 0.12 * roundMix;

      const z = isEnd ? 0 : w * Math.sign(ct) * Math.pow(Math.abs(ct), expZ);
      const y = isEnd
        ? yCenter
        : yCenter +
          (st >= 0
            ? ht * Math.pow(st, expYTop)
            : -hb * Math.pow(Math.abs(st), expYBot));

      positions.push(x, y, z);

      if (i === uSteps) {
        tailCollar.push(new THREE.Vector3(x, y, z));
      }
    }
    leftShoulder.push(new THREE.Vector3(x, yCenter + ht * 0.04, -w));
    rightShoulder.push(new THREE.Vector3(x, yCenter + ht * 0.04, w));
  }

  const ring = tSteps + 1;
  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < tSteps; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + (j + 1);
      const d = i * ring + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return {
    geometry,
    outlineLines: [leftShoulder, rightShoulder, tailCollar],
  };
}

/**
 * Builds a true 3D lofted swept NACA 0011 biomimetic manta pectoral wing
 * matching the user's CATIA V5 screenshot (swept convex leading edge, gracefully
 * concave scalloped trailing edge, and visible closed airfoil cross-section at wingtip).
 */
function buildSweptMantaWing(
  wingLen: number,
  bodyL: number,
  sign: 1 | -1,
  isThickP1: boolean
): { geometry: THREE.BufferGeometry; outlineLines: THREE.Vector3[][] } {
  const sSteps = 18;
  const cSteps = 16; // upper + lower chord stations around closed airfoil loop (2*cSteps)
  const loopPts = cSteps * 2;

  const wingStation = (s: number) => {
    const z = sign * s * wingLen;
    // Exact Festo Air_ray CATIA manta wing planform:
    // Root hugs entire body flank (-0.31*L to +0.34*L), leading edge sweeps back smoothly,
    // trailing edge curves concavely forward into a narrow airfoil wingtip.
    const xRootLE = -0.31 * bodyL;
    const xTipLE = -0.02 * bodyL;
    const xLE = xRootLE + (xTipLE - xRootLE) * Math.pow(s, 0.92);

    const xRootTE = 0.35 * bodyL;
    const tipChord = 0.082;
    const xTipTE = xTipLE + tipChord;
    // Graceful concave manta scallop along trailing edge: exact at s=0 (xRootTE) and s=1 (xTipTE)
    const scallop = Math.pow(1 - s, 2.05);
    const xTE = xTipTE + (xRootTE - xTipTE) * scallop;

    const chord = Math.max(tipChord, xTE - xLE);
    const tRatio = (isThickP1 ? 0.13 : 0.115) * (1 + 0.18 * s);
    return { z, xLE, xTE: xLE + chord, chord, tRatio };
  };

  const positions: number[] = [];
  const indices: number[] = [];

  const leCurve: THREE.Vector3[] = [];
  const teCurve: THREE.Vector3[] = [];
  const tipAirfoil: THREE.Vector3[] = [];
  const rootAirfoil: THREE.Vector3[] = [];

  for (let i = 0; i <= sSteps; i++) {
    const s = i / sSteps;
    const { z, xLE, chord, tRatio } = wingStation(s);

    leCurve.push(new THREE.Vector3(xLE, 0, z));
    teCurve.push(new THREE.Vector3(xLE + chord, 0, z));

    // Closed airfoil contour: 0..cSteps = upper surface (TE -> LE), cSteps..2*cSteps = lower surface (LE -> TE)
    for (let j = 0; j <= loopPts; j++) {
      const isUpper = j <= cSteps;
      const u = isUpper ? 1 - j / cSteps : (j - cSteps) / cSteps;
      // Cosine spacing for smooth leading edge curvature
      const uCos = 0.5 * (1 - Math.cos(u * Math.PI));
      const x = xLE + uCos * chord;
      const camber = 0.016 * chord * Math.sin(uCos * Math.PI);
      const halfT = naca0011HalfThickness(uCos, chord, tRatio);
      const y = camber + (isUpper ? halfT : -halfT);
      positions.push(x, y, z);

      if (i === sSteps) tipAirfoil.push(new THREE.Vector3(x, y, z));
      if (i === 0) rootAirfoil.push(new THREE.Vector3(x, y, z));
    }
  }

  const ring = loopPts + 1;
  for (let i = 0; i < sSteps; i++) {
    for (let j = 0; j < loopPts; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + (j + 1);
      const d = i * ring + (j + 1);
      if (sign > 0) {
        indices.push(a, b, d);
        indices.push(b, c, d);
      } else {
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
  }

  // Close Wingtip & Root Airfoil End Caps (so the crisp airfoil cross-section at wingtip is solid!)
  const addEndCap = (stationIdx: number, flip: boolean) => {
    const base = stationIdx * ring;
    const st = wingStation(stationIdx / sSteps);
    const centerIdx = positions.length / 3;
    positions.push(st.xLE + st.chord * 0.42, 0.008 * st.chord, st.z);
    for (let j = 0; j < loopPts; j++) {
      const p1 = base + j;
      const p2 = base + j + 1;
      if (flip) {
        indices.push(centerIdx, p2, p1);
      } else {
        indices.push(centerIdx, p1, p2);
      }
    }
  };
  addEndCap(sSteps, sign < 0);
  addEndCap(0, sign > 0);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return {
    geometry,
    outlineLines: [leCurve, teCurve, tipAirfoil, rootAirfoil],
  };
}

export function AirManta3DStage({
  design,
  metrics,
  onChangeBodyShape,
  onChangeSceneTheme,
}: AirManta3DStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [animateWings, setAnimateWings] = useState(true);
  const [thermalView, setThermalView] = useState(true);
  const [xrayMode, setXrayMode] = useState(false);

  const sceneTheme: SceneThemeId = design.env.sceneTheme ?? 'ciel';
  const themeSpec = SCENE_THEMES[sceneTheme];

  const designRef = useRef(design);
  const metricsRef = useRef(metrics);
  const animRef = useRef(animateWings);
  designRef.current = design;
  metricsRef.current = metrics;
  animRef.current = animateWings;

  // Elevated 3/4 view matching the user's CATIA Air_ray screenshot (full swept wings + manta body + cruciform tail framed cleanly!)
  const orbitRef = useRef({
    yaw: 0.72,
    pitch: 0.54,
    distance: 2.82,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const resetCamera = () => {
    orbitRef.current.yaw = 0.72;
    orbitRef.current.pitch = 0.54;
    orbitRef.current.distance = 2.82;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 860;
    const height = 475;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 40);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting tailored per scene theme (Ciel, Usine, Blueprint, Labo Thermique)
    if (sceneTheme === 'ciel') {
      scene.add(new THREE.HemisphereLight(0xd9f0ff, 0x8fb6d8, 1.05));
      const sunLight = new THREE.DirectionalLight(0xfff6dc, 1.55);
      sunLight.position.set(4.5, 7.0, 3.8);
      scene.add(sunLight);
      const fillLight = new THREE.DirectionalLight(0x9dd4ff, 0.55);
      fillLight.position.set(-4.0, 1.5, -3.5);
      scene.add(fillLight);
    } else if (sceneTheme === 'usine') {
      scene.add(new THREE.HemisphereLight(0xf2f6fa, 0x87929c, 1.0));
      const bayLight1 = new THREE.DirectionalLight(0xffffff, 1.35);
      bayLight1.position.set(2.5, 6.2, 2.8);
      scene.add(bayLight1);
      const bayLight2 = new THREE.DirectionalLight(0xdde8f2, 0.75);
      bayLight2.position.set(-3.5, 4.5, -2.5);
      scene.add(bayLight2);
    } else if (sceneTheme === 'labo_nuit') {
      scene.add(new THREE.AmbientLight(0x6b88ab, 0.7));
      const spotKey = new THREE.DirectionalLight(0xeef4ff, 1.15);
      spotKey.position.set(2.8, 5.4, 3.2);
      scene.add(spotKey);
      const rim = new THREE.DirectionalLight(0x4cb8ff, 0.65);
      rim.position.set(-3.5, 2.0, -3.2);
      scene.add(rim);
    } else {
      scene.add(new THREE.AmbientLight(0xdcf0e8, 0.95));
      const keyLight = new THREE.DirectionalLight(0xfff8ec, 1.35);
      keyLight.position.set(2.8, 5.4, 3.2);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x88d4e8, 0.65);
      rimLight.position.set(-3.5, 2.0, -3.2);
      scene.add(rimLight);
    }

    // 3D Environment Scenery (Ciel clouds, Usine Festo Hall, Blueprint grid, or Dark Thermal Lab)
    const cloudGroup = new THREE.Group();
    if (sceneTheme === 'ciel') {
      scene.add(cloudGroup);
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
        transparent: true,
        opacity: 0.88,
      });
      const cloudDefs: [number, number, number, number][] = [
        [-3.2, -1.35, -3.4, 1.25],
        [2.6, -1.55, -4.2, 1.45],
        [-0.6, -1.75, -5.5, 1.75],
        [4.2, -1.15, -1.6, 1.1],
        [-4.5, -1.05, 0.8, 1.2],
        [1.2, -1.65, 3.8, 1.3],
        [-2.8, 1.85, -6.4, 1.5],
        [3.6, 2.0, -6.8, 1.6],
      ];
      for (const [cx, cy, cz, sc] of cloudDefs) {
        const puff = new THREE.Group();
        const lobes: [number, number, number, number][] = [
          [0, 0, 0, 0.42],
          [0.36, -0.05, 0.08, 0.32],
          [-0.38, -0.06, -0.05, 0.34],
          [0.14, 0.14, -0.1, 0.28],
          [-0.14, 0.12, 0.12, 0.26],
        ];
        for (const [lx, ly, lz, lr] of lobes) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(lr * sc, 14, 12), cloudMat);
          m.scale.set(1.35, 0.62, 1.05);
          m.position.set(lx * sc, ly * sc, lz * sc);
          puff.add(m);
        }
        puff.position.set(cx, cy, cz);
        cloudGroup.add(puff);
      }

      // Faint horizon altitude reference grid under craft
      const skyGrid = new THREE.GridHelper(6.5, 16, 0xffffff, 0xd4ecff);
      skyGrid.position.y = -0.42;
      (skyGrid.material as THREE.Material).transparent = true;
      (skyGrid.material as THREE.Material).opacity = 0.22;
      scene.add(skyGrid);
    } else if (sceneTheme === 'usine') {
      // Modern Festo Industrial Factory Hall (epoxy concrete floor, yellow safety aisles, steel columns & roof trusses)
      const hallGroup = new THREE.Group();
      scene.add(hallGroup);

      const floorY = -0.58;
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 14),
        new THREE.MeshStandardMaterial({ color: 0xbfc7cd, roughness: 0.55, metalness: 0.08 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = floorY;
      hallGroup.add(floor);

      // Subtle tile grid on epoxy floor
      const floorGrid = new THREE.GridHelper(12, 24, 0x8e9aa4, 0xa8b3bc);
      floorGrid.position.y = floorY + 0.003;
      hallGroup.add(floorGrid);

      // Yellow industrial safety aisle stripes
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe3b325 });
      for (const sz of [-1.7, 1.7]) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 0.075), stripeMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(0, floorY + 0.006, sz);
        hallGroup.add(stripe);
      }
      // Central testing zone safety rectangle
      for (const sx of [-1.85, 1.85]) {
        const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 3.4), stripeMat);
        cross.rotation.x = -Math.PI / 2;
        cross.position.set(sx, floorY + 0.006, 0);
        hallGroup.add(cross);
      }

      // Steel structural columns & overhead roof trusses
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x566573, metalness: 0.55, roughness: 0.4 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xd4dce2, roughness: 0.85, side: THREE.DoubleSide });
      const skylightMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff });

      // Back & side factory walls (far enough to never clip camera)
      const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2), wallMat);
      backWall.position.set(0, floorY + 2.6, -5.2);
      hallGroup.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), wallMat);
      leftWall.rotation.y = Math.PI / 2;
      leftWall.position.set(-5.6, floorY + 2.6, 0);
      hallGroup.add(leftWall);

      // Industrial high windows along back wall
      const winMat = new THREE.MeshBasicMaterial({ color: 0xbfe0f7 });
      for (const wx of [-3.6, -1.2, 1.2, 3.6]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), winMat);
        win.position.set(wx, floorY + 3.25, -5.16);
        hallGroup.add(win);
      }

      // Columns & overhead roof beams
      for (const bx of [-4.2, -1.4, 1.4, 4.2]) {
        for (const bz of [-4.6, 4.6]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.5, 0.18), steelMat);
          col.position.set(bx, floorY + 2.25, bz);
          hallGroup.add(col);
        }
        // Overhead horizontal steel truss beam
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 9.4), steelMat);
        beam.position.set(bx, floorY + 4.35, 0);
        hallGroup.add(beam);
      }
      // Longitudinal roof purlins & bright industrial LED light strips
      for (const pz of [-2.4, 0, 2.4]) {
        const purlin = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 0.08), steelMat);
        purlin.position.set(0, floorY + 4.46, pz);
        hallGroup.add(purlin);
        const led = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.04, 0.24), skylightMat);
        led.position.set(0, floorY + 4.24, pz);
        hallGroup.add(led);
      }

      // Accent Festo-cyan industrial workbenches along the back bay
      const benchMat = new THREE.MeshStandardMaterial({ color: 0x1b7496, roughness: 0.5 });
      for (const tx of [-2.8, 2.8]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.52, 0.65), benchMat);
        bench.position.set(tx, floorY + 0.26, -4.2);
        hallGroup.add(bench);
      }
    } else if (sceneTheme === 'labo_nuit') {
      const darkGrid = new THREE.GridHelper(6.0, 24, 0x2f5480, 0x1a2f4a);
      darkGrid.position.y = -0.34;
      scene.add(darkGrid);
    } else {
      // Aerospace Cyan-Navy CAD Grid
      const grid = new THREE.GridHelper(6.0, 24, 0x2675a8, 0x153e5c);
      grid.position.y = -0.34;
      scene.add(grid);
    }

    const craftGroup = new THREE.Group();
    scene.add(craftGroup);

    const bodyShape: BodyShapeId = design.envelope.bodyShape ?? 'manta_catia_integrated';
    const isP1 = design.structure.prototypeBase === 'p1_catia';
    const isRigidP1Env = design.envelope.filmId === 'rigid_open_p1';

    const spanScale = design.structure.wingspanMm / 1500;
    const deltaTNorm = Math.min(1, metrics.steadyDeltaTK / 1.8);

    // Visual body dimensions keeping true CATIA manta proportions while responding smoothly to sliders
    const bodyL = 0.74 * Math.max(0.75, Math.min(1.22, design.envelope.lengthMm / (isRigidP1Env ? 620 : 1950)));
    const bodyHalfW =
      (bodyShape === 'hybrid_bionic_manta' ? 0.25 : 0.20) *
      Math.max(0.78, Math.min(1.22, design.envelope.widthMm / (isRigidP1Env ? 276 : 1300)));
    const dorsalH =
      (bodyShape === 'hybrid_bionic_manta' ? 0.165 : 0.105) *
      Math.max(0.75, Math.min(1.28, design.envelope.heightMm / (isRigidP1Env ? 176 : 490)));
    const ventralH = 0.088;

    const cadEdgeMat = new THREE.LineBasicMaterial({ color: 0x101c22, transparent: true, opacity: 0.78 });
    const zCbM =
      bodyShape === 'p2_lenticular_cabane' && !isRigidP1Env
        ? Math.max(0.24, design.envelope.cabaneHeightMm / 1000)
        : bodyShape === 'hybrid_bionic_manta'
          ? 0.095
          : 0.035;

    // 1. BODY / ENVELOPE GEOMETRY according to selected bodyShape
    if (bodyShape === 'manta_catia_integrated' || bodyShape === 'hybrid_bionic_manta') {
      const basePearl = isRigidP1Env
        ? new THREE.Color('#cfd8e8') // exact CATIA pale silver-lavender shading from screenshot
        : design.envelope.filmId.startsWith('mylar')
          ? new THREE.Color('#d6e5ee')
          : new THREE.Color('#dce8f0');

      const bodyColor =
        thermalView && deltaTNorm > 0.06 && !isRigidP1Env
          ? basePearl.clone().lerp(new THREE.Color('#ff8442'), deltaTNorm * 0.65)
          : basePearl;

      const { geometry: bodyGeo, outlineLines } = buildSculptedMantaBody(
        bodyL,
        bodyHalfW,
        dorsalH,
        ventralH,
        bodyShape === 'hybrid_bionic_manta' ? 0.095 : 0
      );

      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: bodyColor,
        roughness: isRigidP1Env ? 0.36 : 0.24,
        metalness: design.envelope.filmId.startsWith('mylar') ? 0.38 : 0.12,
        transparent: xrayMode || !isRigidP1Env,
        opacity: xrayMode ? 0.24 : isRigidP1Env ? 0.96 : 0.78,
        side: THREE.DoubleSide,
      });

      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      craftGroup.add(bodyMesh);

      for (const linePts of outlineLines) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
        craftGroup.add(new THREE.Line(lineGeo, cadEdgeMat));
      }
    } else {
      // p2_lenticular_cabane: Open-truss CFRP core frame + 4 cabane struts + 650.4 L translucent lenticular helium blimp
      const envLM = Math.max(0.85, (design.envelope.lengthMm / 1000) * 0.78);
      const envWM = Math.max(0.55, (design.envelope.widthMm / 1000) * 0.78);
      const envHM = Math.max(0.24, (design.envelope.heightMm / 1000) * 0.78);

      const frameMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.055, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0x262d32,
          roughness: 0.45,
          transparent: xrayMode,
          opacity: xrayMode ? 0.45 : 1,
        })
      );
      frameMesh.position.set(0, -0.015, 0);
      craftGroup.add(frameMesh);

      const envTint =
        thermalView && deltaTNorm > 0.08
          ? new THREE.Color('#eef7f4').lerp(new THREE.Color('#ff8844'), deltaTNorm * 0.7)
          : new THREE.Color(design.envelope.filmId.startsWith('mylar') ? '#d8e3ea' : '#eaf4f2');

      const envGeo = new THREE.SphereGeometry(0.5, 36, 22);
      envGeo.scale(envLM, envHM, envWM);
      const envMat = new THREE.MeshPhysicalMaterial({
        color: envTint,
        roughness: 0.22,
        metalness: design.envelope.filmId.startsWith('mylar') ? 0.45 : 0.06,
        transparent: true,
        opacity: xrayMode ? 0.18 : 0.38,
        side: THREE.DoubleSide,
      });
      const envMesh = new THREE.Mesh(envGeo, envMat);
      envMesh.position.set(0, zCbM, 0);
      craftGroup.add(envMesh);

      const seamPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        seamPts.push(new THREE.Vector3(Math.cos(a) * (envLM / 2), zCbM, Math.sin(a) * (envWM / 2)));
      }
      craftGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(seamPts),
          new THREE.LineBasicMaterial({ color: metrics.reliefValveOpened ? 0xff4422 : 0x7fd8c2 })
        )
      );

      // 4 Hollow CFRP Cabane Struts
      const strutMat = new THREE.MeshStandardMaterial({ color: 0x1b2126, roughness: 0.4 });
      const envBellyY = Math.max(0.06, zCbM - envHM / 2 + 0.015);
      for (const sx of [-0.14, 0.14]) {
        for (const sz of [-0.048, 0.048]) {
          const hStrut = Math.max(0.06, envBellyY - 0.01);
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, hStrut, 8), strutMat);
          strut.position.set(sx, 0.01 + hStrut / 2, sz);
          craftGroup.add(strut);
        }
      }
    }

    // 2. TRUE 3D LOFTED SWEPT NACA 0011 MANTA WINGS (used on ALL shapes for unified biomimetic fidelity!)
    const wingRootOffsetZ =
      bodyShape === 'p2_lenticular_cabane' ? 0.072 : bodyHalfW * 0.82;
    const wingLen = Math.max(0.45, 0.78 * spanScale);

    const leftWingGroup = new THREE.Group();
    leftWingGroup.position.set(0, 0.004, -wingRootOffsetZ);
    craftGroup.add(leftWingGroup);

    const rightWingGroup = new THREE.Group();
    rightWingGroup.position.set(0, 0.004, wingRootOffsetZ);
    craftGroup.add(rightWingGroup);

    const wingMat = new THREE.MeshPhysicalMaterial({
      color: isRigidP1Env ? 0xd2dbee : 0xe0ecea,
      roughness: 0.34,
      metalness: 0.08,
      transparent: xrayMode || !isRigidP1Env,
      opacity: xrayMode ? 0.32 : isRigidP1Env ? 0.96 : 0.88,
      side: THREE.DoubleSide,
    });

    const addLoftedWing = (group: THREE.Group, sign: 1 | -1) => {
      const { geometry, outlineLines } = buildSweptMantaWing(wingLen, bodyL, sign, isP1);
      group.add(new THREE.Mesh(geometry, wingMat));
      for (const pts of outlineLines) {
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cadEdgeMat));
      }

      // Internal carbon spar visible in X-Ray mode
      if (xrayMode) {
        const spar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.0045, wingLen * 0.94, 8),
          new THREE.MeshStandardMaterial({ color: 0x15181b })
        );
        spar.rotation.x = Math.PI / 2;
        spar.rotation.y = sign * -0.34;
        spar.position.set(0.01, 0, sign * wingLen * 0.45);
        group.add(spar);
      }
    };

    addLoftedWing(leftWingGroup, -1);
    addLoftedWing(rightWingGroup, 1);

    // 3. SLENDER TAIL BOOM & CRISP CRUCIFORM TAIL (exact CATIA geometry)
    const boomStart = bodyShape === 'p2_lenticular_cabane' ? 0.21 : bodyL * 0.48;
    const boomLen = 0.44;
    const tailBoom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0075, 0.0075, boomLen, 10),
      new THREE.MeshStandardMaterial({ color: 0xd0d8e4, metalness: 0.35, roughness: 0.35 })
    );
    tailBoom.rotation.z = Math.PI / 2;
    tailBoom.position.set(boomStart + boomLen / 2, -0.008, 0);
    craftGroup.add(tailBoom);

    const hasActiveTail = design.convertir.tailActuators !== 'none';
    const tailColor =
      isRigidP1Env && !hasActiveTail ? 0xcfd8e8 : hasActiveTail ? 0xea5b15 : 0xc8d2de;
    const tailMat = new THREE.MeshStandardMaterial({
      color: tailColor,
      roughness: 0.42,
      metalness: 0.1,
    });

    const tailCenterX = boomStart + boomLen - 0.11;
    const horizGeo = new THREE.BoxGeometry(0.21, 0.006, 0.29);
    const horizMesh = new THREE.Mesh(horizGeo, tailMat);
    horizMesh.position.set(tailCenterX, -0.008, 0);
    horizMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(horizGeo), cadEdgeMat));
    craftGroup.add(horizMesh);

    const vertGeo = new THREE.BoxGeometry(0.20, 0.115, 0.006);
    const vertMesh = new THREE.Mesh(vertGeo, tailMat);
    vertMesh.position.set(tailCenterX, 0.05, 0);
    vertMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(vertGeo), cadEdgeMat));
    craftGroup.add(vertMesh);

    // 4. THE 4 POWERED BLOCKS (inside body / frame, thermal color-coded)
    const blockSpecs = [
      { idx: 0, pos: [-0.15, -0.015, 0], size: [0.068, 0.026, 0.044] }, // Bloc 1: Alimenter
      { idx: 1, pos: [-0.07, -0.032, 0], size: [0.056, 0.018, 0.046] }, // Bloc 2: Distribuer
      { idx: 2, pos: [0.11, -0.042, 0], size: [0.056, 0.036, 0.04] },   // Bloc 3: Convertir
      { idx: 3, pos: [0.02, -0.044, 0], size: [0.105, 0.032, 0.052] },  // Bloc 4: Transmettre
    ];
    for (const bs of blockSpecs) {
      const blkMetric = metrics.blocks[bs.idx];
      if (blkMetric.massG <= 0.1) continue;
      const col = thermalView
        ? heatColor(blkMetric.jouleLossW)
        : new THREE.Color(bs.idx === 0 ? '#f0a500' : bs.idx === 1 ? '#29a8d8' : bs.idx === 2 ? '#ea5b15' : '#8aa29e');
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(bs.size[0], bs.size[1], bs.size[2]),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: thermalView ? col : new THREE.Color(0x000000),
          emissiveIntensity: thermalView ? Math.min(0.85, 0.15 + blkMetric.jouleLossW * 0.15) : 0,
          roughness: 0.35,
        })
      );
      mesh.position.set(bs.pos[0], bs.pos[1], bs.pos[2]);
      craftGroup.add(mesh);
    }

    // 5. CB (Cyan) & CG (Orange) Markers + Pendulum Arm
    const cbY = zCbM;
    const cgY = bodyShape === 'p2_lenticular_cabane' ? metrics.cgZMm / 1000 : -0.032;
    const cgX = Math.max(-0.18, Math.min(0.18, (metrics.cgXMm - 300) / 1000));

    const cbSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x38d9ff })
    );
    cbSphere.position.set(0, cbY, 0);
    craftGroup.add(cbSphere);

    const cgSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xff6b22 })
    );
    cgSphere.position.set(cgX, cgY, 0);
    craftGroup.add(cgSphere);

    const armLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, cbY, 0), new THREE.Vector3(cgX, cgY, 0)]),
      new THREE.LineDashedMaterial({ color: 0xffe4a0, dashSize: 0.025, gapSize: 0.018 })
    );
    armLine.computeLineDistances();
    craftGroup.add(armLine);

    // 6. Thermal Convection Plume Particles (4 blocks -> Helium envelope)
    const plumeCount = thermalView && metrics.totalJouleLossW > 0.05 ? 36 : 0;
    const plumePositions = new Float32Array(plumeCount * 3);
    const plumePhases = new Float32Array(plumeCount);
    const maxPlumeY = bodyShape === 'p2_lenticular_cabane' ? Math.max(0.2, zCbM - 0.12) : dorsalH + 0.08;
    for (let i = 0; i < plumeCount; i++) {
      plumePhases[i] = Math.random();
      plumePositions[i * 3] = (Math.random() - 0.5) * 0.34;
      plumePositions[i * 3 + 1] = -0.02 + plumePhases[i] * maxPlumeY;
      plumePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
    }
    const plumeGeo = new THREE.BufferGeometry();
    plumeGeo.setAttribute('position', new THREE.BufferAttribute(plumePositions, 3));
    const plumePoints = new THREE.Points(
      plumeGeo,
      new THREE.PointsMaterial({
        color: heatColor(metrics.heatToEnvelopeW),
        size: 0.028,
        transparent: true,
        opacity: Math.min(0.95, 0.28 + metrics.heatToEnvelopeW * 0.09),
      })
    );
    if (plumeCount > 0) craftGroup.add(plumePoints);

    // Orbit Controls
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.yaw -= dx * 0.008;
      orbitRef.current.pitch = Math.max(-0.45, Math.min(1.25, orbitRef.current.pitch + dy * 0.007));
    };
    const onPointerUp = () => {
      orbitRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.distance = Math.max(1.25, Math.min(5.2, orbitRef.current.distance + e.deltaY * 0.002));
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener('resize', onResize);

    // Render Loop
    let rafId = 0;
    const clock = new THREE.Clock();
    const renderFrame = () => {
      rafId = requestAnimationFrame(renderFrame);
      const t = clock.getElapsedTime();
      const d = designRef.current;
      const m = metricsRef.current;

      const { yaw, pitch, distance } = orbitRef.current;
      const targetY = bodyShape === 'p2_lenticular_cabane' ? zCbM * 0.45 : 0.02;
      camera.position.set(
        0.08 + Math.cos(pitch) * Math.sin(yaw) * distance,
        targetY + Math.sin(pitch) * distance,
        Math.cos(pitch) * Math.cos(yaw) * distance
      );
      camera.lookAt(0.08, targetY, 0);

      if (animRef.current && m.hasMotor) {
        const freq = Math.max(0.4, d.convertir.flapFreqHz);
        const amp = (d.transmettre.flapAmplitudeDeg * Math.PI) / 180;
        const phase = t * freq * Math.PI * 2 * 0.45;
        const theta = Math.sin(phase) * amp;
        const twist = Math.sin(phase + (d.transmettre.phaseLagDeg * Math.PI) / 180) * 0.14;
        leftWingGroup.rotation.x = -theta;
        rightWingGroup.rotation.x = theta;
        leftWingGroup.rotation.z = twist;
        rightWingGroup.rotation.z = twist;
        craftGroup.position.y = Math.sin(phase) * 0.012;
      } else {
        leftWingGroup.rotation.x = 0;
        rightWingGroup.rotation.x = 0;
        leftWingGroup.rotation.z = 0;
        rightWingGroup.rotation.z = 0;
        craftGroup.position.y = m.netBuoyancyG >= 0 ? Math.sin(t * 1.2) * 0.01 : -0.12;
      }

      if (plumeCount > 0) {
        const posArr = plumeGeo.attributes.position.array as Float32Array;
        const speed = 0.25 + Math.min(0.8, m.heatToEnvelopeW * 0.06);
        for (let i = 0; i < plumeCount; i++) {
          plumePhases[i] = (plumePhases[i] + 0.008 * speed) % 1;
          posArr[i * 3 + 1] = -0.02 + plumePhases[i] * maxPlumeY;
        }
        plumeGeo.attributes.position.needsUpdate = true;
      }

      // Gentle drift of 3D clouds in Ciel mode
      if (sceneTheme === 'ciel' && cloudGroup.children.length > 0) {
        cloudGroup.position.x = Math.sin(t * 0.08) * 0.65;
      }

      renderer.render(scene, camera);
    };
    renderFrame();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [design, metrics, thermalView, xrayMode, sceneTheme]);

  return (
    <div
      className="stage-card"
      style={{
        background: themeSpec.stageBackground,
      }}
    >
      <div className="stage-header-overlay">
        <div className="stage-title-block">
          <h1>{design.name}</h1>
          <p>
            <span style={{ color: '#0091dc', fontWeight: 700 }}>● CB</span> ({metrics.cbXMm.toFixed(0)},{' '}
            {metrics.cbZMm.toFixed(0)} mm) &nbsp;·&nbsp;
            <span style={{ color: '#e84e1b', fontWeight: 700 }}>● CG</span> ({metrics.cgXMm.toFixed(0)},{' '}
            {metrics.cgZMm.toFixed(0)} mm) &nbsp;·&nbsp;
            Forme : <strong>{BODY_SHAPES[design.envelope.bodyShape ?? 'manta_catia_integrated'].shortLabel}</strong>
            &nbsp;·&nbsp;Décor : <strong>{themeSpec.shortLabel}</strong>
          </p>
        </div>

        <div className="stage-hero-metric">
          <div className={`hero-val ${metrics.netBuoyancyG < 0 ? 'bad' : ''}`}>
            {metrics.netBuoyancyG >= 0 ? '+' : ''}
            {metrics.netBuoyancyG.toFixed(1)} g
          </div>
          <div className="hero-sub">
            {metrics.effectiveSealedVolumeL.toFixed(1)} L He · Joule {metrics.totalJouleLossW.toFixed(2)} W · ΔP{' '}
            {metrics.peakOverpressurePa.toFixed(0)} Pa
          </div>
        </div>
      </div>

      <div ref={mountRef} style={{ width: '100%', height: 475, cursor: 'grab', flex: 1 }} />

      <div className="stage-bottom-bar">
        <div className="stage-controls-left">
          {/* Quick 3D Body Shape Selector */}
          {(Object.keys(BODY_SHAPES) as BodyShapeId[]).map((shapeId) => (
            <button
              key={shapeId}
              type="button"
              className={`stage-chip-btn ${design.envelope.bodyShape === shapeId ? 'active' : ''}`}
              onClick={() => onChangeBodyShape(shapeId)}
              title={BODY_SHAPES[shapeId].description}
            >
              {BODY_SHAPES[shapeId].shortLabel}
            </button>
          ))}
          <span style={{ color: themeSpec.isLight ? 'rgba(15,30,40,0.45)' : 'rgba(255,255,255,0.28)', alignSelf: 'center' }}>|</span>
          {/* Quick 3D Background / Environment Theme Selector (Ciel, Usine, Blueprint, Labo) */}
          {(Object.keys(SCENE_THEMES) as SceneThemeId[]).map((tid) => (
            <button
              key={tid}
              type="button"
              className={`stage-chip-btn ${sceneTheme === tid ? 'active' : ''}`}
              onClick={() => onChangeSceneTheme(tid)}
              title={SCENE_THEMES[tid].description}
            >
              {SCENE_THEMES[tid].shortLabel}
            </button>
          ))}
          <span style={{ color: themeSpec.isLight ? 'rgba(15,30,40,0.45)' : 'rgba(255,255,255,0.28)', alignSelf: 'center' }}>|</span>
          <button
            type="button"
            className={`stage-chip-btn ${animateWings ? 'active' : ''}`}
            onClick={() => setAnimateWings((v) => !v)}
          >
            Battement
          </button>
          <button
            type="button"
            className={`stage-chip-btn ${thermalView ? 'thermal-active' : ''}`}
            onClick={() => setThermalView((v) => !v)}
          >
            Thermique 4 Blocs
          </button>
          <button
            type="button"
            className={`stage-chip-btn ${xrayMode ? 'active' : ''}`}
            onClick={() => setXrayMode((v) => !v)}
          >
            Rayons X
          </button>
          <button type="button" className="stage-chip-btn" onClick={resetCamera}>
            Reset vue
          </button>
        </div>

        <div className="stage-hint">Glisser pour pivoter · Molette pour zoomer</div>
      </div>
    </div>
  );
}
