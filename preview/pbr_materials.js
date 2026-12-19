/**
 * Procedural PBR material & canvas texture library for MJU 3D Campus (v3 — Real Minjiang Univ. Palette).
 *
 * Calibrated directly to 闽江大学AI微地图 (仿真三维):
 *   - Clay roof tile PBR maps (terracotta red, sky-blue, Neo-Chinese charcoal)
 *   - District-specific campus facades (cream-yellow teaching arc, red-brick colleges,
 *     white stone colonnade library, white/terracotta admin, modern white/glass concert & labs)
 *   - Athletic turf mowing stripes, acrylic courts, granite plazas, stone bridges, animated water
 */

import * as THREE from 'three';
import {readAsset} from './assets.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';

// CC0 surfaces from Poly Haven. Tint the albedo to match the campus palette.
// Keep the actual OpenGL normal field and match its scale to the diffuse UV.
async function scanned(name,aniso,tint,strength,repeat=1) {
  const [diffuse,normals]=await Promise.all(['Diffuse','nor_gl'].map(async suffix=>{
    const bytes=await readAsset('scans/'+name+'_'+suffix+'.jpg');
    const img=new Image(),url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
    try {img.src=url;await img.decode();return img} finally{URL.revokeObjectURL(url)}
  }));
  const [canvas,c]=makeCanvas(1024,1024);
  c.drawImage(diffuse,0,0);
  const pixels=c.getImageData(0,0,1024,1024),data=pixels.data;
  for(let i=0;i<data.length;i+=4)for(let k=0;k<3;k++){
    const v=data[i+k]*tint[k];
    data[i+k]=name==='white_plaster_02'?v*.46+224*.54:v;
  }
  c.putImageData(pixels,0,0);
  const map=finalizeTex(canvas,true,repeat,repeat,aniso);
  const normalMap=new THREE.Texture(normals);
  normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;normalMap.repeat.set(repeat,repeat);
  normalMap.anisotropy=aniso;normalMap.needsUpdate=true;
  return {map,normalMap,normalScale:new THREE.Vector2(strength,strength)};
}
async function outdoorLight() {
  const raw=new RGBELoader().parse(await readAsset('scans/kloofendal_48d_partly_cloudy_hdri.hdr'));
  const tex=new THREE.DataTexture(raw.data,raw.width,raw.height,THREE.RGBAFormat,raw.type);
  tex.mapping=THREE.EquirectangularReflectionMapping;
  tex.colorSpace=THREE.LinearSRGBColorSpace;
  tex.flipY=true;tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  return tex;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalizeTex(canvas, isSRGB, repeatX = 1, repeatY = 1, maxAniso = 8) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Realistic corrugated clay/glazed pitched roof tiles PBR (color + bump + roughness) */
function createRoofTilePBR(baseHex, darkHex, highlightHex, maxAniso, seed) {
  const S = 256;
  const [cCol, ctxC] = makeCanvas(S, S);
  const [cBmp, ctxB] = makeCanvas(S, S);
  const rand = mulberry32(seed);

  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, S, S);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);

  // Vertical corrugated tile flutes (ridges & valleys)
  const cols = 16;
  const cw = S / cols;
  for (let i = 0; i < cols; i++) {
    const x = i * cw;
    const gC = ctxC.createLinearGradient(x, 0, x + cw, 0);
    gC.addColorStop(0.0, darkHex);
    gC.addColorStop(0.35, highlightHex);
    gC.addColorStop(0.65, baseHex);
    gC.addColorStop(1.0, darkHex);
    ctxC.fillStyle = gC;
    ctxC.fillRect(x, 0, cw, S);

    const gB = ctxB.createLinearGradient(x, 0, x + cw, 0);
    gB.addColorStop(0.0, '#3a3a3a');
    gB.addColorStop(0.45, '#dadada');
    gB.addColorStop(1.0, '#3a3a3a');
    ctxB.fillStyle = gB;
    ctxB.fillRect(x, 0, cw, S);
  }

  // Horizontal overlapping tile courses
  const rows = 12;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctxC.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctxC.fillRect(0, y, S, 2.5);
    ctxB.fillStyle = '#2c2c2c';
    ctxB.fillRect(0, y, S, 3);
    // Subtle per-tile weathering variation
    for (let c = 0; c < cols; c++) {
      const tint = (rand() - 0.5) * 0.12;
      ctxC.fillStyle = tint > 0 ? `rgba(255,248,238,${tint})` : `rgba(20,10,8,${-tint})`;
      ctxC.fillRect(c * cw, y, cw, rh);
    }
  }

  return {
    map: finalizeTex(cCol, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(cBmp, false, 1, 1, maxAniso),
  };
}

