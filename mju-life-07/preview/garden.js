import * as T from 'three';
import {broadleafGeometry,farCanopyGeometry,metasequoiaGeometry,addFoliageSSS,twigMaterial,localBatches} from './trees.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function seeded() {
  let seed = 1958;
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

// Irregular clustered crowns share geometry. Darken the underside and vary branches
// per species, then vary height, yaw and foliage colour at each planting point.
function crown(random,pine,shrub) {
  // Low-detail groups have a pointed centre and staggered lateral sprays.
  // Beyond the detailed foliage use only a top and three side clusters.
  const groups=[],count=pine?11:shrub?7:4
  for(let i=0;i<count;i++){
    const a=pine||shrub?2.4*i+.63*random():2.094*i+.46*random(),r=i===0?0:(shrub?1.83:pine?1.24:2.01)*(.78+random()*.44)
    const h=pine?3.58+i*.795:shrub?5.32+.78*random()-.33*r:i===0?8.06:5.35+random()*2.11
    const w=pine?2.61-i*.186:shrub?1.54+random()*.48:2.04+random()*.63
    const part=shrub?new T.IcosahedronGeometry(1,0):new T.OctahedronGeometry(1,0)
    const p=part.attributes.position,n=part.attributes.normal,colors=[]
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
      const d=w*(1+.17*Math.sin(4*x+7*z+a))
      const mx=x*d+y*.33,mz=z*d*(pine?1.09:.91)
      const my=y*(pine?1.62:shrub?1.27:i===0?1.98:1.52)+mx*.14+.13*Math.sin(mz*3+a)
      p.setXYZ(j,mx,my,mz)
      const normal=new T.Vector3(x,.58+y,z).normalize()
      n.setXYZ(j,normal.x,normal.y,normal.z)
      const tint=Math.min(1,(pine?.69+h*.021:shrub?.76:.45+h*.055)+y*.16+.058*Math.sin(4*x+6*z+a))
      colors.push(tint*.91,tint,tint*.89)
    }
    const reach=pine?r*.29: r
    part.rotateY(-a).translate(Math.cos(a)*reach,h,Math.sin(a)*reach)
    part.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    groups.push(part)
  }
  return mergeGeometries(groups)
}

