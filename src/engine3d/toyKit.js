// ============================================================
// Link's Awakening (Switch) 3D Toy Kit
// - Reuses the sculpted Blender hero (public/models/hero.glb) with the exact
//   two-link IK gait & sword-swing pose from prototypes/godot-toy-village/scripts/courtyard_hero.gd
// - Provides glossy beveled toy buildings, trees (with canopy-occlusion fade),
//   NPCs, rune pedestals, sealed gates, portals, slimes, and bosses.
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { assetUrl } from '../assets/urls.js';
import { TOY_COLORS, toyMat } from './palette.js';
import { getVfxTexture } from './vfx3d.js';

// ---------- Shared unit geometries (low draw/memory footprint) ----------
const GEO = {
  sphere: new THREE.SphereGeometry(1, 20, 16),
  sphereLow: new THREE.SphereGeometry(1, 14, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cone: new THREE.ConeGeometry(1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
  octa: new THREE.OctahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.14, 10, 28),
  ring: new THREE.RingGeometry(0.65, 1.0, 28),
};

function castReceive(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

// ============================================================
// 1. Hero GLB Loader + Articulated Rig (ported from courtyard_hero.gd)
// ============================================================
let _heroTemplate = null;
let _heroLoadPromise = null;

export function preloadHeroModel() {
  if (_heroLoadPromise) return _heroLoadPromise;
  const loader = new GLTFLoader();
  _heroLoadPromise = new Promise((resolve) => {
    loader.load(
      assetUrl('models/hero.glb'),
      (gltf) => {
        const root = gltf.scene;
        root.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) {
              // Preserve Blender clay colors & enhance Switch toy sheen gently
              obj.material = obj.material.clone();
              if ('roughness' in obj.material) {
                obj.material.roughness = Math.min(0.65, Math.max(0.28, obj.material.roughness ?? 0.48));
              }
            }
          }
        });
        // Normalize feet to y = 0 and scale hero to ~1.28 diorama tiles tall (Switch Link's Awakening chunky proportion)
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const targetH = 1.28;
        const s = size.y > 0.01 ? targetH / size.y : 1;
        root.scale.setScalar(s);
        root.position.set(0, -box.min.y * s, 0);
        _heroTemplate = root;
        resolve(root);
      },
      undefined,
      (err) => {
        console.warn('[3D] hero.glb load failed, using procedural toy knight fallback', err);
        resolve(null);
      },
    );
  });
  return _heroLoadPromise;
}

function createFallbackHeroMesh() {
  const g = new THREE.Group();
  // Cute toy knight fallback
  const body = new THREE.Group();
  body.name = 'Body';
  body.position.set(0, 0.36, 0);
  g.add(body);

  const torso = castReceive(new THREE.Mesh(GEO.cyl, toyMat(TOY_COLORS.heroBlue, { roughness: 0.45 })));
  torso.scale.set(0.24, 0.34, 0.20);
  body.add(torso);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.36, 0);
  const helm = castReceive(new THREE.Mesh(GEO.sphere, toyMat(TOY_COLORS.heroEnamel, { roughness: 0.25 })));
  helm.scale.set(0.29, 0.27, 0.29);
  head.add(helm);
  const crest = castReceive(new THREE.Mesh(GEO.cone, toyMat(TOY_COLORS.heroGold, { roughness: 0.22, metalness: 0.35 })));
  crest.scale.set(0.09, 0.18, 0.09);
  crest.position.set(0, 0.29, 0.03);
  head.add(crest);
  const visor = new THREE.Mesh(GEO.box, toyMat(0x232635, { roughness: 0.3 }));
  visor.scale.set(0.28, 0.08, 0.06);
  visor.position.set(0, 0.0, 0.26);
  head.add(visor);
  body.add(head);

  const cape = new THREE.Group();
  cape.name = 'Cape';
  cape.position.set(0, 0.14, -0.18);
  const capeMesh = castReceive(new THREE.Mesh(GEO.box, toyMat(TOY_COLORS.heroBlue, { roughness: 0.5 })));
  capeMesh.scale.set(0.36, 0.42, 0.05);
  capeMesh.position.set(0, -0.18, -0.02);
  cape.add(capeMesh);
  body.add(cape);

  return g;
}

const STRIDE_DISTANCE = 1.42;
const CONTACT_FRACTION = 0.58;
const HALF_STEP = 0.26;
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const fposmod = (a, b) => ((a % b) + b) % b;
const contactDepth = (fp) => HALF_STEP + (-HALF_STEP - HALF_STEP) * (fp / CONTACT_FRACTION);

