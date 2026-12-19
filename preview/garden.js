import * as T from 'three';
import {broadleafGeometry,twigMaterial,localBatches} from './trees.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function seeded() {
  let seed = 1958;
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

// Irregular clustered crowns share geometry. Darken the underside and vary branches
// per species, then vary height, yaw and foliage colour at each planting point.
function crown(random, pine, shrub, detail=false) {
  const clusters = [];
  const count = pine ? 3 : shrub ? 1 : 5;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const r = (i ? 1.96 : 2.78) * (0.94 + random() * 0.26);
    const part = pine ? new T.ConeGeometry(2.75 - i * 0.42, 5.4, 8, 1).toNonIndexed()
      : new T.IcosahedronGeometry(shrub?3.6:r, detail?2:0);
    if (pine) part.translate(0, 4.8 + 1.92*i, 0);
    else {
      part.scale(1, i ? 1.08 : 1.16, 1);
      part.translate(i ? Math.cos(a)*2 : 0, i ? 5.2 + random()*1.65 : 7.35, i ? Math.sin(a)*2 : 0);
    }
    const v = part.attributes.position;
    const colors = [];
    const tint = 0.8 + random()*0.24;
    for (let j=0; j<v.count; j++) {
      const x=v.getX(j), y=v.getY(j), z=v.getZ(j);
      const speckle=detail?.89+.18*Math.sin(x*19+y*15+z*6):1;
      const f = Math.min(0.97, (0.25 + (y-2.2)*0.125)*tint*speckle);
      colors.push(f * (0.89 + 0.13*f), f, f * (1.22 - f*0.2));
      const d = pine ? 1 : 1 + Math.sin(3*x+5*z+2*y)*(detail?.114:.069);
      v.setXYZ(j, x*d, y, z*d);
      // Smooth a portion of the flat normals for soft, round treetops.
      if (!pine) {
        const n=part.attributes.normal;
        const dir=new T.Vector3(x, y-5.5, z).normalize();
        dir.lerp(new T.Vector3().fromBufferAttribute(n,j),0.45).normalize();
        n.setXYZ(j,dir.x,dir.y,dir.z);
      }
    }
    part.setAttribute('color', new T.Float32BufferAttribute(colors.map(x=>Math.min(1,x)),3));
    clusters.push(part);
  }
  return mergeGeometries(clusters);
}

// Broadleaf trees at the pedestrian viewpoints share one dappled texture.
function canopyTexture() {
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const ctx=c.getContext('2d'), rand=seeded();
  ctx.fillStyle='#e2e9d6';ctx.fillRect(0,0,512,256);
  for(let k=0;k<7800;k++){
    const x=rand()*512,y=rand()*256,t=rand(),r=1.5+rand()*5;
    ctx.fillStyle=t<.3?'#47553455':t<.6?'#fffddc80':'#fafde94a';
    ctx.beginPath();ctx.ellipse(x,y,r,.5*r,rand()*Math.PI,0,2*Math.PI);ctx.fill();
  }
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=T.RepeatWrapping;
  return tex;
}

function blob() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d'), grad = ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#ffffff'); grad.addColorStop(0.48,'#ffffff99'); grad.addColorStop(1,'#ffffff00');
  ctx.fillStyle = grad; ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
}

function mountainRange(scene, random) {
  // Distant landforms for the horizon only. No elevation data is used inside campus.
  const points = [], colors = [], indices = [];
  for (let i=0; i<360; i++) {
    const a=i*Math.PI/180, d=1670+180*Math.sin(a*5);
    const height = 260+68*Math.sin(6*a)+44*Math.cos(13*a)+29*Math.cos(21*a)+random()*17;
    for(let j=0; j<3; j++) {
      const r=d+230*j;
      points.push(r*Math.cos(a), j===2 ? height : j ? height*.48 : -9, r*Math.sin(a));
      colors.push(0.105+j*0.02,0.28+j*0.028,0.28+j*0.048);
      const p=i*3+j, n=((i+1)%360)*3+j;
      if (j<2) indices.push(p,p+1,n,n,p+1,n+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points,3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  const hills=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.64}));
  scene.add(hills);
  const floor = new T.Mesh(new T.CircleGeometry(2650,90),new T.MeshLambertMaterial({color:0x58723e}));
  floor.rotation.x=-Math.PI/2; floor.position.y=-0.33;
  scene.add(floor);
}