// Broadleaf trees at the pedestrian viewpoints share one dappled texture.
function canopyTexture() {
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const ctx=c.getContext('2d'), rand=seeded();
  // Transparent gaps between leaf clusters, with wrapped borders for mips.
  for(let i=0;i<510;i++){
    const x=rand()*512,y=rand()*256,theta=rand()*6.28,tone=rand()
    ctx.fillStyle=tone<.22?'#8ba070':tone<.6?'#bdcc9e':'#dce6c6'
    for(let j=0;j<14;j++){
      const dx=x+Math.cos(theta+j*2.39)*Math.sqrt(j)*4
      const dy=y+Math.sin(theta+j*2.39)*Math.sqrt(j)*4
      ctx.beginPath();ctx.ellipse(dx,dy,3.25+rand()*4,2.38+rand()*2.34,theta+.9*j,0,Math.PI*2);ctx.fill()
    }
  }
  for(let k=0;k<3500;k++){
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

export function plantGarden(scene, points, grovePoints, lamps, bark, boardwalk=[]) {
  const random=seeded(), garden=new T.Group();
  garden.name='青芝河与中央花园';
  scene.add(garden);
  points=points.concat([[359,413,1.06,4],[367,414,.93,4],[377,413,1.13,4],[384,410,1,4]])
   .filter(([x,z])=>!(x>231&&x<255&&z>-193&&z<-179&&Math.abs(x-243)<8))
   .filter(([x,z])=>Math.hypot(x-176.6,z-58.72)>2.5 && Math.hypot(x-183.55,z-77.17)>2.5 && Math.hypot(x-187.37,z-63.0)>3.5 && Math.hypot(x-85.04,z-67.74)>3.5)
  const local=localBatches();
  const avenue=[], hardwood=[], pines=[], shrubs=[], trunks=[], shadows=[], flowers=[];
  for (const [x,z,k,type] of points) {
    const pine = type===3 || (type===0 && (random()<0.14 || (x<-160&&x>-360&&z>-820&&z<-520&&random()<0.42)));
    const h = k * (type===1 ? 0.88 : type===2 ? 1.12 : 1.02);
    const data = {x,z,h,angle:random()*6.28};
    trunks.push(data);
    shadows.push({...data,h:pine?h*0.72:h});
    if(pine) pines.push(data);
    else if(type===4 || type===5 || (x>230 && x<385 && z>80 && z<340) ||
            (Math.abs(x)<92 && Math.abs(z)<76) || Math.hypot(x-460,z-815)<62) avenue.push(data);
    else if ((type===1 || type===2 || Math.hypot(x-138,z-243)<150) && random()<0.137) flowers.push(data);
    else hardwood.push(data);
    if (type!==1 && type!==5 && random()<0.65) {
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
      shrubs.push({x:-264.33+side*(5.85+.89*i),z:-796.46-.38*Math.sin(i),
        h:.21+.079*Math.cos(i*2.56),angle:i*.98});
    }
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
    if(kind==="lime")local.add(m,items,110);
    else if(kind==="shade")local.add(m,items,177);
    return m;
  }
  batch(new T.PlaneGeometry(13,13).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    color:0x132d1c, transparent:true, opacity:0.49, depthWrite:false, map:blob()
  }), shadows,null,'shade');
  const trunk=new T.MeshStandardMaterial({...bark,roughness:.94});
  const trees=batch(new T.CylinderGeometry(.072,.28,6.42,8).translate(0,3.21,0),trunk,trunks)
  const farStem=new T.CylinderGeometry(.081,.25,6.36,4,1,true).translate(0,3.18,0)
  local.add(trees,trunks,124,farStem)
  // Keep the old library entry accessible and retain shrubs on the flanks.
  for(let j=shrubs.length-1;j>=0;j--){
    const {x,z}=shrubs[j],dx=x-53.57,dz=z-31.41
    const byWater=z>418&&z<472&&boardwalk.some(([a,b])=>(x-a)**2+(z-b)**2<3.85**2)
    if(byWater||(Math.abs(.557*dx+.83*dz)<7.9&&Math.abs(-.83*dx+.557*dz-11)<13))shrubs.splice(j,1)
  }
  const painted=trunks.filter((_,i)=>points[i][3]===5);
  if(painted.length)batch(new T.CylinderGeometry(.252,.294,1.39,8).translate(0,.695,0),
    new T.MeshStandardMaterial({color:0xc8c7bc,roughness:.89}),painted,null,"lime");
  const foliage=addFoliageSSS(new T.MeshLambertMaterial({vertexColors:true,map:canopyTexture(),alphaTest:.44,alphaToCoverage:true}));
  // Far trees use crossed leafy alpha-tested cards instead of faceted octahedron balls.
  const farFoliage=addFoliageSSS(new T.MeshLambertMaterial({vertexColors:true,map:canopyTexture(),side:T.DoubleSide,alphaTest:.38,alphaToCoverage:true,color:0xe2ebd5}));
  const twig=twigMaterial();
  for(const [style,items] of [hardwood,avenue].entries()){
    const tree=broadleafGeometry(style);
    const dense=batch(tree.core,foliage,items,[0x4f7733,0x477e3b,0x5b8a34,0x346444,0x416432,0x658834]);
    const small=farCanopyGeometry(style);
    local.add(dense,items,148,small,farFoliage)
    const branches=batch(tree.wood,trunk,items);
    const tips=batch(tree.leaves,twig,items,[0x98ba6b,0xaede83,0x73994d,0x87bc67,0x96ac73,0xa2bb58]);
    local.add(branches,items,108);
    local.add(tips,items,156);
  }
  // Tall metasequoia / eucalyptus spires with subtle warm russet seasonal accents seen in aerial footage.
  const spireGeo=metasequoiaGeometry();
  const spireFar=farCanopyGeometry(1).scale(.72,1.25,.72);
  const spireBatch=batch(spireGeo,farFoliage,pines,[0x355f44,0x3f6945,0x497246,0x587643,0x8c5a37,0x765a38]);
  local.add(spireBatch,pines,180,spireFar,farFoliage);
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
  const bush=crown(random,false,true);
  const undergrowth=batch(bush,foliage,shrubs,[0x87a950,0x55803a,0x89a74f,0x54794a,0x5a793c],'shrub');
  // Edge sprigs follow the hedge surface instead of the high crown.
  const sprigs=[]
  for(let i=0;i<36;i++){
    const a=2.4*i,b=(i+.5)/36,r=3.29*Math.sqrt(1-b*b)
    const f=new T.PlaneGeometry(2.29,2.46)
    f.rotateZ(Math.sin(i)*.57);f.rotateX(-.52+b*.77);f.rotateY(-a+Math.PI*.5)
    f.translate(Math.cos(a)*r,4.31+b*2.58,Math.sin(a)*r)
    f.setAttribute('color',new T.Float32BufferAttribute(Array(12).fill(.7+.28*b),3));sprigs.push(f)
  }
  const fringe=mergeGeometries(sprigs);
  const hedgeTips=batch(fringe,twig,shrubs,[0x98ae63,0x93b078,0xb6be73],'shrub');
  hedgeTips.castShadow=false;
  local.add(hedgeTips,shrubs,42);
  local.add(undergrowth,shrubs,112);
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
  local.add(bloom,flowers,252);
  const pink = bloom.instanceColor?.clone();
  // A tree beyond the campus boundary can still be a foreground object.
  // Give the outer stands real trunks and layered crowns, including at bridge exits.
  const groves=new T.Group();groves.name='校界林带';garden.add(groves)
  const distant=grovePoints.map(([x,z])=>({x,z,angle:random()*6.28,h:.76+random()*.58}))
  const edge=broadleafGeometry(0)
  const edgeBatch=(geo,material,tints,radius,lod)=>{
    const m=batch(geo,material,distant,tints)
    groves.add(m);m.name='岸边乔木';m.castShadow=radius<=97
    local.add(m,distant,radius,lod,material===foliage?farFoliage:material)
  }
  const low=farCanopyGeometry(0).scale(1.12,1.0,1.12)
  edgeBatch(edge.core,foliage,[0x4c733d,0x58804a,0x5a7946,0x3e652e,0x6a894a],140,low)
  edgeBatch(edge.leaves,twig,[0x9db877,0x8aca6d,0x87b863,0x86ae6b],148)
  const stem=new T.CylinderGeometry(.09,.29,6.6,6,1,true).translate(0,3.18,0)
  edgeBatch(mergeGeometries([stem,edge.wood]),trunk,null,84,stem)
  const groundShade=batch(new T.PlaneGeometry(10,10).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x1a3726,transparent:true,opacity:.4,depthWrite:false,map:blob()}),
    distant.map(t=>({...t,h:t.h*.87})),null,'shade')
  groves.add(groundShade)
  const glows=batch(new T.PlaneGeometry(13,13).rotateX(-Math.PI/2).translate(0,0.18,0),
    new T.MeshBasicMaterial({color:0xffba50,transparent:true,opacity:0,depthWrite:false,map:blob(),blending:T.AdditiveBlending}),
    lamps.map(([x,,z])=>({x,z,h:1,angle:0})),null,'shade');
  
  return {
    group:garden,groves,planting:{avenue,hardwood,flowers,pines,shrubs,distant},
    detail(pos,cam){
      local.update(pos,cam);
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
    if(b.mapid==='04063')continue; // The only external library sign stands at the right pier.
    const c=document.createElement('canvas');
    c.width=1024; c.height=180;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#20424c'; ctx.fillRect(0,0,c.width,c.height);
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='bold 114px KaiTi, STKaiti, serif';
    ctx.fillStyle='#fff8d8';
    ctx.fillText(b.name,512,94,980);
    const texture=new T.CanvasTexture(c); texture.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
    const w=4.8;
    const sign=new T.Mesh(new T.PlaneGeometry(w,w*c.height/c.width),mat);
    sign.rotation.y=Math.atan2(nx,nz);
    const d=.53;
    sign.position.set(x+d*nx, 3.02, z+d*nz);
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
    const residence=letters('04056','⑤  学 生 公 寓',4.48,.62,'#af791d');
    residence.position.set(-264.33,5.82,-798.86);
    const led=letters('04056','防灾避险，防患未然',4.12,.37,'#f54a35');
    led.position.set(-264.33,4.98,-804.11);
    for(const [wing,x,z] of meta.teaching_directories||[]){
      const id='0400'+wing[0];
      for(const side of [-1,1]){
        for(const [line,y,h] of [[wing,2.21,.39],['教学楼',1.78,.17],['TEACHING',1.57,.082],['MJU',.47,.122]]){
          const face=letters(id,line,.544,h,'#f6f6ef');
          face.position.set(x,y,z+.103*side);
          if(side<0)face.rotation.y=Math.PI;
        }
      }
    }
    for(const off of [-9.53,9.53])for(const t of [-16,16]){
      const sign=letters('04043','M  J  U',10.7,3.9,'#3991bc');
      sign.position.set(-224.77+.829*off-.5592*t,8.955,-411.97-.5592*off-.829*t);
      sign.rotation.x=-Math.PI/2;sign.rotateZ(-56*Math.PI/180);
    }
  }
  if(meta.buildings.some(b=>b.hotel)) hotelSigns(signs);
  scene.add(signs);
  return signs;
}