export function instantiateHero() {
  const container = new THREE.Group();
  const model = _heroTemplate ? cloneSkeleton(_heroTemplate) : createFallbackHeroMesh();
  container.add(model);

  // Soft contact shadow disc under hero's feet
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1e2620, transparent: true, opacity: 0.28, depthWrite: false });
  const shadow = new THREE.Mesh(GEO.sphereLow, shadowMat);
  shadow.scale.set(0.34, 0.01, 0.30);
  shadow.position.set(0, 0.015, 0);
  container.add(shadow);

  // Try to bind Blender courtyard-hero.glb rig nodes (identical names to courtyard_hero.gd)
  const find = (root, name) => root.getObjectByName(name) || null;
  const body = find(model, 'Body');
  const head = find(model, 'Head');
  const cape = find(model, 'Cape');
  const rig = {
    hasFullIK: false,
    body, head, cape,
    arms: [], elbows: [], legs: [], knees: [], feet: [],
    armRest: [], elbowRest: [], legRest: [], kneeRest: [], footRest: [],
    bodyRest: body ? body.position.clone() : new THREE.Vector3(),
    headRest: head ? head.rotation.clone() : new THREE.Euler(),
    capeRest: cape ? cape.rotation.clone() : new THREE.Euler(),
    phase: 0,
    strideWeight: 0,
    seconds: 0,
    tintMeshes: [],
  };
  model.traverse((o) => {
    if (o.isMesh && o.material) {
      o.material = o.material.clone();
      rig.tintMeshes.push({ mesh: o, origEmissive: o.material.emissive?.clone() || new THREE.Color(0) });
    }
  });
  if (body && head && cape) {
    let ok = true;
    for (const side of ['L', 'R']) {
      const arm = find(body, `Arm${side}`);
      const elbow = find(body, `Elbow${side}`);
      const leg = find(body, `Leg${side}`);
      const knee = find(body, `Knee${side}`);
      const foot = find(body, `Foot${side}`);
      if (!(arm && elbow && leg && knee && foot)) { ok = false; break; }
      rig.arms.push(arm); rig.elbows.push(elbow);
      rig.legs.push(leg); rig.knees.push(knee); rig.feet.push(foot);
      rig.armRest.push(arm.rotation.clone());
      rig.elbowRest.push(elbow.rotation.clone());
      rig.legRest.push(leg.rotation.clone());
      rig.kneeRest.push(knee.rotation.clone());
      rig.footRest.push(foot.rotation.clone());
    }
    rig.hasFullIK = ok;
  }

  return { group: container, model, rig, shadow };
}

export function animateHeroRig(rig, travel, dt, swingRemaining) {
  rig.seconds += dt;
  if (travel > 0.0004) rig.phase = fposmod(rig.phase + travel / STRIDE_DISTANCE, 1.0);
  const strength = Math.max(0, Math.min(1, dt > 0 ? travel / (dt * 2.5) : 0));
  const stepRate = dt * 8.5;
  rig.strideWeight = rig.strideWeight < strength
    ? Math.min(strength, rig.strideWeight + stepRate)
    : Math.max(strength, rig.strideWeight - stepRate);

  if (!rig.hasFullIK) {
    if (rig.body) {
      rig.body.position.y = rig.bodyRest.y + Math.abs(Math.sin(rig.phase * Math.PI * 2)) * 0.05 * rig.strideWeight;
    }
    return;
  }

  const turn = Math.PI * 2 * rig.phase;
  let bob = (-0.033 + 0.026 * (1.0 - Math.cos(turn * 2.0))) * rig.strideWeight;
  for (let side = 0; side < 2; side++) {
    const fp = fposmod(rig.phase + 0.5 * side, 1.0);
    if (fp <= CONTACT_FRACTION) {
      const depth = contactDepth(fp) * rig.strideWeight;
      const reach = -rig.knees[side].position.y - rig.feet[side].position.y;
      bob = Math.min(bob, Math.sqrt(Math.max(0, reach * reach - depth * depth)) - reach);
    }
  }
  rig.body.position.y = rig.bodyRest.y + bob;
  rig.head.rotation.set(
    rig.headRest.x + 0.025 * Math.sin(turn * 2.0) * rig.strideWeight,
    rig.headRest.y,
    rig.headRest.z + 0.036 * Math.sin(turn) * rig.strideWeight,
  );
  rig.cape.rotation.set(
    rig.capeRest.x + 0.17 * rig.strideWeight,
    rig.capeRest.y + 0.08 * Math.sin(turn) * rig.strideWeight + 0.022 * Math.sin(rig.seconds * 2.7),
    rig.capeRest.z + 0.05 * Math.cos(turn) * rig.strideWeight,
  );

  for (let side = 0; side < 2; side++) {
    const fp = fposmod(rig.phase + 0.5 * side, 1.0);
    let depth = 0, lift = 0, pitch = 0;
    if (fp < CONTACT_FRACTION) {
      depth = contactDepth(fp);
    } else {
      const rec = (fp - CONTACT_FRACTION) / (1.0 - CONTACT_FRACTION);
      depth = -HALF_STEP + (HALF_STEP * 2) * smoothstep(0, 1, rec);
      lift = 0.16 * Math.sin(rec * Math.PI);
      pitch = 0.29 * Math.sin(rec * Math.PI * 2);
    }
    const upper = -rig.knees[side].position.y;
    const lower = -rig.feet[side].position.y;
    const fwd = depth * rig.strideWeight;
    const down = upper + lower + bob - lift * rig.strideWeight;
    const len = Math.min(Math.hypot(fwd, down), upper + lower - 0.0001);
    const cosBend = Math.max(-1, Math.min(1, (len * len - upper * upper - lower * lower) / (2 * upper * lower)));
    const bend = Math.acos(cosBend);
    const hip = Math.atan2(-fwd, down) - Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend));

    rig.legs[side].rotation.set(rig.legRest[side].x + hip, rig.legRest[side].y, rig.legRest[side].z);
    rig.knees[side].rotation.set(rig.kneeRest[side].x + bend, rig.kneeRest[side].y, rig.kneeRest[side].z);
    rig.feet[side].rotation.set(rig.footRest[side].x + pitch * rig.strideWeight - hip - bend, rig.footRest[side].y, rig.footRest[side].z);

    const armSwing = Math.cos(Math.PI * 2 * (fp - 0.04)) * rig.strideWeight;
    const armScale = side === 0 ? 1.0 : 0.66;
    rig.arms[side].rotation.set(
      rig.armRest[side].x + armSwing * 0.42 * armScale,
      rig.armRest[side].y + 0.03 * Math.sin(turn),
      rig.armRest[side].z,
    );
    rig.elbows[side].rotation.set(
      rig.elbowRest[side].x - rig.strideWeight * 0.10 - Math.max(0, -armSwing) * 0.28 * armScale,
      rig.elbowRest[side].y,
      rig.elbowRest[side].z,
    );
  }

  if (swingRemaining > 0) {
    const arc = (1.0 - Math.min(1, swingRemaining / 0.28)) * Math.PI;
    rig.arms[0].rotation.x -= 1.15 * Math.sin(arc);
    rig.arms[0].rotation.y += 0.8 * Math.sin(arc * 2.0);
    rig.arms[0].rotation.z += 0.35 * Math.sin(arc);
    rig.elbows[0].rotation.x -= 0.42 * Math.sin(arc);
  }
}