export function plantGarden(scene, points, grovePoints, lamps, bark) {
  const random=seeded(), garden=new T.Group();
  garden.name='青芝河与中央花园';
  scene.add(garden);
  const avenue=[], hardwood=[], pines=[], shrubs=[], trunks=[], shadows=[], flowers=[];
  for (const [x,z,k,type] of points) {
    const pine = type===3 || (type===0 && random()<0.08);
    const h = k * (type===1 ? 0.88 : type===2 ? 1.12 : 1.02);
    const data = {x,z,h,angle:random()*6.28};
    trunks.push(data);
    shadows.push({...data,h:pine?h*0.72:h});
    if(pine) pines.push(data);
    else if(type===4 || (x>230 && x<385 && z>80 && z<340) ||
            (Math.abs(x)<92 && Math.abs(z)<76) || Math.hypot(x-460,z-815)<62) avenue.push(data);
    else if ((type===1 || type===2 || Math.hypot(x-138,z-243)<150) && random()<0.137) flowers.push(data);
    else hardwood.push(data);
    if (type!==1 && random()<0.65) {
      const a = data.angle;
      for(let i=0;i<3;i++) shrubs.push({
        x:x+Math.sin(a+i)*1.78, z:z+Math.cos(a+i)*1.78,
        h:0.22+random()*0.21,angle:a+i
      });
    }
  }
  // Compact planting beds between the sculpture and the two blue-roofed buildings.
  for(const u of [-22.1,-15.1,-8.1,-1.1]){
    for(let i=0;i<12;i++){
      const v=-74.7+i*1.37;
      const t=u+Math.sin(i*2.1)*.53;
      shrubs.push({x:.829038*t-.559193*v,z:-.559193*t-.829038*v,
        h:.245+random()*.14,angle:random()*6.28});
    }
  }
  // Trimmed hedges lining the entrance and the round reflecting pool.
  for(const side of [-1,1]){
    for(let i=0;i<14;i++){
      shrubs.push({x:-256+side*(8.1+.93*i),z:183.6+Math.sin(.78*i)*.5,
        h:.22+random()*.14,angle:random()*6.28});
      shrubs.push({x:-256+side*19.55,z:194+i*1.05,h:.23+random()*.17,angle:random()*6.28});
    }
    for(const v0 of [-45,-67]){
      for(let i=0;i<12;i++){
        const u=-11+side*(29+random()*3),v=v0+(random()-.5)*6;
        shrubs.push({x:.829038*u-.559193*v,z:-.559193*u-.829038*v,
          h:.32+random()*.24,angle:random()*6.28});
      }
    }
  }
  const transform = new T.Object3D();
  function batch(geo, mat, items, palette, kind) {
    const m=new T.InstancedMesh(geo,mat,items.length);
    const shade = kind==='shade';
    items.forEach(({x,z,h,angle},i)=>{
      transform.position.set(x,shade?0.048:kind==='shrub'?-h*2.3:0,z);
      transform.rotation.set(0,angle,0);
      transform.scale.set(h,kind==='shrub'?h*0.71:h,h);
      transform.updateMatrix();
      m.setMatrixAt(i,transform.matrix);
      if(palette) m.setColorAt(i,new T.Color(palette[Math.floor(random()*palette.length)]));
    });
    m.castShadow=!shade && kind!=='shrub';
    m.receiveShadow=!shade;
    garden.add(m);
    return m;
  }
  batch(new T.PlaneGeometry(13,13).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    color:0x132d1c, transparent:true, opacity:0.49, depthWrite:false, map:blob()
  }), shadows,null,'shade');
  const trunk=new T.MeshStandardMaterial({...bark,roughness:.94});
  batch(new T.CylinderGeometry(.072,.28,6.42,8).translate(0,3.21,0),trunk,trunks);
  const foliage=new T.MeshLambertMaterial({vertexColors:true,map:canopyTexture()});
  const local=localBatches(), twig=twigMaterial();
  for(const [style,items] of [hardwood,avenue].entries()){
    const tree=broadleafGeometry(style);
    batch(tree.core,foliage,items,[0x4f7733,0x477e3b,0x5b8a34,0x346444,0x416432,0x658834]);
    const branches=batch(tree.wood,trunk,items);
    const tips=batch(tree.leaves,twig,items,[0x98ba6b,0xaede83,0x73994d,0x87bc67,0x96ac73,0xa2bb58]);
    local.add(branches,items,164);
    local.add(tips,items,245);
  }
  batch(crown(random,true,false).scale(.84,1,.84),foliage,pines,[0x315e49,0x3e6545,0x416844]);
  // Drooping sprays and a tapering tip break up the silhouette of conifers.
  const sprays=[];
  for(let level=0;level<9;level++){
    for(let i=0;i<10;i++){
      const a=(i+random()*.6)*Math.PI/5, r=2.03-.208*level;
      const needle=new T.PlaneGeometry(1.77-level*.113,2.6-level*.095);
      needle.rotateX(1.07-level*.16);
      needle.rotateY(a);
      needle.translate(r*Math.sin(a),3.05+.94*level+random()*.37,r*Math.cos(a));
      const t=.54+level*.051;
      needle.setAttribute('color',new T.Float32BufferAttribute(Array(12).fill(t),3));
      sprays.push(needle);
    }
  }
  local.add(batch(mergeGeometries(sprays),twig,pines,[0x548778,0x709a73,0x76a476]),pines,264);
  const bush=crown(random,false,true,true);
  const undergrowth=batch(bush,foliage,shrubs,[0x87a950,0x55803a,0x89a74f,0x54794a,0x5a793c],'shrub');
  const fringe=broadleafGeometry(0).leaves;
  fringe.scale(.72,1,.72);
  const hedgeTips=batch(fringe,twig,shrubs,[0x98ae63,0x93b078,0xb6be73],'shrub');
  hedgeTips.castShadow=false;
  local.add(hedgeTips,shrubs,94);
  const flowering=broadleafGeometry(0);
  const bloom = batch(flowering.core,foliage,flowers,[0xa77373,0xac847c,0xce8992,0x856854]);
  const blossomMat=twig.clone();
  // Reuse the twig alpha mask with a neutral base so spring petals keep their colour.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(twig.map.image,0,0);
  ctx.globalCompositeOperation='source-in';ctx.fillStyle='#fff6f4';ctx.fillRect(0,0,256,256);
  blossomMat.map=new T.CanvasTexture(canvas);blossomMat.map.colorSpace=T.SRGBColorSpace;
  const petals=batch(flowering.leaves,blossomMat,flowers,[0xf2adbb,0xffdfc6,0xffbec4,0xffcfb4]);
  const green=batch(flowering.leaves,twig,flowers,[0x93b068,0x94ae72]);
  green.visible=false;
  local.add(petals,flowers,224);
  local.add(green,flowers,224);
  local.add(batch(flowering.wood,trunk,flowers),flowers,135);
  const pink = bloom.instanceColor?.clone();
  // Low-detail tree masses fill the surroundings while keeping the campus outlines intact.
  const distant = grovePoints.map(([x,z])=>({x,z,angle:random()*6.28,h:0.61+random()*1.28}));
  const thicket=flowering.core.clone().scale(2.22,1.46,2.22).translate(0,-6.8,0);
  const groves=batch(thicket,foliage,distant,[0x4a7847,0x5c844a,0x588855,0x557c46,0x6a9952]);
  groves.castShadow=false;
  const glows=batch(new T.PlaneGeometry(13,13).rotateX(-Math.PI/2).translate(0,0.18,0),
    new T.MeshBasicMaterial({color:0xffba50,transparent:true,opacity:0,depthWrite:false,map:blob(),blending:T.AdditiveBlending}),
    lamps.map(([x,,z])=>({x,z,h:1,angle:0})),null,'shade');
  mountainRange(scene, random);
  return {
    group:garden,groves,
    detail(pos){
      local.update(pos);
      undergrowth.visible=pos.y<170;
    },
    lighting(time){
      glows.visible=time!=='day';
      glows.material.opacity=time==='night'?0.46:0.17;
    },
    season(spring) {
      petals.visible=spring;green.visible=!spring;
      if (!pink) return;
      if (spring) bloom.instanceColor.copy(pink);
      else for(let i=0;i<bloom.count;i++) bloom.setColorAt(i,new T.Color(i%2 ? 0x6b9e48:0x407d48));
      bloom.instanceColor.needsUpdate=true;
    },
  };
}

