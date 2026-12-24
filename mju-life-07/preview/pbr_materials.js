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
import {housingMaterial} from './residences.js';
import {addParking} from './parking.js';
import {aggregate} from './stone.js';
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
    // The scan has deep black fissures. Compress its darkest values to
    // match the relatively even, fine aggregate seen on the campus avenue.
    if(name==='asphalt_02')data[i+k]=v*.62+(.38*[94,97,102][k]);
    else data[i+k]=name==='white_plaster_02'?v*.56+224*.44:v;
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
    scanned('grass_ground',maxAniso,[.79,1.37,.89],.55,.67),
    scanned('asphalt_02',maxAniso,[.98,1.00,1.05],.42,1.75),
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
    fieldLight: {value:0},
    facadeMats: [],
    lampGlowMats: [],
    ceilingLightMats: [],
    glassMats: [],
    waterBump,
  };

  const shared = new Map();
  function upgradeMaterial(mat) {
    if (!mat?.name) return mat;
    if (!shared.has(mat.name)) {
      const material=createMaterial(mat);
      if(/^(pitch_|ochre_turf|court_line|track_red|river_boards|seat_|jump_sand|rostrum_red)/.test(mat.name)){
        // Ground light pools without additional shadow maps or per-lamp draw calls.
        const timber=mat.name==='river_boards';
        material.customProgramCacheKey=()=>timber?'handrail':'stadium';
        material.onBeforeCompile=shader=>{
          shader.uniforms.fieldLight=dynamicHandles.fieldLight;
          shader.vertexShader='varying vec2 groundXZ;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>','#include <begin_vertex>\n groundXZ=(modelMatrix * vec4(position,1.)).xz;');
          const pool=timber?
            'vec3(1.0,.59,.21) * (.23+.57*pow(abs(2.*vMapUv.x-1.)*.49,2.))':
            `vec3(.98,1.,.95) * (
              fieldPool(groundXZ-vec2(518.8,211.),vec2(49.,35.),1.) +
              fieldPool(groundXZ-vec2(134.2,684.),vec2(49.,35.),0.) +
              .62*fieldPool(groundXZ-vec2(-414.,-332.),vec2(27.,21.),0.))`;
          shader.fragmentShader=`
            varying vec2 groundXZ;
            uniform float fieldLight;
            float fieldPool(vec2 p,vec2 mast,float middle){
              vec2 d=abs(p);
              float a=length((d-mast)*vec2(.86,1.1));
              float b=length(d-vec2(mast.x,0.));
              return (.39+.57*(1.-smoothstep(0.,50.,a))+.29*middle*(1.-smoothstep(0.,27.,b)))*
                     (1.-smoothstep(1.,1.34,length(vec2(d.x,max(0.,d.y-mast.y))/mast.x)));
            }\n`+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            ${/^pitch_(grass|green)$/.test(mat.name)?`
              // Alternating mowed turf stripes + subtle natural wear patches seen in campus drone shots.
              float stripe=smoothstep(-.15,.15,sin(groundXZ.y*.58));
              float wear=sin(groundXZ.x*.09+groundXZ.y*.07)*cos(groundXZ.x*.05-groundXZ.y*.11);
              diffuseColor.rgb*=mix(vec3(.92,.95,.88),vec3(1.06,1.04,.96),stripe)*(.96+.04*wear);
            `:''}
          `).replace('#include <emissivemap_fragment>',
              '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * fieldLight * '+pool+';');
        };
      }
      shared.set(mat.name,material);
    }
    return shared.get(mat.name);
  }
  function createMaterial(mat) {
    if (!mat || !mat.name) return mat;
    const name = mat.name;
    if(name==='river_boards'){
      const [canvas,ctx]=makeCanvas(1024,512), rand=mulberry32(1582);
      for(let j=0;j<16;j++){
        const y=j*32;
        ctx.fillStyle='hsl('+(26+rand()*5)+',34%,'+(42+rand()*11)+'%)';
        ctx.fillRect(0,y,1024,32);
        for(let n=0;n<220;n++){
          ctx.fillStyle=rand()>.5?'#582e181d':'#f7cfa117';
          ctx.fillRect(rand()*1120-96,y+rand()*31,rand()*240,.75);
        }
        ctx.fillStyle='#382a20';ctx.fillRect(0,y,1024,2);
        ctx.fillStyle='#ffeecc66';ctx.fillRect(0,y+2,1024,1);
        for(const x of [31,490,997])for(const dy of [9,25]){
          ctx.fillStyle='#422f23';ctx.beginPath();ctx.arc(x,y+dy,1.9,0,Math.PI*2);ctx.fill();
        }
      }
      const map=finalizeTex(canvas,true,1,1,maxAniso);
      return new THREE.MeshStandardMaterial({name,map,bumpMap:map,bumpScale:.033,roughness:.75});
    }
    if(name==='bridge_rail'){
      const grain=aggregate([200,198,191],.54);
      grain.repeat.set(.98,.98);
      return new THREE.MeshStandardMaterial({name,map:grain,bumpMap:grain,bumpScale:.038,roughness:.88});
    }
    if(name==='river_rail'||name==='dining_glass'){
      const m=new THREE.MeshStandardMaterial({name,color:name==='river_rail'?0x423a34:0x517374,
        roughness:name==='river_rail'?.45:.2,metalness:.28,envMapIntensity:1.13});
      if(name==='dining_glass')dynamicHandles.glassMats.push(m);
      return m;
    }
    if(name==='dining_sign'){
      const [canvas,c]=makeCanvas(384,512);
      c.fillStyle='#363532';c.fillRect(0,0,384,512);
      for(let y=0;y<512;y+=10){c.fillStyle='#262522';c.fillRect(0,y,384,3)}
      c.fillStyle='#9c3b26';c.beginPath();c.arc(192,181,50,0,Math.PI*2);c.fill();
      c.textAlign='center';c.fillStyle='#fff4d2';c.font='bold 64px KaiTi,serif';c.fillText('菊',192,201);
      c.font='bold 62px Microsoft YaHei,sans-serif';c.fillText('菊园餐厅',192,325);
      c.font='23px Arial';c.fillText('JUYUAN  ·  04',192,378);
      return new THREE.MeshStandardMaterial({name,map:finalizeTex(canvas,true,1,1,maxAniso),roughness:.81});
    }
    if(name==='field_led'){
      const m=new THREE.MeshStandardMaterial({name,color:0xf6fcff,emissive:0xe7f4ff,roughness:.2});
      dynamicHandles.lampGlowMats.push(m);return m;
    }
    if(['hall_doors','hall_glass','hall_window'].includes(name))return housingMaterial(name,maxAniso);
    if(name==='hall_lobby')return new THREE.MeshStandardMaterial({name,color:0x426061,metalness:.56,roughness:.13,envMapIntensity:1.85});
    if(/^(hall_|pier_)/.test(name)){
      // Aerial-matched campus dormitory district colorways:
      // Juyuan (qiushi/mingda): crisp off-white walls + signature royal navy blue accents.
      // Meiyuan (xinghe/bolan): warm cream-ochre walls + terracotta-ochre piers.
      // Lide & Yuying (Zones 1-2): bright cream/ivory walls + brick-terracotta trim.
      const dormColors={
        hall_qiushi:0xe9ede8, pier_qiushi:0x223e6b,
        hall_mingda:0xeaece7, pier_mingda:0x244270,
        hall_xinghe:0xe5d6b6, pier_xinghe:0xa15c3c,
        hall_bolan:0xe3d4b4,  pier_bolan:0x9c5739,
        hall_lide:0xebe7de,   pier_lide:0x954231,
        hall_yuying:0xe7d8bc, pier_yuying:0xa8613b,
        hall_new:0xdac398,    pier_new:0x52372c,
        hall_staff:0xe2dfd5,  pier_staff:0x4b565e,
      };
      const tint=dormColors[name];
      return new THREE.MeshStandardMaterial({name,color:tint??mat.color,...plaster,roughness:.80});
    }
    if(name==='dorm_rail')return new THREE.MeshStandardMaterial({name,color:0xc9d0ce,metalness:.36,roughness:.44});

    if(name==='class_ceiling'){
      const [c,ctx]=makeCanvas(128,128);
      ctx.fillStyle='#eef1f4';ctx.fillRect(0,0,128,128);
      ctx.strokeStyle='#aebbbd';ctx.strokeRect(.5,.5,127,127);
      return new THREE.MeshStandardMaterial({name,map:finalizeTex(c,true,1.64,1.64,maxAniso),
        roughness:.8,emissive:0xc2d5df,emissiveIntensity:.22});
    }
    if(name==='class_panel'){
      const [c,ctx]=makeCanvas(512,320);
      const sky=ctx.createLinearGradient(40,0,448,293);
      sky.addColorStop(0,'#d0e9fb');sky.addColorStop(.52,'#6286da');sky.addColorStop(1,'#253972');
      ctx.fillStyle=sky;ctx.fillRect(0,0,512,320);
      for(let j=0;j<5;j++){
        ctx.fillStyle='rgba(17,51,117,.26)';
        ctx.beginPath();ctx.moveTo(0,320);
        for(let i=0;i<=512;i+=4)ctx.lineTo(i,160+25*j+34*Math.sin(i*.016+j*.88)+8*Math.cos(i*.079+j));
        ctx.lineTo(512,320);ctx.fill();
      }
      const map=finalizeTex(c,true,1/2.02,1/1.34,maxAniso);
      return new THREE.MeshStandardMaterial({name,map,emissiveMap:map,emissive:0xabbdf6,emissiveIntensity:.64,roughness:.24});
    }
    if(name==='class_floor'||name==='class_gray'||name==='class_oak'){
      const [c,ctx]=makeCanvas(256,256);
      ctx.fillStyle='#f4f5f6';ctx.fillRect(0,0,256,256);
      const rand=mulberry32(275);
      for(let j=0;j<2400;j++){
        ctx.fillStyle='rgba(32,42,69,'+(.04+rand()*.16)+')';
        ctx.fillRect(rand()*256,rand()*256,1,1.4);
      }
      if(name==='class_oak')for(let i=1;i<256;i+=6){
        ctx.fillStyle='#5b4a283c';ctx.fillRect(i,0,1,256);
      }
      return new THREE.MeshStandardMaterial({name,color:mat.color,map:finalizeTex(c,true,1,1,maxAniso),roughness:.68});
    }

    // Pitched roof tiles (gentle anti-moiré bumpScale to stay crisp without distant sparkle)
    if (name === 'hip_terracotta') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xf4ded4, map: roofTerracotta.map, bumpMap: roofTerracotta.bumpMap, bumpScale: 0.068, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.65,
      });
    }
    if (name === 'hip_skyblue') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xf0f7ff, map: roofSkyBlue.map, bumpMap: roofSkyBlue.bumpMap, bumpScale: 0.068, roughness: 0.62, metalness: 0.06, envMapIntensity: 0.92,
      });
    }
    if (name === 'hip_charcoal') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xebeef2, map: roofCharcoal.map, bumpMap: roofCharcoal.bumpMap, bumpScale: 0.068, roughness: 0.74, metalness: 0.06, envMapIntensity: 0.65,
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
        color: new THREE.Color(0x1b3a32),
        roughness: 0.055,
        metalness: 0.14,
        clearcoat: 0.45,
        clearcoatRoughness: 0.06,
        bumpMap: waterBump,
        bumpScale: 0.18,
        envMapIntensity: 0.96,
      });
      dynamicHandles.waterMats.push(m);
      return m;
    }

    if (name === 'green_lawn') {
      return new THREE.MeshStandardMaterial({
        name, color: 0xcbd5b8, ...grass, roughness: 0.94,
      });
    }
    if (name==='pitch_grass'||name==='pitch_green'||name==='pitch_dark'||name==='ochre_turf') {
      const tint={pitch_grass:0xc9d796,pitch_green:0xbcd08a,pitch_dark:0x86ab7c,ochre_turf:0xd9c57e};
      return new THREE.MeshStandardMaterial({name,color:tint[name],...grass,roughness:.93});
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
    if (name === 'stair_green') {
      const [c,ctx]=makeCanvas(384,768);
      const grad=ctx.createLinearGradient(0,0,0,768);
      grad.addColorStop(0,'#83bab6');grad.addColorStop(.64,'#21725b');grad.addColorStop(1,'#346e69');
      ctx.fillStyle=grad;ctx.fillRect(0,0,384,768);
      const rand=mulberry32(181);
      for(let j=0;j<12;j++)for(let i=0;i<6;i++){
        ctx.fillStyle='rgba(10,50,44,'+rand()*.3+')';
        ctx.fillRect(i*64,j*64,64,64);
      }
      const map=finalizeTex(c,true,1,1,maxAniso);
      return new THREE.MeshStandardMaterial({name,map,metalness:.17,roughness:.145,
        emissiveMap:map,emissive:0x82c3be,emissiveIntensity:.13,envMapIntensity:1.38});
    }
    if (name === 'stair_green') {
      return new THREE.MeshStandardMaterial({name,color:0x287161,metalness:.47,
        roughness:.155,envMapIntensity:1.64});
    }
    if (name === 'glass_teal') {
      return new THREE.MeshStandardMaterial({
        name, color:0x629e9b, roughness:.16, metalness:.29, envMapIntensity:1.18,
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
    'road_asphalt', 'env_road_asphalt', 'road_sidewalk', 'road_marking', 'road_marking_yellow',
    'track_red', 'parking_pad', 'court_turf', 'court_red', 'court_blue',
    'court_apron', 'court_line', 'pitch_grass','pitch_green','pitch_dark',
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
    track_red: -2.6,
    pitch_grass:-3.5, pitch_green:-3.5, pitch_dark:-4,
    road_marking: -4,
    road_marking_yellow: -4,
    court_turf: -4,
    court_red: -4,
    court_blue: -4,
    court_line: -5,
  };

  function applyToObject(root, { castShadow = true, receiveShadow = true } = {}) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const matName = obj.material?.name || '';
      if(matName==='stair_green'){
        // Project all four storeys onto a continuous glass elevation.
        const {uv,position}=obj.geometry.attributes;
        for(let i=0;i<position.count;i++)uv.setXY(i,uv.getX(i)/6.76,(position.getY(i)-.24)/13.2);
      }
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
    if(root.getObjectByName('B04047_Juyuan'))addParking(root);
  }

  return { applyToObject, dynamicHandles, bark, grass, environment };
}