export function createSwordSlash() {
  const geo = new THREE.PlaneGeometry(2.35, 2.35);
  const mat = new THREE.MeshBasicMaterial({
    map: getVfxTexture('gold_sweep.png'),
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.64, 0.62);
  mesh.renderOrder = 11;
  mesh.visible = false;
  return mesh;
}

// ============================================================
// 2. Toy Cottage / Castle (Link's Awakening Cobalt-Blue Ceramic Roof)
// ============================================================
export function createToyCottage(roofColor = TOY_COLORS.roofBlue) {
  const g = new THREE.Group();
  const wallMat = toyMat(TOY_COLORS.houseWall, { roughness: 0.62 });
  const woodMat = toyMat(TOY_COLORS.houseWood, { roughness: 0.55 });
  const stoneMat = toyMat(TOY_COLORS.houseStone, { roughness: 0.68 });
  const roofMat = toyMat(roofColor, { roughness: 0.28, metalness: 0.06 });
  const roofDarkMat = toyMat(new THREE.Color(roofColor).multiplyScalar(0.84), { roughness: 0.30, metalness: 0.06 });
  const winGlow = toyMat(TOY_COLORS.windowGlow, { roughness: 0.2, emissive: 0xffc857, emissiveIntensity: 0.55 });

  // Stone foundation plinth
  const base = castReceive(new THREE.Mesh(GEO.box, stoneMat));
  base.scale.set(3.4, 0.38, 2.5);
  base.position.set(0, 0.19, 0);
  g.add(base);

  // Cream stucco walls
  const walls = castReceive(new THREE.Mesh(GEO.box, wallMat));
  walls.scale.set(3.15, 1.35, 2.25);
  walls.position.set(0, 1.02, 0);
  g.add(walls);

  // Corner timber posts & horizontal eaves beam
  for (const sx of [-1.56, 1.56]) {
    for (const sz of [-1.1, 1.1]) {
      const post = castReceive(new THREE.Mesh(GEO.box, woodMat));
      post.scale.set(0.18, 1.42, 0.18);
      post.position.set(sx, 1.05, sz);
      g.add(post);
    }
  }
  const eave = castReceive(new THREE.Mesh(GEO.box, woodMat));
  eave.scale.set(3.38, 0.15, 2.46);
  eave.position.set(0, 1.72, 0);
  g.add(eave);

  // Rounded scalloped pitched roof (ceramic barrel-tile columns + courses, matching cottage-study!)
  const roofGroup = new THREE.Group();
  roofGroup.position.set(0, 1.78, 0);
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    const ry = t * 1.14;
    const rz = 1.24 * (1 - t * 0.88);
    const slabMat = r % 2 === 0 ? roofMat : roofDarkMat;
    for (const side of [-1, 1]) {
      const course = castReceive(new THREE.Mesh(GEO.box, slabMat));
      course.scale.set(3.56, 0.24, 0.40);
      course.position.set(0, ry + 0.08, side * rz);
      course.rotation.x = side * 0.68;
      roofGroup.add(course);
    }
  }
  // Vertical ceramic tile ribs across front & back roof slopes
  for (let c = -4; c <= 4; c++) {
    const rx = c * 0.38;
    for (const side of [-1, 1]) {
      const rib = castReceive(new THREE.Mesh(GEO.cyl, roofDarkMat));
      rib.scale.set(0.055, 1.68, 0.055);
      rib.position.set(rx, 0.68, side * 0.68);
      rib.rotation.x = side * -0.88;
      roofGroup.add(rib);
    }
  }
  // Rounded ridge cap
  const ridge = castReceive(new THREE.Mesh(GEO.cyl, roofMat));
  ridge.rotation.z = Math.PI / 2;
  ridge.scale.set(0.22, 3.64, 0.22);
  ridge.position.set(0, 1.28, 0);
  roofGroup.add(ridge);

  // Cute front pitched gable dormer with wooden-framed glowing window
  const dormerWall = castReceive(new THREE.Mesh(GEO.box, wallMat));
  dormerWall.scale.set(0.84, 0.56, 0.68);
  dormerWall.position.set(0.42, 0.56, 0.86);
  roofGroup.add(dormerWall);
  const dormerFrame = castReceive(new THREE.Mesh(GEO.box, woodMat));
  dormerFrame.scale.set(0.56, 0.42, 0.09);
  dormerFrame.position.set(0.42, 0.54, 1.19);
  roofGroup.add(dormerFrame);
  const dormerWin = new THREE.Mesh(GEO.box, winGlow);
  dormerWin.scale.set(0.42, 0.28, 0.11);
  dormerWin.position.set(0.42, 0.54, 1.20);
  roofGroup.add(dormerWin);
  for (const s of [-1, 1]) {
    const slope = castReceive(new THREE.Mesh(GEO.box, roofMat));
    slope.scale.set(0.58, 0.14, 0.90);
    slope.position.set(0.42 + s * 0.27, 0.94, 0.86);
    slope.rotation.z = -s * 0.62;
    roofGroup.add(slope);
  }
  const dRidge = castReceive(new THREE.Mesh(GEO.cyl, roofDarkMat));
  dRidge.rotation.x = Math.PI / 2;
  dRidge.scale.set(0.09, 0.92, 0.09);
  dRidge.position.set(0.42, 1.09, 0.86);
  roofGroup.add(dRidge);

  // Stone chimney
  const chimney = castReceive(new THREE.Mesh(GEO.box, stoneMat));
  chimney.scale.set(0.52, 0.85, 0.52);
  chimney.position.set(-0.92, 1.18, -0.35);
  roofGroup.add(chimney);
  const chimCap = castReceive(new THREE.Mesh(GEO.box, wallMat));
  chimCap.scale.set(0.64, 0.14, 0.64);
  chimCap.position.set(-0.92, 1.62, -0.35);
  roofGroup.add(chimCap);
  g.add(roofGroup);

  // Front wooden arched door & stone steps
  const doorFrame = castReceive(new THREE.Mesh(GEO.box, woodMat));
  doorFrame.scale.set(0.86, 1.15, 0.16);
  doorFrame.position.set(0.32, 0.86, 1.12);
  g.add(doorFrame);
  const door = castReceive(new THREE.Mesh(GEO.box, toyMat(TOY_COLORS.houseWood - 0x100800, { roughness: 0.45 })));
  door.scale.set(0.66, 0.98, 0.18);
  door.position.set(0.32, 0.82, 1.15);
  g.add(door);
  const knob = new THREE.Mesh(GEO.sphereLow, toyMat(TOY_COLORS.doorGold, { roughness: 0.2, metalness: 0.5 }));
  knob.scale.setScalar(0.06);
  knob.position.set(0.52, 0.78, 1.25);
  g.add(knob);

  for (let s = 0; s < 2; s++) {
    const step = castReceive(new THREE.Mesh(GEO.box, stoneMat));
    step.scale.set(1.06 + s * 0.18, 0.16, 0.34);
    step.position.set(0.32, 0.24 - s * 0.14, 1.32 + s * 0.26);
    g.add(step);
  }

  // Front-left glowing framed window
  const wFrame = castReceive(new THREE.Mesh(GEO.box, woodMat));
  wFrame.scale.set(0.82, 0.62, 0.14);
  wFrame.position.set(-0.78, 0.96, 1.13);
  g.add(wFrame);
  const wPane = new THREE.Mesh(GEO.box, winGlow);
  wPane.scale.set(0.64, 0.44, 0.16);
  wPane.position.set(-0.78, 0.96, 1.15);
  g.add(wPane);

  return g;
}