/** Story-aligned architectural facade PBR set (1 UV_U = 1 window bay, 1 UV_V = 1 floor) */
function createFacadePBR(opts, maxAniso) {
  const W = 256, H = 256;
  const [cCol, ctxC] = makeCanvas(W, H);
  const [cRgh, ctxR] = makeCanvas(W, H);
  const [cBmp, ctxB] = makeCanvas(W, H);
  const [cEmi, ctxE] = makeCanvas(W, H);
  const rand = mulberry32(opts.seed || 42);

  ctxC.fillStyle = opts.wallHex;
  ctxC.fillRect(0, 0, W, H);
  ctxR.fillStyle = '#d6d6d6';
  ctxR.fillRect(0, 0, W, H);
  ctxB.fillStyle = '#909090';
  ctxB.fillRect(0, 0, W, H);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, W, H);

  // Fine surface variation and contact darkening at window reveals.
  for(let i=0;i<5500;i++){
    ctxC.fillStyle=rand()>.49?'#fff3e414':'#63543612';
    ctxC.fillRect(rand()*W,rand()*H,1+rand()*1.8,1+rand()*1.2);
  }
  if (opts.brick) {
    const rows = 16, cols = 6;
    const rh = H / rows, cw = W / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const shade = Math.floor((rand() - 0.5) * 22);
        ctxC.fillStyle = `rgba(${shade > 0 ? 255 : 30},${shade > 0 ? 225 : 10},${shade > 0 ? 205 : 8},${Math.abs(shade) / 255})`;
        ctxC.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      }
      ctxC.fillStyle = 'rgba(230,224,214,0.30)';
      ctxC.fillRect(0, r * rh, W, 1.5);
      ctxB.fillStyle = '#5e5e5e';
      ctxB.fillRect(0, r * rh, W, 2);
    }
  } else {
    for (let i = 0; i < 800; i++) {
      const x = rand() * W, y = rand() * H;
      const v = rand() > 0.5 ? 255 : 0;
      ctxC.fillStyle = `rgba(${v},${v},${v},0.032)`;
      ctxC.fillRect(x, y, 3, 2);
    }
  }

  // Optional vertical pilasters (e.g. 新图书馆 white colonnade, 行政楼 terracotta pilasters)
  if (opts.pilasterHex) {
    ctxC.fillStyle = opts.pilasterHex;
    ctxC.fillRect(0, 0, 22, H);
    ctxC.fillRect(W - 22, 0, 22, H);
    ctxB.fillStyle = '#d4d4d4';
    ctxB.fillRect(0, 0, 22, H);
    ctxB.fillRect(W - 22, 0, 22, H);
  }

  // Floor slab spandrel band
  ctxC.fillStyle = opts.spandrelHex;
  ctxC.fillRect(0, 0, W, 26);
  ctxC.fillRect(0, H - 22, W, 22);
  ctxB.fillStyle = '#c8c8c8';
  ctxB.fillRect(0, 0, W, 24);
  ctxB.fillRect(0, H - 20, W, 20);

  const aoGrad = ctxC.createLinearGradient(0, 26, 0, 44);
  aoGrad.addColorStop(0, 'rgba(0,0,0,0.20)');
  aoGrad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctxC.fillStyle = aoGrad;
  ctxC.fillRect(0, 26, W, 18);

  const marginX = opts.curtainWall ? 8 : (opts.ribbon ? 6 : (opts.dorm ? 22 : 28));
  const winTop = opts.curtainWall ? 26 : 44;
  const winBot = opts.dorm ? H - 24 : (opts.curtainWall ? H - 24 : H - 62);
  const winW = W - marginX * 2;
  const winH = winBot - winTop;

  ctxC.save();
  ctxC.shadowBlur=9;ctxC.shadowOffsetY=5;ctxC.shadowColor='#3a2c2188';
  ctxC.fillStyle = opts.frameHex;
  ctxC.fillRect(marginX - 4, winTop - 4, winW + 8, winH + 8);
  ctxC.restore();
  ctxB.fillStyle = '#383838';
  ctxB.fillRect(marginX, winTop, winW, winH);

  const glassGrad = ctxC.createLinearGradient(0, winTop, 0, winBot);
  glassGrad.addColorStop(0, opts.glassTopHex || '#27435c');
  glassGrad.addColorStop(0.55, opts.glassMidHex || '#3f6382');
  glassGrad.addColorStop(1, opts.glassBotHex || '#1e3244');
  ctxC.fillStyle = glassGrad;
  ctxC.fillRect(marginX, winTop, winW, winH);

  ctxR.fillStyle = '#181818';
  ctxR.fillRect(marginX, winTop, winW, winH);

  ctxC.fillStyle = 'rgba(255,255,255,0.10)';
  ctxC.fillRect(marginX + 6, winTop + 6, winW - 12, winH * 0.24);

  const emGrad = ctxE.createLinearGradient(0, winTop, 0, winBot);
  emGrad.addColorStop(0, opts.nightHex || '#ffdd9e');
  emGrad.addColorStop(1, '#d99a4e');
  ctxE.fillStyle = emGrad;
  ctxE.fillRect(marginX + 3, winTop + 3, winW - 6, winH - 6);

  // Mullions
  ctxC.fillStyle = opts.frameHex;
  ctxR.fillStyle = '#888888';
  ctxE.fillStyle = '#000000';
  const vSplits = opts.curtainWall || opts.ribbon ? 3 : 2;
  for (let i = 1; i < vSplits; i++) {
    const mx = marginX + (winW * i) / vSplits - 2.5;
    ctxC.fillRect(mx, winTop, 5, winH);
    ctxR.fillRect(mx, winTop, 5, winH);
    ctxE.fillRect(mx, winTop, 5, winH);
  }
  const hY = winTop + winH * 0.34;
  ctxC.fillRect(marginX, hY, winW, 4);
  ctxR.fillRect(marginX, hY, winW, 4);
  ctxE.fillRect(marginX, hY, winW, 4);

  if (opts.dorm) {
    const railTop = winBot - winH * 0.42;
    ctxC.fillStyle = '#d4d8de';
    ctxC.fillRect(marginX - 2, railTop, winW + 4, 5);
    for (let bx = marginX + 8; bx < marginX + winW - 4; bx += 14) {
      ctxC.fillRect(bx, railTop, 2.5, winBot - railTop);
      ctxE.fillRect(bx, railTop, 2.5, winBot - railTop);
    }
  }

  ctxC.fillStyle = opts.sillHex || '#e2dfd8';
  ctxC.fillRect(marginX - 6, winBot + 2, winW + 12, 7);
  ctxB.fillStyle = '#e0e0e0';
  ctxB.fillRect(marginX - 6, winBot + 2, winW + 12, 7);

  return {
    map: finalizeTex(cCol, true, 1, 1, maxAniso),
    roughnessMap: finalizeTex(cRgh, false, 1, 1, maxAniso),
    bumpMap: finalizeTex(cBmp, false, 1, 1, maxAniso),
    emissiveMap: finalizeTex(cEmi, true, 1, 1, maxAniso),
  };
}