// Signs are placed in the architecture, independently of the optional map labels.
function hotelSigns(signs) {
  function panel(s,y,d,width,height,draw) {
    const c=document.createElement('canvas');
    c.width=512;c.height=Math.round(512*height/width);
    const ctx=c.getContext('2d');
    ctx.fillStyle=ctx.strokeStyle='#eeb650';
    ctx.textAlign='center';ctx.textBaseline='middle';
    draw(ctx,c.height);
    const texture=new T.CanvasTexture(c); texture.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(width,height),
      new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
    sign.rotation.y=Math.atan2(.809017,-.587785);
    sign.position.set(455.2+.809017*d-.587785*s,y,826-.587785*d-.809017*s);
    sign.name='04013';
    signs.add(sign);
  }
  panel(10.94,2.78,24.715,1.03,4.27,(ctx,h)=>{
    ctx.font='bold 330px KaiTi, STKaiti, serif';
    [...'福建闽院酒店'].forEach((letter,j)=>ctx.fillText(letter,256,(j+.5)*h/6));
  });
  panel(0,5.71,8.37,5.3,.85,ctx=>{
    ctx.font='bold 62px KaiTi, STKaiti, serif';ctx.fillText('福 建 闽 院 酒 店',256,43);
  });
  for(const [s,h] of [[-14,19.35],[14,13.69]])panel(s,h,-2.99,2.32,2.32,ctx=>{
    ctx.translate(256,256);
    ctx.strokeStyle='#a57535';ctx.lineWidth=15;
    for(const r of [243,213,129]) {
      ctx.beginPath();
      for(let k=0;k<8;k++)ctx.lineTo(r*Math.cos((k+.5)*Math.PI/4),r*Math.sin((k+.5)*Math.PI/4));
      ctx.closePath();ctx.stroke();
    }
    for(let k=0;k<8;k++){ctx.rotate(Math.PI/4);ctx.strokeRect(-39,-181,78,39)}
    ctx.font='bold 170px KaiTi, STKaiti, serif';ctx.fillStyle='#99622a';ctx.fillText('福',0,9);
  });
}