// ============================================================
// 3. Toy Tree (Layered Spherical Foliage + Canopy Fade Support)
// ============================================================
export function createToyTree(biome, seed = 0) {
  const g = new THREE.Group();
  const trunkMat = toyMat(TOY_COLORS.treeTrunk, { roughness: 0.62 });
  const topMat = toyMat(biome.treeTop ?? TOY_COLORS.treeCrownHigh, { roughness: 0.46, transparent: true, opacity: 1 });
  const midMat = toyMat(biome.treeMid ?? TOY_COLORS.treeCrownMid, { roughness: 0.48, transparent: true, opacity: 1 });
  const lowMat = toyMat(biome.treeLow ?? TOY_COLORS.treeCrownShadow, { roughness: 0.52, transparent: true, opacity: 1 });

  // Tapered toy trunk
  const trunk = castReceive(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 0.95, 10), trunkMat));
  trunk.position.y = 0.46;
  g.add(trunk);

  // Flared toy roots
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + (seed % 7) * 0.3;
    const root = castReceive(new THREE.Mesh(GEO.sphereLow, trunkMat));
    root.scale.set(0.22, 0.13, 0.14);
    root.position.set(Math.cos(ang) * 0.28, 0.08, Math.sin(ang) * 0.28);
    root.rotation.y = -ang;
    g.add(root);
  }

  // Multi-lobe rounded Switch-style canopy
  const canopy = new THREE.Group();
  const scaleVar = 0.88 + ((seed * 17) % 10) * 0.026;
  const lobes = [
    { pos: [0, 1.10, 0], rad: 0.54, mat: lowMat },
    { pos: [-0.42, 1.24, 0.22], rad: 0.44, mat: midMat },
    { pos: [0.42, 1.22, 0.18], rad: 0.45, mat: midMat },
    { pos: [0.05, 1.26, -0.38], rad: 0.46, mat: midMat },
    { pos: [-0.24, 1.56, -0.05], rad: 0.43, mat: topMat },
    { pos: [0.22, 1.54, 0.12], rad: 0.41, mat: topMat },
    { pos: [0, 1.72, 0], rad: 0.40, mat: topMat },
  ];
  const canopyMats = [topMat, midMat, lowMat];
  for (const l of lobes) {
    const m = castReceive(new THREE.Mesh(GEO.sphere, l.mat));
    m.position.set(l.pos[0], l.pos[1], l.pos[2]);
    m.scale.setScalar(l.rad * scaleVar);
    canopy.add(m);
  }
  canopy.rotation.y = (seed % 11) * 0.55;
  g.add(canopy);
  g.userData.canopyMats = canopyMats;
  return g;
}

