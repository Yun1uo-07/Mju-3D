import {world,southViews,promenade} from './axis.js';
import {readAsset} from './assets.js';
/**
 * 3D Glowing Campus Path Navigation System (A* on walk_graph.json + Indoor Room Bridge).
 *
 * Uses the exact same 34,358-node campus pedestrian graph as the Mju App (`walk.json`),
 * converted seamlessly to glTF world coordinates (X=East, Z=-North):
 *   - Outdoor shortest path via binary-heap A* (< 5ms)
 *   - Seamless final bridge into building entrance -> floor elevation -> classroom doorway
 *   - Animated glowing 3D ribbon trail + pulsing start/target rings + auto-cruise camera flight
 */

import * as THREE from 'three';

class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(f, i) {
    const a = this.a;
    a.push([f, i]);
    let c = a.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (a[p][0] <= a[c][0]) break;
      [a[p], a[c]] = [a[c], a[p]];
      c = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1, r = l + 1;
        let m = c;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === c) break;
        [a[m], a[c]] = [a[c], a[m]];
        c = m;
      }
    }
    return top;
  }
}

function buildGraph(raw) {
  const { n, e } = raw;
  const cnt = n.length / 2;
  const deg = new Uint32Array(cnt + 1);
  const en = e.length / 3;
  for (let i = 0; i < en; i++) {
    deg[e[i * 3]]++;
    deg[e[i * 3 + 1]]++;
  }
  const head = new Uint32Array(cnt + 1);
  let acc = 0;
  for (let i = 0; i < cnt; i++) { head[i] = acc; acc += deg[i]; }
  head[cnt] = acc;
  const to = new Uint32Array(acc);
  const w = new Float32Array(acc);
  const fill = head.slice(0, cnt);
  for (let i = 0; i < en; i++) {
    const a = e[i * 3], b = e[i * 3 + 1], L = e[i * 3 + 2];
    to[fill[a]] = b; w[fill[a]] = L; fill[a]++;
    to[fill[b]] = a; w[fill[b]] = L; fill[b]++;
  }
  const CELL = 40;
  const grid = new Map();
  for (let i = 0; i < cnt; i++) {
    // Store in glTF XZ meters: x = n[2i], z = -n[2i+1]
    const gx = Math.floor(n[i * 2] / CELL);
    const gz = Math.floor(-n[i * 2 + 1] / CELL);
    const k = gx + ':' + gz;
    let arr = grid.get(k);
    if (!arr) grid.set(k, (arr = []));
    arr.push(i);
  }
  return {
    cnt, n, head, to, w, grid, CELL,
    nodeXZ(i) { return [n[i * 2], -n[i * 2 + 1]]; },
  };
}

function nearestNode(g, x, z, maxR = 16) {
  const gx = Math.floor(x / g.CELL);
  const gz = Math.floor(z / g.CELL);
  let best = -1, bd = Infinity;
  for (let r = 0; r <= maxR; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const arr = g.grid.get((gx + dx) + ':' + (gz + dz));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const i = arr[k];
          const [qx, qz] = g.nodeXZ(i);
          const d = (qx - x) ** 2 + (qz - z) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
      }
    }
    if (best >= 0 && Math.sqrt(bd) < g.CELL * r) break;
  }
  return best;
}

function aStar(g, from, to) {
  if (from < 0 || to < 0) return null;
  if (from === to) return { path: [from], dist: 0 };
  const N = g.cnt;
  const gScore = new Float32Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const [tx, tz] = g.nodeXZ(to);
  const h = (i) => {
    const [qx, qz] = g.nodeXZ(i);
    return Math.hypot(qx - tx, qz - tz);
  };
  const heap = new MinHeap();
  gScore[from] = 0;
  heap.push(h(from), from);
  while (heap.size) {
    const [, cur] = heap.pop();
    if (cur === to) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    for (let k = g.head[cur]; k < g.head[cur + 1]; k++) {
      const nb = g.to[k];
      if (closed[nb]) continue;
      const tent = gScore[cur] + g.w[k];
      if (tent < gScore[nb]) {
        gScore[nb] = tent;
        prev[nb] = cur;
        heap.push(tent + h(nb), nb);
      }
    }
  }
  if (gScore[to] === Infinity) return null;
  const path = [];
  for (let c = to; c !== -1; c = prev[c]) path.push(c);
  path.reverse();
  return { path, dist: gScore[to] };
}

function makeChevronTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  // Glowing cyan ribbon with animated forward chevrons
  ctx.fillStyle = '#0075f2';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, 256, 7);
  ctx.fillRect(0, 57, 256, 7);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let x = 28; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x - 16, 14);
    ctx.lineTo(x + 12, 32);
    ctx.lineTo(x - 16, 50);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function createCampusNavigator(scene, meta) {
  let graph = null;
  const navGroup = new THREE.Group();
  navGroup.name = 'Campus_NavPath';
  scene.add(navGroup);

  const ribbonTex = makeChevronTexture();
  let activePoints = [];
  let activeDist = 0;
  let pulseRings = [];

  async function init() {
    if (!meta.walk_graph) return false;
    const raw = await readAsset(meta.walk_graph, true);
    graph = buildGraph(raw);
    return true;
  }

  function clear() {
    while (navGroup.children.length) {
      const ch = navGroup.children.pop();
      if(ch.isSprite)ch.material.map.dispose();else ch.geometry?.dispose?.();
      if (ch.material && ch.material !== ribbonMat) ch.material.dispose?.();
    }
    activePoints = [];
    activeDist = 0;
    pulseRings = [];
  }

  const ribbonMat = new THREE.MeshBasicMaterial({
    map: ribbonTex,
    transparent: true,
    toneMapped:false,
    opacity: 1.0,
    depthTest: false,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  function pin(pt,text,color) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const c=canvas.getContext('2d');
    c.fillStyle=color;c.strokeStyle='white';c.lineWidth=6;
    c.beginPath();c.arc(48,48,42,0,2*Math.PI);c.fill();c.stroke();
    c.fillStyle='#fff';c.font='bold 48px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,48,49);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const marker=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,depthWrite:false,toneMapped:false,sizeAttenuation:false}));
    marker.scale.setScalar(0.036);marker.position.copy(pt);marker.renderOrder=21;
    navGroup.add(marker);
  }
  function buildRibbonMesh(pts3d) {
    if (pts3d.length < 2) return;
    const halfW = 1.92;
    const positions = [];
    const uvs = [];
    const indices = [];
    let cumDist = 0;

    for (let i = 0; i < pts3d.length; i++) {
      const p = pts3d[i];
      if (i > 0) cumDist += p.distanceTo(pts3d[i - 1]);
      const prev = pts3d[Math.max(0, i - 1)];
      const next = pts3d[Math.min(pts3d.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const rx = -tz * halfW;
      const rz = tx * halfW;

      positions.push(p.x - rx, p.y, p.z - rz);
      positions.push(p.x + rx, p.y, p.z + rz);
      uvs.push(cumDist * 0.052, 0);
      uvs.push(cumDist * 0.052, 1);

      if (i > 0) {
        const base = (i - 1) * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mesh = new THREE.Mesh(geo, ribbonMat);
    mesh.renderOrder = 12;
    navGroup.add(mesh);

    // Glowing floating tube edge for unmistakable readability from bird's-eye view
    const curve = new THREE.CatmullRomCurve3(pts3d, false, 'catmullrom', 0.12);
    const segs = Math.min(360, Math.max(24, Math.floor(cumDist * 0.8)));
    const tubeGeo = new THREE.TubeGeometry(curve, segs, 0.24, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    navGroup.add(tube);

    // Start (green) & End (amber/cyan) pulsing rings + vertical marker beam
    const addRing = (pt, color, beamH) => {
      const rGeo = new THREE.RingGeometry(1.1, 1.8, 28);
      rGeo.rotateX(-Math.PI / 2);
      const rMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.position.set(pt.x, pt.y + 0.15, pt.z);
      navGroup.add(ring);
      pulseRings.push(ring);

      const bGeo = new THREE.CylinderGeometry(0.18, 0.55, beamH, 12);
      const bMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 });
      const beam = new THREE.Mesh(bGeo, bMat);
      beam.position.set(pt.x, pt.y + beamH * 0.5, pt.z);
      navGroup.add(beam);
    };
    pin(pts3d[0],'起','#068257');
    pin(pts3d.at(-1),'终','#e0583e');
    addRing(pts3d[0], 0x22c55e, 14);
    addRing(pts3d[pts3d.length - 1], 0x38bdf8, 22);
  }

  /**
   * Compute 3D route from startXZ [x, z] to target { pos: [x, y, z], mapid?, level? }.
   * Automatically snaps outdoor path via walk_graph.json A* to the nearest building entrance,
   * then guides inside to the target floor & room doorway!
   */
  function route(startPos, target) {
    clear();
    if (!graph) return null;

    const sx = startPos[0], sz = startPos[2];
    const [tx, ty, tz] = target.pos;

    // Pick best outdoor approach point (building L1 entrance if indoor target)
    let approach = [tx, 0.55, tz];
    let hasIndoorLeg = false;
    if (target.mapid && meta.indoor_buildings?.[target.mapid]?.entrances?.length) {
      const ents = meta.indoor_buildings[target.mapid].entrances;
      // Pick entrance closest to start position
      let bestE = ents[0], bestD = Infinity;
      for (const e of ents) {
        const d = Math.hypot(e.pos[0] - sx, e.pos[2] - sz);
        if (d < bestD) { bestD = d; bestE = e; }
      }
      approach = [bestE.pos[0], bestE.pos[1] + 0.55, bestE.pos[2]];
      hasIndoorLeg = Boolean(target.level);
    }

    // The graph ends at the square entrance. Approach the riverside panel
    // along its steps, keeping the final segment on land and beside the flag.
    const squareApproach=target.mapid==='tablet'?[
      world(0,.58,95.6),world(5.1,.58,94.2),world(5.1,1.64,91.3),world(5.1,1.64,68.2),
      world(5.1,.58,65.8),world(5.1,.58,44.1),world(5.1,1.43,40.7),world(5.1,1.43,16.5),
    ]:[];
    if(squareApproach.length)approach=squareApproach[0];
    // The campus graph follows the two side roads. For the gate-to-square
    // tour, use the same pedestrian route and ramp elevations as the walker.
    const [gx,,gz]=southViews.gate.path;
    const onAxis=Math.hypot(sx-gx,sz-gz)<.5 && ['tablet','furong'].includes(target.mapid);
    const nFrom = nearestNode(graph, sx, sz);
    const nTo = nearestNode(graph, approach[0], approach[2]);
    const res = onAxis?null:aStar(graph, nFrom, nTo);

    const pts = [];
    let totalDist = 0;

    if (onAxis) {
      pts.push(new THREE.Vector3(sx, .58, sz));
      for(const [x,,z] of promenade){
        const end=new THREE.Vector3(x,.58,z);
        const start=pts.at(-1), length=start.distanceTo(end);
        const steps=Math.ceil(length/2);
        for(let i=1;i<=steps;i++){
          const p=start.clone().lerp(end,i/steps);
          for(const b of meta.crossings){
            if(!b.id.endsWith('-walk'))continue;
            const [[x0,z0],[x1,z1]]=b.axisXZ;
            const t=((p.x-x0)*(x1-x0)+(p.z-z0)*(z1-z0))/b.length;
            p.y+=.31*THREE.MathUtils.clamp(1+Math.min(t,b.length-t,0)/3.1,0,1);
          }
          pts.push(p);
        }
        totalDist+=length;
      }
    } else if (!res) return null;
    else if (res.path.length >= 2) {
      // Subsample very dense straight nodes (> 1.5m apart) for clean curve
      const raw = res.path.map((idx) => graph.nodeXZ(idx));
      pts.push(new THREE.Vector3(sx, 0.58, sz));
      let lastX = sx, lastZ = sz;
      for (let i = 0; i < raw.length; i++) {
        const [px, pz] = raw[i];
        const step = Math.hypot(px - lastX, pz - lastZ);
        if (step >= 2.2 || i === raw.length - 1) {
          pts.push(new THREE.Vector3(px, 0.58, pz));
          totalDist += step;
          lastX = px; lastZ = pz;
        }
      }
    } else {
      pts.push(new THREE.Vector3(sx, 0.58, sz));
      totalDist = 0;
    }

    // Approach entrance
    const lastPt = pts[pts.length - 1];
    const dEnt = Math.hypot(approach[0] - lastPt.x, approach[2] - lastPt.z);
    if (dEnt > 1.2) {
      pts.push(new THREE.Vector3(approach[0], approach[1], approach[2]));
      totalDist += dEnt;
    }

    if(squareApproach.length){
      for(const point of [...squareApproach.slice(1),[tx,1.43,tz]]){
        const next=new THREE.Vector3(...point);
        totalDist+=next.distanceTo(pts[pts.length-1]);
        pts.push(next);
      }
    }
    // Final indoor leg (entrance -> target floor elevation -> room doorway)
    if (hasIndoorLeg) {
      const targetY = Math.max(0.58, ty + 0.52);
      if (Math.abs(targetY - approach[1]) > 1.2) {
        // Vertical lift indicator toward target floor
        const midX = approach[0] * 0.65 + tx * 0.35;
        const midZ = approach[2] * 0.65 + tz * 0.35;
        pts.push(new THREE.Vector3(midX, approach[1], midZ));
        pts.push(new THREE.Vector3(midX, targetY, midZ));
        totalDist += Math.abs(targetY - approach[1]) * 2.2;
      }
      pts.push(new THREE.Vector3(tx, targetY, tz));
      totalDist += Math.hypot(tx - approach[0], tz - approach[2]);
    }

    if (pts.length < 2 || totalDist < 0.1) return null;
    activePoints = pts;
    activeDist = totalDist;
    buildRibbonMesh(pts);
    return {
      distMeters: Math.round(totalDist),
      minutes: Math.max(1, Math.round(totalDist / 78)),
      points: pts,
    };
  }

  function update(dt, elapsedSec) {
    if (activePoints.length < 2) return;
    // Scroll glowing chevrons forward along the route
    ribbonTex.offset.x -= dt * 1.35;
    const s = 1.0 + Math.sin(elapsedSec * 4.0) * 0.14;
    for (const r of pulseRings) {
      r.scale.set(s, s, 1);
    }
  }

  return {
    init,
    route,
    clear,
    update,
    getPoints: () => activePoints,
    getDist: () => activeDist,
  };
}
