// ============================================================
// Link's Awakening (Switch) 3D Toy-Diorama Terrain Builder
// Consumes the exact 2D map definitions (src/data/maps.js) at 1 tile = 1 unit:
//   worldX = px / 128,  worldZ = py / 128
// ============================================================
import * as THREE from 'three';
import { T } from '../data/maps.js';
import { TOY_COLORS, toyMat } from './palette.js';
import { getVfxTexture } from './vfx3d.js';

export const WORLD_TILE = 128; // 2D logical pixels per tile == 1.0 3D world unit

const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;

function buildOutdoorSurfaceTexture(def, biome) {
  const pxTile = 32;
  const canvas = document.createElement('canvas');
  canvas.width = def.w * pxTile;
  canvas.height = def.h * pxTile;
  const ctx = canvas.getContext('2d');

  // 1. Smooth, lush Link's Awakening clay meadow (organic rolling washes, no stark checkerboard)
  ctx.fillStyle = biome.lawn || '#a8bf38';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < def.w * def.h * 2; i++) {
    const gx = ((i * 97 + 31) % (def.w * pxTile));
    const gy = ((i * 193 + 67) % (def.h * pxTile));
    const r = 18 + (i % 5) * 9;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 246, 132, 0.11)' : 'rgba(92, 126, 36, 0.08)';
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Delicate painted grass tufts across non-water tiles
  ctx.strokeStyle = 'rgba(72, 108, 30, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      const v = def.grid[y][x];
      if (isWater(v) || v === T.PATH) continue;
      if ((x * 23 + y * 41) % 3 !== 0) continue;
      const bx = x * pxTile + 8 + ((x * 13 + y * 7) % 16);
      const by = y * pxTile + 14 + ((x * 5 + y * 11) % 12);
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx - 3, by - 5);
      ctx.moveTo(bx, by); ctx.lineTo(bx + 1, by - 6);
      ctx.moveTo(bx, by); ctx.lineTo(bx + 4, by - 4);
      ctx.stroke();
    }
  }

  // 2. Softly rounded sandy path with warm recessed edge border
  const drawPathLayer = (pad, color) => {
    ctx.fillStyle = color;
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (def.grid[y][x] !== T.PATH) continue;
        const cx = x * pxTile + pxTile / 2;
        const cy = y * pxTile + pxTile / 2;
        const r = pxTile * 0.52 + pad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        // Connect smoothly to adjacent PATH tiles
        if (def.grid[y]?.[x + 1] === T.PATH) ctx.fillRect(cx, cy - r, pxTile, r * 2);
        if (def.grid[y + 1]?.[x] === T.PATH) ctx.fillRect(cx - r, cy, r * 2, pxTile);
      }
    }
  };
  drawPathLayer(3.5, 'rgba(130, 108, 52, 0.24)');
  drawPathLayer(0, biome.path || '#e6c68e');

  // Subtle sunlit sandy speckles on path
  ctx.fillStyle = 'rgba(255, 248, 220, 0.28)';
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (def.grid[y][x] !== T.PATH) continue;
      const ox = ((x * 29 + y * 53) % 18) + 6;
      const oy = ((x * 41 + y * 19) % 18) + 6;
      ctx.beginPath();
      ctx.arc(x * pxTile + ox, y * pxTile + oy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft grass-rim darken right along water edges for crisp shoreline read
  ctx.fillStyle = 'rgba(72, 92, 34, 0.22)';
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (isWater(def.grid[y][x])) continue;
      if (isWater(def.grid[y + 1]?.[x])) ctx.fillRect(x * pxTile, (y + 1) * pxTile - 4, pxTile, 4);
      if (isWater(def.grid[y - 1]?.[x])) ctx.fillRect(x * pxTile, y * pxTile, pxTile, 4);
      if (isWater(def.grid[y]?.[x + 1])) ctx.fillRect((x + 1) * pxTile - 4, y * pxTile, 4, pxTile);
      if (isWater(def.grid[y]?.[x - 1])) ctx.fillRect(x * pxTile, y * pxTile, 4, pxTile);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildIndoorFloorTexture(def, biome) {
  const pxTile = 32;
  const canvas = document.createElement('canvas');
  canvas.width = def.w * pxTile;
  canvas.height = def.h * pxTile;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = biome.floor || '#d6c3a5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      const v = def.grid[y][x];
      if (v === T.VOID) {
        ctx.fillStyle = '#141624';
        ctx.fillRect(x * pxTile, y * pxTile, pxTile, pxTile);
        continue;
      }
      ctx.fillStyle = (x + y) % 2 === 0 ? (biome.floor || '#d6c3a5') : (biome.floorAlt || '#c9b495');
      ctx.fillRect(x * pxTile + 1, y * pxTile + 1, pxTile - 2, pxTile - 2);
      // Warm grout bevel highlight
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x * pxTile + 1.5, y * pxTile + 1.5, pxTile - 3, pxTile - 3);
      ctx.strokeStyle = 'rgba(60, 48, 38, 0.16)';
      ctx.strokeRect(x * pxTile + 0.5, y * pxTile + 0.5, pxTile - 1, pxTile - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Build the 3D diorama terrain group for `def` (either outdoor island or indoor cutaway room).
 * Returns `{ group, waterMesh, disposables }`.
 */
export function buildDioramaTerrain(def, biome) {
  const group = new THREE.Group();
  const disposables = [];
  const indoor = def.grid.some((row) => row.includes(T.DFLOOR) || row.includes(T.DWALL));
  let waterMesh = null;

  if (indoor) {
    // ---------- Indoor Cutaway Diorama Room (Sculpted Limestone + Royal Carpet & Banners) ----------
    // Build floor mesh strictly over non-VOID tiles with 6x6 carved diorama tile UVs
    const floorPositions = [];
    const floorNormals = [];
    const floorUVs = [];
    let minFx = def.w, maxFx = 0, minFy = def.h, maxFy = 0;
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (def.grid[y][x] === T.VOID) continue;
        if (def.grid[y][x] === T.DFLOOR) {
          if (x < minFx) minFx = x;
          if (x > maxFx) maxFx = x;
          if (y < minFy) minFy = y;
          if (y > maxFy) maxFy = y;
        }
        const u0 = x / 6, u1 = (x + 1) / 6;
        const v0 = 1 - y / 6, v1 = 1 - (y + 1) / 6;
        floorPositions.push(
          x, 0, y, x, 0, y + 1, x + 1, 0, y + 1,
          x, 0, y, x + 1, 0, y + 1, x + 1, 0, y,
        );
        for (let k = 0; k < 6; k++) floorNormals.push(0, 1, 0);
        floorUVs.push(u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0);
      }
    }
    const floorGeo = new THREE.BufferGeometry();
    floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(floorPositions, 3));
    floorGeo.setAttribute('normal', new THREE.Float32BufferAttribute(floorNormals, 3));
    floorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(floorUVs, 2));
    const floorTint = new THREE.Color(0xffffff).lerp(new THREE.Color(biome.floor || '#d6c3a5'), 0.28);
    const floorMat = new THREE.MeshStandardMaterial({
      map: getVfxTexture('floor_diorama.jpg', { repeat: true, repeatX: 1, repeatY: 1 }),
      color: floorTint,
      roughness: 0.54,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    group.add(floor);
    disposables.push(floorGeo, floorMat);

    // Royal cobalt & gold crescent carpet placed cleanly on open floor tiles in the boss chamber
    const roomW = Math.max(0, maxFx - minFx + 1);
    const roomH = Math.max(0, maxFy - minFy + 1);
    if (roomW >= 6 && roomH >= 6) {
      // Center on boss arena if boss exists, else room center; shrink if any wall overlaps
      const cx = def.boss ? def.boss.x / WORLD_TILE : (minFx + maxFx + 1) / 2;
      const cz = def.boss ? def.boss.y / WORLD_TILE + 0.35 : (minFy + maxFy + 1) / 2;
      let rugW = Math.min(3.4, roomW * 0.34);
      let rugH = Math.min(4.6, roomH * 0.40);
      // Verify no DWALL lies under the carpet footprint; if so, tuck smoothly to clear floor
      const clearOfWalls = (w, h) => {
        const x0 = Math.floor(cx - w / 2), x1 = Math.floor(cx + w / 2);
        const y0 = Math.floor(cz - h / 2), y1 = Math.floor(cz + h / 2);
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            if (def.grid[y]?.[x] !== T.DFLOOR) return false;
          }
        }
        return true;
      };
      if (!clearOfWalls(rugW, rugH)) { rugW = 2.6; rugH = 3.6; }
      if (clearOfWalls(rugW, rugH)) {
        const rugGeo = new THREE.PlaneGeometry(rugW, rugH);
        const rugMat = new THREE.MeshStandardMaterial({
          map: getVfxTexture('floor_rug.png'),
          transparent: true,
          roughness: 0.68,
          metalness: 0.06,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        });
        const rug = new THREE.Mesh(rugGeo, rugMat);
        rug.rotation.x = -Math.PI / 2;
        rug.position.set(cx, 0.015, cz);
        rug.receiveShadow = true;
        group.add(rug);
        disposables.push(rugGeo, rugMat);
      }
    }

    // Diorama cutaway outer plinth underneath floor
    const plinthGeo = new THREE.BoxGeometry(def.w + 0.4, 0.65, def.h + 0.4);
    const plinthMat = toyMat(0x2d2b3d, { roughness: 0.72 });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(def.w / 2, -0.34, def.h / 2);
    group.add(plinth);
    disposables.push(plinthGeo, plinthMat);

    // Instanced 3D cutaway walls + carved stone masonry + slate wall caps
    const walls = [];
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (def.grid[y][x] === T.DWALL) walls.push([x, y]);
      }
    }
    if (walls.length) {
      const wallH = 1.24;
      const capH = 0.16;
      const bodyGeo = new THREE.BoxGeometry(1.0, wallH, 1.0);
      const wallTint = new THREE.Color(0xffffff).lerp(new THREE.Color(biome.wall ?? TOY_COLORS.roomWall), 0.30);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: getVfxTexture('wall_face.jpg', { repeat: true, repeatX: 0.45, repeatY: 1 }),
        color: wallTint,
        roughness: 0.56,
        metalness: 0.04,
      });
      const capGeo = new THREE.BoxGeometry(1.04, capH, 1.04);
      const capTint = new THREE.Color(0xffffff).lerp(new THREE.Color(biome.cap ?? TOY_COLORS.roomCap), 0.34);
      const capMat = new THREE.MeshStandardMaterial({
        map: getVfxTexture('wall_cap.jpg', { repeat: true, repeatX: 0.25, repeatY: 0.25 }),
        color: capTint,
        roughness: 0.42,
        metalness: 0.06,
      });

      const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, walls.length);
      const capInst = new THREE.InstancedMesh(capGeo, capMat, walls.length);
      bodyInst.castShadow = true;
      bodyInst.receiveShadow = true;
      capInst.castShadow = true;
      capInst.receiveShadow = true;

      const m = new THREE.Matrix4();
      walls.forEach(([x, y], i) => {
        // Slightly lower front south perimeter wall so hero stays clearly visible (cutaway diorama!)
        const isFrontEdge = y === def.h - 1;
        const hScale = isFrontEdge ? 0.48 : 1.0;
        const h = wallH * hScale;
        m.makeScale(1, hScale, 1);
        m.setPosition(x + 0.5, h / 2, y + 0.5);
        bodyInst.setMatrixAt(i, m);

        m.makeScale(1, 1, 1);
        m.setPosition(x + 0.5, h + capH / 2, y + 0.5);
        capInst.setMatrixAt(i, m);
      });
      bodyInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;
      group.add(bodyInst, capInst);
      disposables.push(bodyGeo, bodyMat, capGeo, capMat);

      // Hang twin royal crescent banners framing the north boss wall (clear of HUD corners)
      const bannerY = Math.max(0, minFy - 1);
      const centerCol = def.boss ? Math.round(def.boss.x / WORLD_TILE) : Math.round(minFx + roomW * 0.5);
      const bannerCols = [centerCol - 3, centerCol + 3];
      const bGeo = new THREE.PlaneGeometry(0.92, 1.00);
      const bMat = new THREE.MeshStandardMaterial({
        map: getVfxTexture('wall_banner.png'),
        transparent: true,
        roughness: 0.52,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      let addedBanners = false;
      for (const bx of bannerCols) {
        if (def.grid[bannerY]?.[bx] === T.DWALL && def.grid[bannerY + 1]?.[bx] === T.DFLOOR) {
          const banner = new THREE.Mesh(bGeo, bMat);
          banner.position.set(bx + 0.5, 0.72, bannerY + 1.03);
          group.add(banner);
          addedBanners = true;
        }
      }
      if (addedBanners) disposables.push(bGeo, bMat);
      else { bGeo.dispose(); bMat.dispose(); }
    }

    return { group, waterMesh, disposables, indoor: true };
  }

  // ---------- Outdoor Link's Awakening Toy Island ----------
  const surfTex = buildOutdoorSurfaceTexture(def, biome);
  disposables.push(surfTex);
  const surfMat = new THREE.MeshStandardMaterial({
    map: surfTex,
    roughness: 0.58,
    metalness: 0.02,
  });
  disposables.push(surfMat);

  // Build raised land geometry ONLY over non-water tiles so water sits recessed below!
  const landTopPositions = [];
  const landTopNormals = [];
  const landTopUVs = [];
  const cliffCells = [];

  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (isWater(def.grid[y][x])) continue;
      // Two triangles for this land tile at y = 0
      const u0 = x / def.w, u1 = (x + 1) / def.w;
      const v0 = 1 - y / def.h, v1 = 1 - (y + 1) / def.h;
      landTopPositions.push(
        x, 0, y, x, 0, y + 1, x + 1, 0, y + 1,
        x, 0, y, x + 1, 0, y + 1, x + 1, 0, y,
      );
      for (let k = 0; k < 6; k++) landTopNormals.push(0, 1, 0);
      landTopUVs.push(
        u0, v0, u0, v1, u1, v1,
        u0, v0, u1, v1, u1, v0,
      );
      // Check if adjacent to water (needs visible diorama cliff skirt)
      if (
        isWater(def.grid[y + 1]?.[x]) || isWater(def.grid[y - 1]?.[x]) ||
        isWater(def.grid[y]?.[x + 1]) || isWater(def.grid[y]?.[x - 1]) ||
        x === 0 || x === def.w - 1 || y === 0 || y === def.h - 1
      ) {
        cliffCells.push([x, y]);
      }
    }
  }

  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(landTopPositions, 3));
  topGeo.setAttribute('normal', new THREE.Float32BufferAttribute(landTopNormals, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(landTopUVs, 2));
  const topMesh = new THREE.Mesh(topGeo, surfMat);
  topMesh.receiveShadow = true;
  group.add(topMesh);
  disposables.push(topGeo);

  // Beveled warm-clay cliff walls underneath shoreline & perimeter tiles
  if (cliffCells.length) {
    const cliffH = 0.62;
    const cliffGeo = new THREE.BoxGeometry(1.0, cliffH, 1.0);
    const cliffMat = toyMat(TOY_COLORS.cliffClay, { roughness: 0.66 });
    const cliffInst = new THREE.InstancedMesh(cliffGeo, cliffMat, cliffCells.length);
    cliffInst.receiveShadow = true;
    cliffInst.castShadow = true;
    const m = new THREE.Matrix4();
    cliffCells.forEach(([x, y], i) => {
      m.makeTranslation(x + 0.5, -cliffH / 2 - 0.005, y + 0.5);
      cliffInst.setMatrixAt(i, m);
    });
    cliffInst.instanceMatrix.needsUpdate = true;
    group.add(cliffInst);
    disposables.push(cliffGeo, cliffMat);
  }

  // Glossy recessed turquoise toy water plane with layered painterly wave glints
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 256; wCanvas.height = 256;
  const wCtx = wCanvas.getContext('2d');
  wCtx.fillStyle = `#${(biome.water ?? TOY_COLORS.waterSurface).toString(16).padStart(6, '0')}`;
  wCtx.fillRect(0, 0, 256, 256);
  // Soft depth dapples
  for (let i = 0; i < 18; i++) {
    const wx = (i * 73 + 19) % 256;
    const wy = (i * 131 + 41) % 256;
    const grd = wCtx.createRadialGradient(wx, wy, 4, wx, wy, 46);
    grd.addColorStop(0, i % 2 === 0 ? 'rgba(130, 236, 255, 0.16)' : 'rgba(12, 72, 118, 0.14)');
    grd.addColorStop(1, 'rgba(0, 0, 0, 0)');
    wCtx.fillStyle = grd;
    wCtx.fillRect(0, 0, 256, 256);
  }
  // Gentle curved sunlit wave glints (seamless across edges)
  wCtx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x0 = (i * 59 + 17) % 256;
    const y0 = (i * 89 + 29) % 256;
    const len = 18 + (i % 4) * 9;
    wCtx.strokeStyle = i % 3 === 0 ? 'rgba(235, 252, 255, 0.34)' : 'rgba(180, 240, 255, 0.22)';
    wCtx.lineWidth = i % 3 === 0 ? 2.8 : 2.0;
    for (const ox of [-256, 0, 256]) {
      wCtx.beginPath();
      wCtx.moveTo(x0 + ox, y0);
      wCtx.quadraticCurveTo(x0 + ox + len * 0.5, y0 - 4, x0 + ox + len, y0);
      wCtx.stroke();
    }
  }
  const wTex = new THREE.CanvasTexture(wCanvas);
  wTex.wrapS = THREE.RepeatWrapping;
  wTex.wrapT = THREE.RepeatWrapping;
  wTex.repeat.set((def.w + 18) / 3.5, (def.h + 18) / 3.5);
  wTex.colorSpace = THREE.SRGBColorSpace;
  const waterGeo = new THREE.PlaneGeometry(def.w + 18, def.h + 18);
  const waterMat = new THREE.MeshStandardMaterial({
    map: wTex,
    roughness: 0.14,
    metalness: 0.08,
    emissive: 0x0b3a54,
    emissiveIntensity: 0.16,
  });
  waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(def.w / 2, -0.34, def.h / 2);
  waterMesh.receiveShadow = true;
  waterMesh.userData.waterTex = wTex;
  group.add(waterMesh);
  disposables.push(wTex, waterGeo, waterMat);

  // White toy shoreline foam along water tiles bordering land
  const foamStrips = [];
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (!isWater(def.grid[y][x])) continue;
      if (def.grid[y - 1]?.[x] !== undefined && !isWater(def.grid[y - 1][x])) foamStrips.push([x + 0.5, y + 0.06, 1.0, 0.12]);
      if (def.grid[y + 1]?.[x] !== undefined && !isWater(def.grid[y + 1][x])) foamStrips.push([x + 0.5, y + 0.94, 1.0, 0.12]);
      if (def.grid[y]?.[x - 1] !== undefined && !isWater(def.grid[y][x - 1])) foamStrips.push([x + 0.06, y + 0.5, 0.12, 1.0]);
      if (def.grid[y]?.[x + 1] !== undefined && !isWater(def.grid[y][x + 1])) foamStrips.push([x + 0.94, y + 0.5, 0.12, 1.0]);
    }
  }
  if (foamStrips.length) {
    const foamGeo = new THREE.PlaneGeometry(1, 1);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = new THREE.MeshBasicMaterial({ color: TOY_COLORS.waterFoam, transparent: true, opacity: 0.72, depthWrite: false });
    const foamInst = new THREE.InstancedMesh(foamGeo, foamMat, foamStrips.length);
    const m = new THREE.Matrix4();
    foamStrips.forEach(([fx, fz, sx, sz], i) => {
      m.makeScale(sx, 1, sz);
      m.setPosition(fx, -0.325, fz);
      foamInst.setMatrixAt(i, m);
    });
    foamInst.instanceMatrix.needsUpdate = true;
    group.add(foamInst);
    disposables.push(foamGeo, foamMat);
  }

  // Tactile miniature wildflowers & pebbles on FLOWER tiles (Switch Link's Awakening charm!)
  const flowers = [];
  const pebbles = [];
  for (let y = 1; y < def.h - 1; y++) {
    for (let x = 1; x < def.w - 1; x++) {
      const v = def.grid[y][x];
      if (v === T.FLOWER) {
        const h = (x * 31 + y * 17) % 10;
        flowers.push([x + 0.25 + (h % 5) * 0.1, y + 0.3 + ((h * 3) % 5) * 0.1, h]);
        flowers.push([x + 0.65 - (h % 3) * 0.1, y + 0.65 - ((h * 2) % 4) * 0.08, h + 1]);
      } else if (v === T.GRASS && ((x * 53 + y * 97) % 23 === 0)) {
        pebbles.push([x + 0.35 + ((x + y) % 4) * 0.1, y + 0.4 + ((x * 3) % 4) * 0.1]);
      }
    }
  }
  if (flowers.length) {
    const stemGeo = new THREE.SphereGeometry(0.08, 8, 6);
    const petalGeo = new THREE.SphereGeometry(0.055, 8, 6);
    const stemMat = toyMat(0x5da13d, { roughness: 0.5 });
    const petalMat = toyMat(0xffffff, { roughness: 0.3 });
    const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, flowers.length);
    const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, flowers.length);
    const palette = [0xfff48c, 0xff9ec2, 0xffffff, 0x9ad8ff];
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    flowers.forEach(([fx, fz, seed], i) => {
      m.makeScale(1.1, 0.55, 1.1);
      m.setPosition(fx, 0.04, fz);
      stemInst.setMatrixAt(i, m);
      m.makeScale(1, 0.75, 1);
      m.setPosition(fx, 0.10, fz);
      petalInst.setMatrixAt(i, m);
      col.setHex(palette[seed % palette.length]);
      petalInst.setColorAt(i, col);
    });
    stemInst.instanceMatrix.needsUpdate = true;
    petalInst.instanceMatrix.needsUpdate = true;
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
    group.add(stemInst, petalInst);
    disposables.push(stemGeo, petalGeo, stemMat, petalMat);
  }
  if (pebbles.length) {
    const pGeo = new THREE.SphereGeometry(0.09, 8, 6);
    const pMat = toyMat(0xd6cfc2, { roughness: 0.65 });
    const pInst = new THREE.InstancedMesh(pGeo, pMat, pebbles.length);
    const m = new THREE.Matrix4();
    pebbles.forEach(([px, pz], i) => {
      m.makeScale(1.2, 0.45, 0.9);
      m.setPosition(px, 0.03, pz);
      pInst.setMatrixAt(i, m);
    });
    pInst.instanceMatrix.needsUpdate = true;
    group.add(pInst);
    disposables.push(pGeo, pMat);
  }

  return { group, waterMesh, disposables, indoor: false };
}