// ============================================================
// 4. Toy Elder NPC & Guiding Stone Tablet
// ============================================================
export function createToyElder() {
  const g = new THREE.Group();
  const robeMat = toyMat(0xf5ecd6, { roughness: 0.45 });
  const trimMat = toyMat(TOY_COLORS.heroBlue, { roughness: 0.40 });
  const skinMat = toyMat(0xf8cfad, { roughness: 0.48 });
  const beardMat = toyMat(0xffffff, { roughness: 0.55 });
  const staffMat = toyMat(TOY_COLORS.houseWood, { roughness: 0.5 });
  const orbMat = toyMat(0x52c8ff, { roughness: 0.15, emissive: 0x3ba8ff, emissiveIntensity: 0.9 });

  const robe = castReceive(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.72, 14), robeMat));
  robe.position.y = 0.36;
  g.add(robe);
  const sash = castReceive(new THREE.Mesh(GEO.cyl, trimMat));
  sash.scale.set(0.24, 0.12, 0.24);
  sash.position.y = 0.50;
  g.add(sash);

  const head = castReceive(new THREE.Mesh(GEO.sphere, skinMat));
  head.scale.setScalar(0.24);
  head.position.y = 0.84;
  g.add(head);

  const beard = castReceive(new THREE.Mesh(GEO.cone, beardMat));
  beard.scale.set(0.20, 0.30, 0.16);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.64, 0.15);
  g.add(beard);

  // Wizard hat
  const brim = castReceive(new THREE.Mesh(GEO.cyl, trimMat));
  brim.scale.set(0.34, 0.05, 0.34);
  brim.position.y = 1.00;
  g.add(brim);
  const hat = castReceive(new THREE.Mesh(GEO.cone, trimMat));
  hat.scale.set(0.22, 0.42, 0.22);
  hat.position.set(0, 1.22, -0.02);
  hat.rotation.x = -0.14;
  g.add(hat);

  // Staff + glowing sapphire orb
  const staff = castReceive(new THREE.Mesh(GEO.cyl, staffMat));
  staff.scale.set(0.035, 0.95, 0.035);
  staff.position.set(0.36, 0.50, 0.12);
  g.add(staff);
  const orb = new THREE.Mesh(GEO.sphereLow, orbMat);
  orb.scale.setScalar(0.11);
  orb.position.set(0.36, 1.02, 0.12);
  g.add(orb);
  g.userData.orb = orb;
  return g;
}

export function createToyTablet() {
  const g = new THREE.Group();
  const stoneMat = toyMat(0x8c97a8, { roughness: 0.62 });
  const baseMat = toyMat(0x6d7787, { roughness: 0.68 });
  const glowMat = toyMat(TOY_COLORS.portalCyan, { roughness: 0.2, emissive: TOY_COLORS.portalCyan, emissiveIntensity: 0.85 });

  const plinth = castReceive(new THREE.Mesh(GEO.box, baseMat));
  plinth.scale.set(0.86, 0.22, 0.58);
  plinth.position.y = 0.11;
  g.add(plinth);
  const slab = castReceive(new THREE.Mesh(GEO.box, stoneMat));
  slab.scale.set(0.68, 0.92, 0.30);
  slab.position.y = 0.66;
  g.add(slab);
  const cap = castReceive(new THREE.Mesh(GEO.cyl, stoneMat));
  cap.rotation.z = Math.PI / 2;
  cap.scale.set(0.16, 0.68, 0.16);
  cap.position.y = 1.12;
  g.add(cap);

  for (let i = 0; i < 3; i++) {
    const line = new THREE.Mesh(GEO.box, glowMat);
    line.scale.set(0.42 - i * 0.06, 0.055, 0.04);
    line.position.set(0, 0.88 - i * 0.16, 0.16);
    g.add(line);
  }
  return g;
}