export function addSigns(scene, meta) {
  const signs = new T.Group();
  for(const b of Object.values(meta.indoor_buildings)) {
    const entry = b.entrances[0];
    if (!entry?.outward) continue;
    const [x,,z]=entry.pos, [nx,nz]=entry.outward;
    const library=b.mapid==='04063';
    const c=document.createElement('canvas');
    c.width=1024; c.height=180;
    const ctx=c.getContext('2d');
    if(!library) { ctx.fillStyle='#20424c'; ctx.fillRect(0,0,c.width,c.height); }
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='bold 114px KaiTi, STKaiti, serif';
    ctx.fillStyle=library?'#ffe5a6':'#fff8d8';
    ctx.fillText(library?'闽 江 大 学 图 书 馆':b.name,512,94,980);
    const texture=new T.CanvasTexture(c); texture.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
    const w=library?16:4.8;
    const sign=new T.Mesh(new T.PlaneGeometry(w,w*c.height/c.width),mat);
    sign.rotation.y=Math.atan2(nx,nz);
    const d=library ? .24 : .53;
    sign.position.set(x+d*nx, library?15.8:3.02, z+d*nz);
    sign.name=b.mapid;
    signs.add(sign);
  }
  if(meta.indoor_buildings['04063'] && meta.version>=7) {
    for(const [u,dir,title] of [[-33.45,1,'西 区'],[12.48,-1,'东 区 · 大 厅']]) {
      const c=document.createElement('canvas');
      c.width=512;c.height=74;
      const ctx=c.getContext('2d');
      ctx.font='bold 54px "Microsoft YaHei", sans-serif';
      ctx.textAlign='center';ctx.fillStyle='#fff9dd';ctx.fillText(title,256,56);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(new T.PlaneGeometry(4,.578),
        new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
      sign.rotation.y=Math.atan2(.829038*dir,-.559193*dir);
      const s=u+.48*dir;
      sign.position.set(.829038*s-.559193*47.75,3.42,-.559193*s-.829038*47.75);
      sign.name='04063';signs.add(sign);
    }
  }
  if(meta.version>=8) {
    function letters(name,text,width,height,color,bg) {
      const c=document.createElement('canvas');
      c.width=1024;c.height=Math.round(1024*height/width);
      const ctx=c.getContext('2d');
      if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)}
      ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold '+Math.round(c.height*.84)+'px "Microsoft YaHei", Arial, sans-serif';
      ctx.fillText(text,512,c.height*.5,990);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(new T.PlaneGeometry(width,height),
        new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,alphaTest:.32}));
      sign.name=name;signs.add(sign);
      return sign;
    }
    for(const off of [-9.53,9.53])for(const t of [-16,16]){
      const sign=letters('04043','M  J  U',10.7,3.9,'#3991bc');
      sign.position.set(-224.77+.829*off-.5592*t,8.955,-411.97-.5592*off-.829*t);
      sign.rotation.x=-Math.PI/2;sign.rotateZ(-56*Math.PI/180);
    }
    const centre=letters('04011','融 侨 文 体 中 心',9.65,1.31,'#e8e9e1','#1e4667');
    centre.position.set(.829038*-48.25+.559193*56,5.97,.559193*48.25+.829038*56);
    centre.rotation.y=Math.atan2(.829038,-.559193);
  }
  if(meta.buildings.some(b=>b.hotel)) hotelSigns(signs);
  scene.add(signs);
  return signs;
}
