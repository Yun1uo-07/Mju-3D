/**
 * Free Public WGS-84 Satellite Imagery Layer (Esri World Imagery via local caching proxy)
 *
 * Stitches a 9x9 tile mosaic at zoom 17 (~2.4km x 2.4km around Minjiang University)
 * aligned accurately to campus_meta.json's WGS-84 metric origin.
 *
 * Modes:
 *   - 'hybrid'    : Real satellite outside campus + crisp 3D roads/plazas/courts/water inside campus
 *   - 'satellite' : Real high-res aerial photo everywhere under all 112 3D buildings, trees, lamps & bridges
 *   - 'vector'    : 100% offline 3D vector ground layers
 */

import * as THREE from 'three';

function lonLatToTile(lon, lat, z) {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x, y };
}

function tileToLonLat(tx, ty, z) {
  const n = 2 ** z;
  const lon = (tx / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lon, lat };
}

const HYBRID_HIDE_NODES = new Set(['Campus_EnvGround', 'Campus_EnvRoads']);
const FULL_SAT_HIDE_NODES = new Set([
  'Campus_EnvGround',
  'Campus_EnvRoads',
  'Campus_Ground',
  'Campus_Green',
  'Campus_Plazas',
  'Campus_Roads',
  'Campus_Track',
  'Campus_SportsCourts',
]);

export function createSatelliteBasemap(scene, renderer, meta) {
  const { lng: originLng, lat: originLat, mx, my } = meta.origin;
  const z = 17;
  const radius = 4; // 9x9 tiles = 2304x2304 px (~2.4km x 2.4km)
  const centerTile = lonLatToTile(originLng, originLat, z);
  const minTx = centerTile.x - radius;
  const maxTx = centerTile.x + radius;
  const minTy = centerTile.y - radius;
  const maxTy = centerTile.y + radius;
  const gridN = radius * 2 + 1;

  // Exact WGS-84 corners of the tile mosaic projected into glTF meters (X=East, Z=-North)
  const nw = tileToLonLat(minTx, minTy, z);
  const se = tileToLonLat(maxTx + 1, maxTy + 1, z);
  const xMin = (nw.lon - originLng) * mx;
  const xMax = (se.lon - originLng) * mx;
  const zMin = -(nw.lat - originLat) * my; // North is negative Z
  const zMax = -(se.lat - originLat) * my; // South is positive Z
  const widthM = xMax - xMin;
  const depthM = zMax - zMin;
  const cx = 0.5 * (xMin + xMax);
  const cz = 0.5 * (zMin + zMax);

  const canvas = document.createElement('canvas');
  const tilePx = 256;
  canvas.width = gridN * tilePx;
  canvas.height = gridN * tilePx;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa896';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const mat = new THREE.MeshStandardMaterial({
    name: 'satellite_basemap',
    map: tex,
    roughness: 0.94,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });

  const geo = new THREE.PlaneGeometry(widthM, depthM);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(cx, -0.04, cz);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'Campus_SatelliteBasemap';
  mesh.visible = false; // Keep the surrounding grass visible until imagery is requested.
  scene.add(mesh);

  let loaded = false;
  let loading = false;
  let currentMode = 'hybrid';

  async function ensureTilesLoaded(onProgress) {
    if (loaded || loading) return;
    loading = true;
    let done = 0, failures = 0;
    const total = gridN * gridN;
    const jobs = [];
    for (let gy = 0; gy < gridN; gy++) {
      for (let gx = 0; gx < gridN; gx++) {
        const tx = minTx + gx;
        const ty = minTy + gy;
        jobs.push(
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, gx * tilePx, gy * tilePx, tilePx, tilePx);
              done++;
              if (done % 9 === 0 || done === total) {
                tex.needsUpdate = true;
                onProgress?.(done, total);
              }
              resolve();
            };
            img.onerror = () => {
              failures++;
              done++;
              resolve();
            };
            img.src = `/sat-tile/${z}/${ty}/${tx}.jpg`;
          })
        );
      }
    }
    await Promise.all(jobs);
    tex.needsUpdate = true;
    onProgress?.(done, total, failures);
    loaded = failures === 0;
    loading = false;
  }

  function applyMode(mode, exteriorGroup, onProgress) {
    currentMode = mode;
    if (mode === 'vector') {
      mesh.visible = false;
      if (exteriorGroup) {
        exteriorGroup.traverse((o) => {
          if (o.name && (HYBRID_HIDE_NODES.has(o.name) || FULL_SAT_HIDE_NODES.has(o.name))) {
            o.visible = true;
          }
        });
      }
      return;
    }

    mesh.visible = true;
    ensureTilesLoaded(onProgress);

    if (mode === 'hybrid') {
      mesh.position.y = -0.04;
      if (exteriorGroup) {
        exteriorGroup.traverse((o) => {
          if (!o.name) return;
          if (HYBRID_HIDE_NODES.has(o.name)) o.visible = false;
          else if (FULL_SAT_HIDE_NODES.has(o.name)) o.visible = true;
        });
      }
    } else if (mode === 'satellite') {
      mesh.position.y = 0.02;
      if (exteriorGroup) {
        exteriorGroup.traverse((o) => {
          if (!o.name) return;
          if (FULL_SAT_HIDE_NODES.has(o.name)) o.visible = false;
        });
      }
    }
  }

  return {
    mesh,
    applyMode,
    getMode: () => currentMode,
  };
}