// ============================================================
// 5. Toy Rune Pedestal (Shard / Heal / Boss)
// ============================================================
export function createToyRune(kind = 'shard') {
  const g = new THREE.Group();
  const color = kind === 'boss' ? TOY_COLORS.runeBoss : kind === 'heal' ? TOY_COLORS.runeHeal : TOY_COLORS.runeShard;
  const stoneMat = toyMat(TOY_COLORS.runeStone, { roughness: 0.58 });
  const crystalMat = toyMat(color, { roughness: 0.18, metalness: 0.15, emissive: color, emissiveIntensity: 0.72 });
  const ringMat = new THREE.MeshBasicMaterial({
    map: getVfxTexture('gold_ring.png'),
    color,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const base = castReceive(new THREE.Mesh(GEO.cyl, stoneMat));
  base.scale.set(0.42, 0.24, 0.42);
  base.position.y = 0.12;
  g.add(base);
  const col = castReceive(new THREE.Mesh(GEO.cyl, stoneMat));
  col.scale.set(0.28, 0.36, 0.28);
  col.position.y = 0.38;
  g.add(col);

  const crystal = castReceive(new THREE.Mesh(GEO.octa, crystalMat));
  crystal.scale.set(0.26, 0.38, 0.26);
  crystal.position.y = 0.96;
  g.add(crystal);

  const aura = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), ringMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.04;
  aura.renderOrder = 5;
  g.add(aura);

  const sparkMat = new THREE.MeshBasicMaterial({
    map: getVfxTexture('star_sparks.png'),
    color,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkle = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), sparkMat);
  sparkle.rotation.x = -0.68;
  sparkle.position.y = 1.02;
  sparkle.renderOrder = 7;
  g.add(sparkle);

  g.userData.crystal = crystal;
  g.userData.aura = aura;
  g.userData.sparkle = sparkle;
  g.userData.crystalMat = crystalMat;
  g.userData.ringMat = ringMat;
  g.userData.setSolved = (solved) => {
    if (solved) {
      crystalMat.color.setHex(0x6e7582);
      crystalMat.emissive.setHex(0x000000);
      crystalMat.emissiveIntensity = 0;
      aura.visible = false;
      sparkle.visible = false;
    } else {
      crystalMat.color.setHex(color);
      crystalMat.emissive.setHex(color);
      crystalMat.emissiveIntensity = 0.72;
      aura.visible = true;
      sparkle.visible = true;
    }
  };
  return g;
}

// ============================================================
// 6. Toy Sealed Gate & Swirling Portal
// ============================================================
export function createToyGate(isOpen = false) {
  const g = new THREE.Group();
  const stoneMat = toyMat(0x8b94a6, { roughness: 0.62 });
  const doorMat = toyMat(TOY_COLORS.doorBlue, { roughness: 0.38 });
  const goldMat = toyMat(TOY_COLORS.doorGold, { roughness: 0.25, metalness: 0.4 });
  const sealMat = toyMat(TOY_COLORS.portalCyan, { roughness: 0.2, emissive: TOY_COLORS.portalCyan, emissiveIntensity: 0.95 });

  // Twin chunky pillars + arch lintel
  for (const sx of [-0.95, 0.95]) {
    const p = castReceive(new THREE.Mesh(GEO.box, stoneMat));
    p.scale.set(0.46, 1.68, 0.56);
    p.position.set(sx, 0.84, 0);
    g.add(p);
  }
  const lintel = castReceive(new THREE.Mesh(GEO.box, stoneMat));
  lintel.scale.set(2.45, 0.42, 0.64);
  lintel.position.set(0, 1.72, 0);
  g.add(lintel);

  // Double door leaves
  const leftLeaf = new THREE.Group();
  leftLeaf.position.set(-0.72, 0, 0);
  const lMesh = castReceive(new THREE.Mesh(GEO.box, doorMat));
  lMesh.scale.set(0.70, 1.48, 0.18);
  lMesh.position.set(0.35, 0.74, 0);
  leftLeaf.add(lMesh);
  g.add(leftLeaf);

  const rightLeaf = new THREE.Group();
  rightLeaf.position.set(0.72, 0, 0);
  const rMesh = castReceive(new THREE.Mesh(GEO.box, doorMat));
  rMesh.scale.set(0.70, 1.48, 0.18);
  rMesh.position.set(-0.35, 0.74, 0);
  rightLeaf.add(rMesh);
  g.add(rightLeaf);

  const seal = new THREE.Mesh(GEO.octa, sealMat);
  seal.scale.set(0.24, 0.28, 0.14);
  seal.position.set(0, 0.84, 0.18);
  g.add(seal);

  const trim = new THREE.Mesh(GEO.box, goldMat);
  trim.scale.set(0.14, 0.14, 0.22);
  trim.position.set(0, 1.72, 0.28);
  g.add(trim);

  const setOpen = (open) => {
    leftLeaf.rotation.y = open ? -1.4 : 0;
    rightLeaf.rotation.y = open ? 1.4 : 0;
    seal.visible = !open;
  };
  setOpen(isOpen);
  g.userData.setOpen = setOpen;
  g.userData.seal = seal;
  return g;
}

export function createToyPortal(locked = false) {
  const g = new THREE.Group();
  const stoneMat = toyMat(0x959fb0, { roughness: 0.56 });
  const goldMat = toyMat(TOY_COLORS.doorGold, { roughness: 0.24, metalness: 0.45 });
  const ringMat = toyMat(TOY_COLORS.portalCyan, { roughness: 0.18, emissive: TOY_COLORS.portalCyan, emissiveIntensity: 0.95 });

  const arch = castReceive(new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.16, 12, 24, Math.PI), stoneMat));
  arch.position.set(0, 0.72, 0);
  g.add(arch);
  const keystone = castReceive(new THREE.Mesh(GEO.octa, goldMat));
  keystone.scale.set(0.18, 0.22, 0.16);
  keystone.position.set(0, 1.50, 0.08);
  g.add(keystone);
  for (const sx of [-0.78, 0.78]) {
    const col = castReceive(new THREE.Mesh(GEO.cyl, stoneMat));
    col.scale.set(0.18, 0.74, 0.18);
    col.position.set(sx, 0.37, 0);
    g.add(col);
  }
  const swirl = new THREE.Mesh(GEO.torus, ringMat);
  swirl.scale.setScalar(0.56);
  swirl.position.set(0, 0.76, 0);
  g.add(swirl);

  const vortexMat = new THREE.MeshBasicMaterial({
    map: getVfxTexture('portal_vortex.png'),
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const core = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.22), vortexMat);
  core.position.set(0, 0.76, 0.03);
  core.renderOrder = 6;
  g.add(core);

  const haloMat = new THREE.MeshBasicMaterial({
    map: getVfxTexture('gold_ring.png'),
    color: TOY_COLORS.portalCyan,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.05), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  halo.renderOrder = 5;
  g.add(halo);

  g.userData.swirl = swirl;
  g.userData.core = core;
  g.userData.halo = halo;
  g.userData.setLocked = (isLocked) => {
    swirl.visible = !isLocked;
    core.visible = !isLocked;
    halo.visible = !isLocked;
  };
  g.userData.setLocked(locked);
  return g;
}