function createNoiseSurface(baseHex, speckDark, speckLight, count, tileGrid, maxAniso, seed) {
  const S = 256;
  const [cCol, ctxC] = makeCanvas(S, S);
  const [cBmp, ctxB] = makeCanvas(S, S);
  const rand = mulberry32(seed);

  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, S, S);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);

  for (let i = 0; i < count; i++) {
    const x = rand() * S, y = rand() * S;
    const r = 1 + rand() * 3.2;
    ctxC.fillStyle = rand() > 0.5 ? speckLight : speckDark;
    ctxC.fillRect(x, y, r, r);
    const b = Math.floor(110 + rand() * 38);
    ctxB.fillStyle = `rgb(${b},${b},${b})`;
    ctxB.fillRect(x, y, r, r);
  }

  if (tileGrid > 0) {
    const step = S / tileGrid;
    ctxC.strokeStyle = 'rgba(0,0,0,0.11)';
    ctxC.lineWidth = 2;
    ctxB.strokeStyle = '#4c4c4c';
    ctxB.lineWidth = 2;
    for (let k = 0; k <= tileGrid; k++) {
      const p = k * step;
      ctxC.beginPath(); ctxC.moveTo(p, 0); ctxC.lineTo(p, S); ctxC.stroke();
      ctxC.beginPath(); ctxC.moveTo(0, p); ctxC.lineTo(S, p); ctxC.stroke();
      ctxB.beginPath(); ctxB.moveTo(p, 0); ctxB.lineTo(p, S); ctxB.stroke();
      ctxB.beginPath(); ctxB.moveTo(0, p); ctxB.lineTo(S, p); ctxB.stroke();
    }
  }

  return {
    map: finalizeTex(cCol, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(cBmp, false, 1, 1, maxAniso),
  };
}