// ============================================================
// 7. Toy Decorative Props (Bush, Shroom, Crystal, Torch, Heart)
// ============================================================
export function createToyBush(biome) {
  const g = new THREE.Group();
  const mat = toyMat(biome.treeMid ?? TOY_COLORS.treeCrownMid, { roughness: 0.48 });
  const berryMat = toyMat(0xff6b88, { roughness: 0.25 });
  const offsets = [[0, 0.26, 0, 0.32], [-0.22, 0.20, 0.12, 0.23], [0.22, 0.21, -0.08, 0.24]];
  for (const [x, y, z, r] of offsets) {
    const m = castReceive(new THREE.Mesh(GEO.sphereLow, mat));
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    g.add(m);
  }
  for (const [x, y, z] of [[-0.12, 0.36, 0.24], [0.16, 0.34, 0.18], [0.02, 0.48, 0.08]]) {
    const b = new THREE.Mesh(GEO.sphereLow, berryMat);
    b.position.set(x, y, z);
    b.scale.setScalar(0.055);
    g.add(b);
  }
  return g;
}

export function createToyShroom() {
  const g = new THREE.Group();
  const stem = castReceive(new THREE.Mesh(GEO.cyl, toyMat(0xf7ead2, { roughness: 0.45 })));
  stem.scale.set(0.11, 0.22, 0.11);
  stem.position.y = 0.11;
  g.add(stem);
  const cap = castReceive(new THREE.Mesh(GEO.sphereLow, toyMat(0xe64949, { roughness: 0.26 })));
  cap.scale.set(0.24, 0.16, 0.24);
  cap.position.y = 0.24;
  g.add(cap);
  const spotMat = toyMat(0xffffff, { roughness: 0.35 });
  for (const [x, z] of [[0.11, 0.10], [-0.12, 0.08], [0.02, -0.14]]) {
    const sp = new THREE.Mesh(GEO.sphereLow, spotMat);
    sp.scale.setScalar(0.05);
    sp.position.set(x, 0.31, z);
    g.add(sp);
  }
  return g;
}

export function createToyCrystal(color = 0x52e5d8) {
  const g = new THREE.Group();
  const mat = toyMat(color, { roughness: 0.18, metalness: 0.1, emissive: color, emissiveIntensity: 0.45 });
  const shards = [[0, 0.34, 0, 0.16, 0.44, 0], [-0.16, 0.22, 0.08, 0.11, 0.28, 0.28], [0.16, 0.20, -0.06, 0.10, 0.26, -0.32]];
  for (const [x, y, z, rx, ry, rot] of shards) {
    const m = castReceive(new THREE.Mesh(GEO.octa, mat));
    m.position.set(x, y, z);
    m.scale.set(rx, ry, rx);
    m.rotation.z = rot;
    g.add(m);
  }
  return g;
}

export function createToyTorch(withLight = false) {
  const g = new THREE.Group();
  const base = castReceive(new THREE.Mesh(GEO.cyl, toyMat(0x6b5a4e, { roughness: 0.65 })));
  base.scale.set(0.14, 0.62, 0.14);
  base.position.y = 0.31;
  g.add(base);
  const cup = castReceive(new THREE.Mesh(GEO.cyl, toyMat(0x4a3f38, { roughness: 0.55 })));
  cup.scale.set(0.22, 0.14, 0.22);
  cup.position.y = 0.65;
  g.add(cup);
  const flame = new THREE.Mesh(GEO.cone, toyMat(0xffae33, { roughness: 0.2, emissive: 0xff8c1a, emissiveIntensity: 1.4 }));
  flame.scale.set(0.14, 0.34, 0.14);
  flame.position.y = 0.86;
  g.add(flame);
  const glowMat = new THREE.MeshBasicMaterial({
    map: getVfxTexture('fire_burst.png'),
    color: 0xffd27a,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const flameGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), glowMat);
  flameGlow.rotation.x = -0.68;
  flameGlow.position.set(0, 0.96, 0.05);
  flameGlow.renderOrder = 8;
  g.add(flameGlow);
  g.userData.flame = flame;
  g.userData.flameGlow = flameGlow;
  if (withLight) {
    const light = new THREE.PointLight(0xffb45c, 2.2, 6.5, 1.8);
    light.position.set(0, 1.15, 0);
    g.add(light);
    g.userData.light = light;
  }
  return g;
}

export function createToyHeart() {
  const g = new THREE.Group();
  const mat = toyMat(0xff3e66, { roughness: 0.16, emissive: 0xd91c48, emissiveIntensity: 0.45 });
  const l = new THREE.Mesh(GEO.sphereLow, mat);
  l.scale.setScalar(0.14); l.position.set(-0.09, 0.34, 0);
  const r = new THREE.Mesh(GEO.sphereLow, mat);
  r.scale.setScalar(0.14); r.position.set(0.09, 0.34, 0);
  const tip = new THREE.Mesh(GEO.cone, mat);
  tip.scale.set(0.22, 0.26, 0.14); tip.rotation.x = Math.PI; tip.position.set(0, 0.19, 0);
  g.add(l, r, tip);
  return g;
}