function createGrassPBR(baseHex, stripeRgba, maxAniso, seed) {
  const S = 256;
  const [cCol, ctxC] = makeCanvas(S, S);
  const [cBmp, ctxB] = makeCanvas(S, S);
  const rand = mulberry32(seed);

  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, S, S);
  ctxC.fillStyle = stripeRgba;
  ctxC.fillRect(0, 0, S * 0.5, S);

  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);
  for (let i = 0; i < 4200; i++) {
    const x = rand() * S, y = rand() * S;
    ctxC.fillStyle = rand() > 0.45 ? 'rgba(130,185,88,0.20)' : 'rgba(34,72,30,0.20)';
    ctxC.fillRect(x, y, 2, 4);
    const bv = Math.floor(96 + rand() * 64);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(x, y, 2, 3);
  }
  return {
    map: finalizeTex(cCol, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(cBmp, false, 1, 1, maxAniso),
  };
}

function createWoodPBR(baseHex, grainHex, maxAniso, seed) {
  const S = 256;
  const [cCol, ctxC] = makeCanvas(S, S);
  const [cBmp, ctxB] = makeCanvas(S, S);
  const rand = mulberry32(seed);
  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, S, S);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    ctxC.fillStyle = grainHex;
    ctxC.globalAlpha = 0.08 + rand() * 0.14;
    ctxC.fillRect(0, y, S, 1 + rand() * 1.5);
    const b = Math.floor(116 + rand() * 24);
    ctxB.fillStyle = `rgb(${b},${b},${b})`;
    ctxB.fillRect(0, y, S, 2);
  }
  ctxC.globalAlpha = 1.0;
  return {
    map: finalizeTex(cCol, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(cBmp, false, 1, 1, maxAniso),
  };
}

function createWaterBump(maxAniso) {
  const S = 256;
  const [cBmp, ctxB] = makeCanvas(S, S);
  const img = ctxB.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      const w =
        Math.sin(u * 4 + Math.cos(v * 3)) * 0.4 +
        Math.cos(v * 6 - u * 2) * 0.35 +
        Math.sin((u + v) * 8) * 0.25;
      const val = Math.max(0, Math.min(255, Math.floor(128 + w * 95)));
      const idx = (y * S + x) * 4;
      d[idx] = d[idx + 1] = d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }
  ctxB.putImageData(img, 0, 0);
  return finalizeTex(cBmp, false, 2, 2, maxAniso);
}