// ============================================================
// 8. Toy Enemies & Bosses (Slime, BossSlime, BossSnake)
// ============================================================
export function createToySlime(variant = 'red', isBoss = false) {
  const g = new THREE.Group();
  const scale = isBoss ? 1.85 : 1.0;
  const color = isBoss
    ? 0x7b45e6
    : variant === 'crimson' ? TOY_COLORS.slimeCrimson : TOY_COLORS.slimeRed;

  const jellyMat = toyMat(color, {
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.90,
  });

  const body = new THREE.Group();
  const dome = castReceive(new THREE.Mesh(GEO.sphere, jellyMat));
  dome.scale.set(0.36 * scale, 0.28 * scale, 0.34 * scale);
  dome.position.y = 0.24 * scale;
  body.add(dome);

  // Cute glossy toy eyes
  const eyeWhite = toyMat(0xffffff, { roughness: 0.2 });
  const eyeDark = toyMat(0x1b1e2b, { roughness: 0.15 });
  for (const sx of [-0.11, 0.11]) {
    const ew = new THREE.Mesh(GEO.sphereLow, eyeWhite);
    ew.scale.setScalar(0.075 * scale);
    ew.position.set(sx * scale, 0.28 * scale, 0.27 * scale);
    body.add(ew);
    const ep = new THREE.Mesh(GEO.sphereLow, eyeDark);
    ep.scale.setScalar(0.045 * scale);
    ep.position.set(sx * scale, 0.28 * scale, 0.32 * scale);
    body.add(ep);
  }

  let shield = null;
  if (isBoss) {
    // Royal golden crown with 5 pointed prongs + ruby gem
    const goldMat = toyMat(TOY_COLORS.bossGold, { roughness: 0.2, metalness: 0.55 });
    const crownBand = castReceive(new THREE.Mesh(GEO.cyl, goldMat));
    crownBand.scale.set(0.23 * scale, 0.09 * scale, 0.23 * scale);
    crownBand.position.y = 0.51 * scale;
    body.add(crownBand);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const prong = castReceive(new THREE.Mesh(GEO.cone, goldMat));
      prong.scale.set(0.065 * scale, 0.14 * scale, 0.065 * scale);
      prong.position.set(Math.cos(a) * 0.18 * scale, 0.60 * scale, Math.sin(a) * 0.18 * scale);
      body.add(prong);
    }
    const gem = new THREE.Mesh(GEO.sphereLow, toyMat(0xff3e66, { roughness: 0.15, emissive: 0xff2a55, emissiveIntensity: 0.7 }));
    gem.scale.setScalar(0.055 * scale);
    gem.position.set(0, 0.54 * scale, 0.23 * scale);
    body.add(gem);

    // Translucent arcane shield sphere
    const shieldMat = toyMat(0x6da8ff, {
      roughness: 0.15, emissive: 0x4d88ff, emissiveIntensity: 0.55,
      transparent: true, opacity: 0.28, side: THREE.DoubleSide,
    });
    shield = new THREE.Mesh(GEO.sphere, shieldMat);
    shield.scale.setScalar(0.58 * scale);
    shield.position.y = 0.34 * scale;
    g.add(shield);
  }

  g.add(body);
  g.userData.body = body;
  g.userData.jellyMat = jellyMat;
  g.userData.shield = shield;
  return g;
}

export function createToySnakeHead() {
  const g = new THREE.Group();
  const armorMat = toyMat(TOY_COLORS.bossObsidian, { roughness: 0.26, metalness: 0.22 });
  const goldMat = toyMat(TOY_COLORS.bossGold, { roughness: 0.22, metalness: 0.55 });
  const eyeMat = toyMat(0xff5277, { roughness: 0.15, emissive: 0xff3366, emissiveIntensity: 1.2 });

  const head = castReceive(new THREE.Mesh(GEO.sphere, armorMat));
  head.scale.set(0.52, 0.42, 0.62);
  head.position.y = 0.44;
  g.add(head);

  // Golden crest horns
  for (const sx of [-0.26, 0.26]) {
    const horn = castReceive(new THREE.Mesh(GEO.cone, goldMat));
    horn.scale.set(0.11, 0.34, 0.11);
    horn.position.set(sx, 0.80, -0.14);
    horn.rotation.z = -sx * 0.8;
    horn.rotation.x = -0.3;
    g.add(horn);
    const eye = new THREE.Mesh(GEO.sphereLow, eyeMat);
    eye.scale.setScalar(0.09);
    eye.position.set(sx * 0.9, 0.50, 0.48);
    g.add(eye);
  }

  const shieldMat = toyMat(0x6da8ff, {
    roughness: 0.15, emissive: 0x4d88ff, emissiveIntensity: 0.55,
    transparent: true, opacity: 0.28, side: THREE.DoubleSide,
  });
  const shield = new THREE.Mesh(GEO.sphere, shieldMat);
  shield.scale.setScalar(0.95);
  shield.position.y = 0.48;
  g.add(shield);

  g.userData.bodyMat = armorMat;
  g.userData.shield = shield;
  return g;
}

export function createToySnakeSegment(index = 0) {
  const g = new THREE.Group();
  const scale = Math.max(0.68, 1.0 - index * 0.055);
  const segMat = toyMat(index % 2 === 0 ? 0x353952 : 0x454a69, { roughness: 0.30, metalness: 0.18 });
  const bandMat = toyMat(TOY_COLORS.bossGold, { roughness: 0.25, metalness: 0.48 });

  const orb = castReceive(new THREE.Mesh(GEO.sphere, segMat));
  orb.scale.set(0.42 * scale, 0.34 * scale, 0.42 * scale);
  orb.position.y = 0.34 * scale;
  g.add(orb);
  const band = new THREE.Mesh(GEO.torus, bandMat);
  band.rotation.x = Math.PI / 2;
  band.scale.setScalar(0.36 * scale);
  band.position.y = 0.34 * scale;
  g.add(band);
  return g;
}