export async function buildCampusMaterialLibrary(renderer) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const [grass,street,plaster,bark,paving,environment]=await Promise.all([
    scanned('grass_ground',maxAniso,[.79,1.37,.89],.43,.67),
    scanned('asphalt_02',maxAniso,[1.02,1.04,1.16],.35,1.75),
    scanned('white_plaster_02',maxAniso,[1.62,1.65,1.72],.24,.38),
    scanned('japanese_camphor_bark',maxAniso,[.77,.76,.76],.75,1),
    scanned('concrete_pavement',maxAniso,[1.51,1.59,1.69],.46,.8),
    renderer.isWebGLRenderer?outdoorLight():null,
  ]);
  bark.map.repeat.y=bark.normalMap.repeat.y=3;
  // Signature MJU pitched clay roof tiles
  const roofTerracotta = createRoofTilePBR('#b84d38', '#8c3424', '#cf654e', maxAniso, 301);
  const roofSkyBlue = createRoofTilePBR('#6caad6', '#4a85b0', '#8ec4e8', maxAniso, 302);
  const roofCharcoal = createRoofTilePBR('#3f444e', '#282c34', '#565d6a', maxAniso, 303);

  // District-specific Minjiang University facade presets
  const facadePresets = {
    bldg_teach:        { wallHex: '#ebd9b3', spandrelHex: '#f1efe9', frameHex: '#353e47', ribbon: true, glassTopHex: '#28455e', glassMidHex: '#436988', seed: 11 },
    bldg_college:      { wallHex: '#c7755d', spandrelHex: '#e9e4db', frameHex: '#382d2a', brick: true, glassTopHex: '#2a465e', glassMidHex: '#426582', seed: 22 },
    bldg_library:      { wallHex: '#efede7', spandrelHex: '#dcd9d0', pilasterHex: '#f6f5f0', frameHex: '#2f3945', glassTopHex: '#26496b', glassMidHex: '#4c7ba3', seed: 55 },
    bldg_library_old:  { wallHex: '#eac687', spandrelHex: '#faf5e8', frameHex: '#d7e1df', glassTopHex: '#2b4f6e', glassMidHex: '#5080a8', seed: 56 },
    bldg_neo_chinese:  { wallHex: '#e4d7b6', spandrelHex: '#f4ead2', frameHex: '#686455', glassTopHex: '#25394a', glassMidHex: '#3d586e', seed: 57 },
    bldg_admin:        { wallHex: '#eee9df', spandrelHex: '#e2dcd2', pilasterHex: '#be5b45', frameHex: '#3b302b', glassTopHex: '#29455e', glassMidHex: '#446a88', seed: 88 },
    bldg_concert:      { wallHex: '#e9ecef', spandrelHex: '#c8cdd3', frameHex: '#26303a', curtainWall: true, glassTopHex: '#203b54', glassMidHex: '#3c678c', seed: 61 },
    bldg_concert_warm: { wallHex: '#e5d0a4', spandrelHex: '#cdc4b0', frameHex: '#393732', ribbon: true, seed: 62 },
    bldg_dorm:         { wallHex: '#f3eeea', spandrelHex: '#a8b1bd', frameHex: '#626d79', dorm: true, glassTopHex: '#2f4960', glassMidHex: '#496780', seed: 33 },
    bldg_canteen:      { wallHex: '#ecebe7', spandrelHex: '#c5c7ca', frameHex: '#323840', ribbon: true, seed: 44 },
    bldg_sport:        { wallHex: '#dee4e8', spandrelHex: '#6c7c88', frameHex: '#26333d', curtainWall: true, seed: 66 },
    bldg_lab:          { wallHex: '#e4e8ec', spandrelHex: '#aeb9c4', frameHex: '#2b3742', curtainWall: true, seed: 77 },
    bldg_gate:         { wallHex: '#efece4', spandrelHex: '#d9d4c8', frameHex: '#3f352e', seed: 85 },
    bldg_service:      { wallHex: '#d7d8d5', spandrelHex: '#a9aba8', frameHex: '#3f4245', seed: 99 },
    bldg_other:        { wallHex: '#dadbd8', spandrelHex: '#abadaa', frameHex: '#3f4245', seed: 101 },
  };

  const facadeTex = {};
  for (const [k, cfg] of Object.entries(facadePresets)) {
    facadeTex[k] = createFacadePBR(cfg, maxAniso);
  }


  const turfTex = createGrassPBR('#3d964b', 'rgba(118, 206, 118, 0.22)', maxAniso, 78);
  const groundTex = createNoiseSurface('#c9c8bf', 'rgba(80,78,70,0.07)', 'rgba(255,252,240,0.10)', 2000, 4, maxAniso, 201);
  const plazaTex = createNoiseSurface('#dad5cb', 'rgba(78,72,64,0.09)', 'rgba(255,252,246,0.12)', 1800, 8, maxAniso, 211);


  const tileTex = createNoiseSurface('#eceae4', 'rgba(100,98,92,0.06)', 'rgba(255,255,255,0.12)', 900, 4, maxAniso, 204);

  const roofFlatTex = createNoiseSurface('#a6aab0', 'rgba(30,32,36,0.13)', 'rgba(220,224,230,0.10)', 1600, 2, maxAniso, 206);
  const woodDoorTex = createWoodPBR('#8f6340', '#54351e', maxAniso, 207);
  const woodDeskTex = createWoodPBR('#cfa978', '#9c7448', maxAniso, 208);
  const trackTex = createNoiseSurface('#bc4b3a', 'rgba(70,20,16,0.14)', 'rgba(255,190,170,0.10)', 2000, 0, maxAniso, 209);
  const courtRedTex = createNoiseSurface('#c86353', 'rgba(70,22,18,0.10)', 'rgba(255,210,196,0.08)', 1400, 0, maxAniso, 212);
  const courtBlueTex = createNoiseSurface('#4894c2', 'rgba(18,45,70,0.10)', 'rgba(210,235,255,0.08)', 1400, 0, maxAniso, 213);
  const waterBump = createWaterBump(maxAniso);

  const dynamicHandles = {
    waterMats: [],
    facadeMats: [],
    lampGlowMats: [],
    ceilingLightMats: [],
    glassMats: [],
    waterBump,
  };

  const shared = new Map();
  function upgradeMaterial(mat) {
    if (!mat?.name) return mat;
    if (!shared.has(mat.name)) shared.set(mat.name, createMaterial(mat));
    return shared.get(mat.name);
  }
  function createMaterial(mat) {
    if (!mat || !mat.name) return mat;
    const name = mat.name;

    // Pitched roof tiles (gentle anti-moiré bumpScale to stay crisp without distant sparkle)
    if (name === 'hip_terracotta') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: roofTerracotta.map, bumpMap: roofTerracotta.bumpMap, bumpScale: 0.055, roughness: 0.78, metalness: 0.03,
      });
    }
    if (name === 'hip_skyblue') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: roofSkyBlue.map, bumpMap: roofSkyBlue.bumpMap, bumpScale: 0.055, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.75,
      });
    }
    if (name === 'hip_charcoal') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: roofCharcoal.map, bumpMap: roofCharcoal.bumpMap, bumpScale: 0.055, roughness: 0.80, metalness: 0.04,
      });
    }

    if (facadeTex[name]) {
      const ft = facadeTex[name];
      const m = new THREE.MeshStandardMaterial({
        name,
        color: 0xffffff,
        map: ft.map,
        roughnessMap: ft.roughnessMap,
        roughness: 1.0,
        metalness: 0.06,
        bumpMap: ft.bumpMap,
        bumpScale: 0.04,
        emissive: new THREE.Color(0xffe1a8),
        emissiveMap: ft.emissiveMap,
        emissiveIntensity: 0.0,
        envMapIntensity: 0.82,
      });
      dynamicHandles.facadeMats.push(m);
      return m;
    }

    if (name === 'env_ground') return new THREE.MeshStandardMaterial({ name, color: 0x899578, map: grass.map, roughness:.96 });
    if (name === 'water') {
      const m = new THREE.MeshPhysicalMaterial({
        name,
        color: new THREE.Color(0x327673),
        roughness: 0.09,
        metalness: 0.12,
        clearcoat: 0.22,
        clearcoatRoughness: 0.08,
        bumpMap: waterBump,
        bumpScale: 0.21,
        envMapIntensity: 0.54,
      });
      dynamicHandles.waterMats.push(m);
      return m;
    }

    if (name === 'green_lawn') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xd9dfcb, ...grass, roughness: 0.94,
      });
    }
    if (name === 'court_turf') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: turfTex.map, bumpMap: turfTex.bumpMap, bumpScale: 0.05, roughness: 0.90,
      });
    }
    if (name === 'court_red') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: courtRedTex.map, bumpMap: courtRedTex.bumpMap, bumpScale: 0.03, roughness: 0.80,
      });
    }
    if (name === 'court_blue') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: courtBlueTex.map, bumpMap: courtBlueTex.bumpMap, bumpScale: 0.03, roughness: 0.78,
      });
    }
    if (name === 'granite_path' || name === 'red_pavers' || name === 'cream_stone') {
      const color = {granite_path:0xc8c8c4, red_pavers:0xdb8065, cream_stone:0xfffcf1}[name];
      const tile = name === 'cream_stone' ? groundTex : plazaTex;
      return new THREE.MeshStandardMaterial({
        name, color, map:tile.map, bumpMap:tile.bumpMap, bumpScale:0.055, roughness:0.86,
        normalMap:paving.normalMap,normalScale:paving.normalScale,
      });
    }
    if (name === 'yzdm_plaza' || name === 'bridge_deck') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: plazaTex.map, bumpMap: plazaTex.bumpMap, bumpScale: 0.04, roughness: 0.86,
      });
    }
    if (name === 'ground_base') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: groundTex.map, bumpMap: groundTex.bumpMap, bumpScale: 0.04, roughness: 0.92,
      });
    }
    if (name === 'road_asphalt' || name === 'parking_pad' || name === 'env_road_asphalt') {
      return new THREE.MeshStandardMaterial({
        name,
        color: name === 'env_road_asphalt' ? 0xd2d6dc : (name === 'parking_pad' ? 0xc8ccd2 : 0xffffff),
        ...street,
        roughness: 0.88,
      });
    }
    if (name === 'pool') {
      return new THREE.MeshPhysicalMaterial({name,color:0x2e7378,roughness:.14,metalness:.22,bumpMap:waterBump,bumpScale:.2,clearcoat:.23});
    }
    if (name === 'blue_glaze' || name === 'lab_glass') {
      return new THREE.MeshStandardMaterial({
        name,color:0x436d7c,metalness:.38,roughness:.15,envMapIntensity:1.15});
    }
    if (['ashlar','champagne','gym_brick','hotel_white','sand_pillar','limestone','sandstone'].includes(name)) {
      return new THREE.MeshStandardMaterial({name,color:mat.color,...plaster,roughness:.79});
    }
    if (name==='park_path' || name==='road_sidewalk' || name==='podium_stone') {
      return new THREE.MeshStandardMaterial({name,...paving,roughness:.79});
    }

    if (name === 'track_red') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: trackTex.map, bumpMap: trackTex.bumpMap, bumpScale: 0.04, roughness: 0.84,
      });
    }
    if (name === 'corridor_tile') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: tileTex.map, bumpMap: tileTex.bumpMap, bumpScale: 0.025, roughness: 0.36, metalness: 0.05, envMapIntensity: 0.75,
      });
    }
    if (name === 'ext_wall' || name === 'int_wall' || name === 'ext_wall_library' || name === 'ext_wall_teach' || name === 'ext_wall_concert') {
      const tintMap = {
        ext_wall: 0xe9e4da,
        ext_wall_library: 0xf4f2ec,
        ext_wall_teach: 0xf4cc8e,
        ext_wall_concert: 0xeef1f4,
        int_wall: 0xf5f3ee,
      };
      return new THREE.MeshStandardMaterial({
        name,
        color: tintMap[name] || 0xf0eee8,
        ...plaster,
        roughness: 0.80,
      });
    }
    if (name.startsWith('roof_')) {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: roofFlatTex.map, bumpMap: roofFlatTex.bumpMap, bumpScale: 0.04, roughness: 0.88,
      });
    }
    if (name === 'door_wood' || name === 'furniture_wood') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: woodDoorTex.map, bumpMap: woodDoorTex.bumpMap, bumpScale: 0.025, roughness: 0.56,
      });
    }
    if (name === 'furniture_desk') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xffffff, map: woodDeskTex.map, bumpMap: woodDeskTex.bumpMap, bumpScale: 0.02, roughness: 0.50,
      });
    }
    if (name === 'glass_teal') {
      return new THREE.MeshStandardMaterial({
        name, color:0x468384, roughness:.12, metalness:.32, envMapIntensity:.92,
        transparent:true, opacity:.77, side:THREE.DoubleSide
      });
    }
    if (name === 'window_glass') {
      const m = new THREE.MeshPhysicalMaterial({
        name,
        color: new THREE.Color(0x486778),
        roughness: 0.06,
        metalness: 0.14,
        transparent: true,
        opacity: 0.81,
        clearcoat: 0.15,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
        envMapIntensity: 0.96,
      });
      dynamicHandles.glassMats.push(m);
      return m;
    }
    if (name === 'lamp_glow') {
      const m = new THREE.MeshStandardMaterial({
        name, color: 0xfff4d6, emissive: new THREE.Color(0xffd27a), emissiveIntensity: 0.35, roughness: 0.25,
      });
      dynamicHandles.lampGlowMats.push(m);
      return m;
    }
    if (name === 'ceiling_light') {
      const m = new THREE.MeshStandardMaterial({
        name, color: 0xffffff, emissive: new THREE.Color(0xf6f9ee), emissiveIntensity: 0.9, roughness: 0.2,
      });
      dynamicHandles.ceilingLightMats.push(m);
      return m;
    }
    return mat;
  }

  const FLAT_GROUND_MATS = new Set([
    'bank', 'env_ground', 'ground_base', 'green_lawn', 'yzdm_plaza', 'water',
    'road_asphalt', 'env_road_asphalt', 'road_sidewalk', 'road_marking',
    'track_red', 'parking_pad', 'court_turf', 'court_red', 'court_blue',
    'court_apron', 'court_line',
  ]);

  const GROUND_OFFSET = {
    env_ground: 4,
    ground_base: 3,
    env_road_asphalt: 2,
    green_lawn: 1,
    water: 0,
    yzdm_plaza: -1,
    road_sidewalk: -1.5,
    parking_pad: -2,
    road_asphalt: -2.5,
    court_apron: -3,
    track_red: -3.5,
    road_marking: -4,
    court_turf: -4,
    court_red: -4,
    court_blue: -4,
    court_line: -5,
  };

  function applyToObject(root, { castShadow = true, receiveShadow = true } = {}) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const matName = obj.material?.name || '';
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(upgradeMaterial);
      } else {
        obj.material = upgradeMaterial(obj.material);
      }
      // Apply tiered polygonOffset on ground layers to completely eliminate Z-fighting flicker
      if (matName in GROUND_OFFSET) {
        const off = GROUND_OFFSET[matName];
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m) {
            m.polygonOffset = true;
            m.polygonOffsetFactor = off;
            m.polygonOffsetUnits = off;
          }
        }
      }
      const isGlassOrLight = matName === 'window_glass' || matName === 'glass_teal' || matName === 'ceiling_light';
      obj.castShadow = castShadow && !FLAT_GROUND_MATS.has(matName) && !isGlassOrLight;
      obj.receiveShadow = receiveShadow;
    });
  }

  return { applyToObject, dynamicHandles, bark, environment };
}
