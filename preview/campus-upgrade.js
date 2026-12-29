import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

function polyArea(pts){
  let a=0;
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i], [x1,z1]=pts[(i+1)%pts.length];
    a+=x0*z1-x1*z0;
  }
  return a*0.5;
}
function polyCentroid(pts){
  let sx=0,sz=0;
  for(const [x,z] of pts){sx+=x;sz+=z}
  return [sx/pts.length,sz/pts.length];
}
function pointInPoly(px,pz,pts){
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [xi,zi]=pts[i], [xj,zj]=pts[j];
    if(((zi>pz)!==(zj>pz))&&(px<(xj-xi)*(pz-zi)/(zj-zi+1e-9)+xi))inside=!inside;
  }
  return inside;
}
function normalizeGeo(g){
  const ng=g.index?g.toNonIndexed():g;
  if(ng!==g)g.dispose();
  ng.deleteAttribute('uv');
  if(!ng.attributes.normal)ng.computeVertexNormals();
  return ng;
}
function pushBox(list,cx,cy,cz,w,h,d,rotY=0,rotX=0,rotZ=0){
  const g=new T.BoxGeometry(w,h,d);
  if(rotX)g.rotateX(rotX);
  if(rotZ)g.rotateZ(rotZ);
  if(rotY)g.rotateY(rotY);
  g.translate(cx,cy,cz);
  list.push(g);
}
function pushHipRoof(list,cx,yBase,cz,w,d,h,rotY=0){
  const rLen=Math.max(0.4,Math.abs(w-d)*0.78);
  const rw=w>=d?rLen*0.5:0.20, rd=d>w?rLen*0.5:0.20;
  const hw=w*0.5, hd=d*0.5;
  const v=[
    -hw,0,-hd, hw,0,-hd, hw,0,hd, -hw,0,hd,
    -rw,h,-rd, rw,h,-rd, rw,h,rd, -rw,h,rd
  ];
  const idx=[
    0,5,1, 0,4,5,  1,6,2, 1,5,6,  2,7,3, 2,6,7,  3,4,0, 3,7,4,
    4,6,5, 4,7,6
  ];
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setIndex(idx);
  const ng=g.toNonIndexed();
  g.dispose();
  if(rotY)ng.rotateY(rotY);
  ng.translate(cx,yBase,cz);
  ng.computeVertexNormals();
  list.push(ng);
}

function makeChainLinkTexture(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.clearRect(0,0,128,128);
  g.strokeStyle='rgba(36,88,62,0.85)';
  g.lineWidth=3.5;
  for(let i=-128;i<=256;i+=16){
    g.beginPath();g.moveTo(i,0);g.lineTo(i+128,128);g.stroke();
    g.beginPath();g.moveTo(i,128);g.lineTo(i+128,0);g.stroke();
  }
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}

function makeVolleyNetTexture(){
  const c=document.createElement('canvas');
  c.width=128;c.height=64;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.clearRect(0,0,128,64);
  g.fillStyle='#f6f7f4';g.fillRect(0,0,128,7);
  g.strokeStyle='rgba(235,238,234,0.75)';
  g.lineWidth=2;
  for(let x=0;x<=128;x+=12){g.beginPath();g.moveTo(x,7);g.lineTo(x,64);g.stroke()}
  for(let y=12;y<=64;y+=10){g.beginPath();g.moveTo(0,y);g.lineTo(128,y);g.stroke()}
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=T.RepeatWrapping;
  return tex;
}

function buildGymCoveredCourts(root,handles){
  // Rain-protected twin arched steel-truss & tensile-membrane covered sports complex
  // enclosing all 7 red/green courts beside 04043 Comprehensive Gymnasium:
  //   North bay (4 courts): x = [-352.6, -299.0], z = [-586.0, -563.4]
  //   South bay (3 courts): x = [-339.4, -299.0], z = [-563.4, -540.4]
  const group=new T.Group();
  group.name='综合体育馆风雨球场大棚';

  const steelList=[], roofWhiteList=[], plinthList=[], skylightList=[], lightList=[], rainPanelList=[], fenceMeshes=[];
  const roofMat=new T.MeshStandardMaterial({name:'gym_canopy_membrane',color:0xf0f2ee,roughness:.58,metalness:.06,side:T.DoubleSide});
  const skyMat=new T.MeshStandardMaterial({name:'gym_canopy_skylight',color:0xd8ecf2,roughness:.28,metalness:.08,transparent:true,opacity:.72,side:T.DoubleSide});
  const rainMat=new T.MeshStandardMaterial({name:'gym_rain_screen',color:0xdde7ea,roughness:.24,metalness:.08,transparent:true,opacity:.48,side:T.DoubleSide,depthWrite:false});
  const steelMat=new T.MeshStandardMaterial({name:'gym_truss_steel',color:0x3c4549,roughness:.46,metalness:.54});
  const plinthMat=new T.MeshStandardMaterial({name:'gym_court_plinth',color:0xc9cbc4,roughness:.84});
  const lampMat=new T.MeshStandardMaterial({name:'gym_court_led',color:0xf8fcff,emissive:0xffe9c2,emissiveIntensity:0.12,roughness:.22});
  handles?.lampGlowMats?.push(lampMat);

  const fenceTex=makeChainLinkTexture();
  function addFence(cx,cy,cz,w,h,rotY=0){
    const tex=fenceTex.clone();
    tex.needsUpdate=true;
    tex.repeat.set(Math.max(1,w/2.2),Math.max(1,h/2.2));
    const mat=new T.MeshLambertMaterial({map:tex,transparent:true,alphaTest:.22,side:T.DoubleSide});
    const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    m.position.set(cx,cy,cz);
    if(rotY)m.rotation.y=rotY;
    fenceMeshes.push(m);
  }

  const bays=[
    {x0:-352.4, x1:-299.2, z0:-585.8, z1:-563.4, cols:8, courts:[-345.7,-332.6,-319.6,-306.7], openSouth:false},
    {x0:-339.4, x1:-299.2, z0:-563.4, z1:-540.6, cols:6, courts:[-332.5,-319.5,-306.5], openSouth:true}
  ];
  const colH=7.45, archRise=2.15;

  for(const bay of bays){
    const len=bay.x1-bay.x0, span=bay.z1-bay.z0;
    const cx=(bay.x0+bay.x1)*0.5, cz=(bay.z0+bay.z1)*0.5;
    const halfSpan=span*0.5;

    // 1. Curved white barrel-vault rain roof spanning Z (extruded along X) + translucent central ridge skylight
    const segs=18;
    for(let i=0;i<segs;i++){
      const t0=i/segs, t1=(i+1)/segs;
      const z0=-halfSpan+t0*span, z1=-halfSpan+t1*span;
      const y0=colH+Math.sin(t0*Math.PI)*archRise;
      const y1=colH+Math.sin(t1*Math.PI)*archRise;
      const zm=(z0+z1)*0.5, ym=(y0+y1)*0.5;
      const segW=Math.hypot(z1-z0,y1-y0)+0.06;
      const ang=Math.atan2(y1-y0,z1-z0);
      const isSky=(i>=7 && i<=10);
      pushBox(isSky?skylightList:roofWhiteList,cx,ym,cz+zm,len+1.3,0.14,segW,0,-ang,0);
    }

    // 2. Longitudinal steel eaves & purlins + pitched rain-shed overhang skirts along N/S eaves
    for(const s of [-1,1]){
      const ez=cz+s*halfSpan;
      pushBox(steelList,cx,colH,ez,len+0.6,0.34,0.32);
      // Sloped rain-deflector overhang lip (+1.1m outward)
      pushBox(roofWhiteList,cx,colH-0.22,ez+s*0.62,len+1.3,0.10,1.38,0,s*0.32,0);
      // Translucent polycarbonate upper rain curtain wall (y = 4.35..7.35m) on outer exposed walls
      const isSharedGutter=(bay.openSouth && s===-1) || (!bay.openSouth && s===1);
      if(!isSharedGutter){
        pushBox(rainPanelList,cx,5.85,ez+s*0.08,len,2.95,0.06);
        // Horizontal steel wind girts holding the rain panels & fence
        for(const gy of [4.35,5.85,7.25])pushBox(steelList,cx,gy,ez,len,0.10,0.14);
        // Low rain-curb plinth + green chain-link fence below (leaving wide open entrance bays)
        const stepX=len/bay.cols;
        for(let k=0;k<bay.cols;k++){
          const sx=bay.x0+(k+0.5)*stepX;
          const isDoor=(k===1 || k===bay.cols-2);
          if(isDoor){
            // Door portal header frame
            pushBox(steelList,sx,3.25,ez,stepX,0.14,0.18);
            addFence(sx,3.80,ez,stepX-0.3,1.10,0);
          }else{
            pushBox(plinthList,sx,0.42,ez,stepX-0.1,0.84,0.26);
            addFence(sx,2.60,ez,stepX-0.25,3.50,0);
          }
        }
      }else{
        // Shared center rain gutter between north & south arched canopies
        pushBox(steelList,cx,colH-0.12,ez,len+0.4,0.28,0.68);
      }
    }

    // East & West gable end rain screens (upper half enclosed to stop driving rain) + wide entrance below
    for(const sideX of [bay.x0,bay.x1]){
      const isWestNorthExtension=(!bay.openSouth && sideX===bay.x0);
      pushBox(rainPanelList,sideX,5.95,cz,0.06,2.90,span-0.3);
      // Curved arch gable infill panel above colH
      for(let i=1;i<segs-1;i+=2){
        const t=(i+0.5)/segs;
        const zz=-halfSpan+t*span;
        const hh=Math.sin(t*Math.PI)*archRise;
        if(hh>0.25)pushBox(rainPanelList,sideX,colH+hh*0.5,cz+zz,0.06,hh,span/segs*2.05);
      }
      for(const gy of [4.45,7.35])pushBox(steelList,sideX,gy,cz,0.16,0.12,span);
      // Keep central 6m wide entrance open on east/west gable ends; fence flanks
      const flankW=(span-6.4)*0.5;
      for(const s of [-1,1]){
        const fz=cz+s*(3.2+flankW*0.5);
        pushBox(plinthList,sideX,0.42,fz,0.26,0.84,flankW);
        addFence(sideX,2.60,fz,flankW-0.2,3.55,Math.PI/2);
        pushBox(steelList,sideX,2.25,cz+s*3.2,0.20,4.50,0.20);
      }
      if(isWestNorthExtension){
        // Small south-facing wrap enclosure on the extra western court
        pushBox(plinthList,-345.9,0.42,-563.4,13.0,0.84,0.26);
        addFence(-345.9,2.60,-563.4,12.8,3.50,0);
        pushBox(rainPanelList,-345.9,5.85,-563.4,13.0,2.95,0.06);
      }
    }

    // 3. Structural steel columns, arched truss ribs, horizontal tie chords & suspended LED court lights
    const stepX=len/bay.cols;
    for(let k=0;k<=bay.cols;k++){
      const px=bay.x0+k*stepX;
      for(const s of [-1,1]){
        const pz=cz+s*halfSpan;
        pushBox(plinthList,px,0.48,pz,0.68,0.96,0.68);
        pushBox(steelList,px,colH*0.5+0.2,pz,0.34,colH-0.1,0.34);
      }
      // Horizontal steel tie rod + vertical web struts forming a realistic space truss
      pushBox(steelList,px,colH-0.08,cz,0.16,0.18,span-0.3);
      for(let s=1;s<8;s++){
        const t=s/8;
        const zz=-halfSpan+t*span;
        const hh=Math.sin(t*Math.PI)*archRise;
        pushBox(steelList,px,colH+hh*0.5,cz+zz,0.11,hh,0.11);
      }
      // Curved top steel truss arch chord
      for(let i=0;i<10;i++){
        const t0=i/10, t1=(i+1)/10;
        const z0=-halfSpan+t0*span, z1=-halfSpan+t1*span;
        const y0=colH+Math.sin(t0*Math.PI)*archRise-0.12;
        const y1=colH+Math.sin(t1*Math.PI)*archRise-0.12;
        pushBox(steelList,px,(y0+y1)*0.5,cz+(z0+z1)*0.5,0.20,0.22,Math.hypot(z1-z0,y1-y0)+0.06,0,-Math.atan2(y1-y0,z1-z0),0);
      }
      // Suspended high-bay arena LED fixtures between trusses
      if(k<bay.cols){
        const lx=px+stepX*0.5;
        for(const lz of [-halfSpan*0.48, halfSpan*0.48]){
          pushBox(steelList,lx,colH-0.18,cz+lz,1.25,0.10,0.42);
          pushBox(lightList,lx,colH-0.25,cz+lz,1.12,0.06,0.34);
        }
      }
    }

    // 4. Court volleyball net posts & nets on all 7 courts inside the rain shelter
    const netTex=makeVolleyNetTexture();
    netTex.repeat.set(5,1);
    const netMat=new T.MeshLambertMaterial({map:netTex,transparent:true,alphaTest:.15,side:T.DoubleSide});
    for(const courtX of bay.courts){
      for(const s of [-1,1]){
        pushBox(steelList,courtX+s*4.9,1.32,cz,0.10,2.52,0.10);
      }
      const net=new T.Mesh(new T.PlaneGeometry(9.6,1.0),netMat);
      net.position.set(courtX,1.92,cz);
      fenceMeshes.push(net);
    }
  }

  for(const [list,mat,name] of [
    [roofWhiteList,roofMat,'GymCanopy_Roof'],
    [skylightList,skyMat,'GymCanopy_Skylight'],
    [rainPanelList,rainMat,'GymCanopy_RainWall'],
    [steelList,steelMat,'GymCanopy_Steel'],
    [plinthList,plinthMat,'GymCanopy_Plinth'],
    [lightList,lampMat,'GymCanopy_Lights'],
  ]){
    if(!list.length)continue;
    const merged=mergeGeometries(list.map(normalizeGeo),false);
    if(!merged)continue;
    const m=new T.Mesh(merged,mat);
    m.name=name;
    m.receiveShadow=true;
    group.add(m);
  }
  for(const fm of fenceMeshes)group.add(fm);
  root.add(group);
  return {group,lampMat};
}

function pushFlatPolygonCap(list,pts,y0,y1){
  const sh=new T.Shape();
  pts.forEach(([x,z],i)=>sh[i?'lineTo':'moveTo'](x,-z));
  sh.closePath();
  const g=new T.ExtrudeGeometry(sh,{depth:y1-y0,bevelEnabled:false});
  g.rotateX(-Math.PI/2);
  g.translate(0,y0,0);
  list.push(g);
}

function closestPairBetweenPolys(ptsA,ptsB){
  // Sample midpoints and vertices on both polygons to find the cleanest shortest bridge span
  const sample=pts=>{
    const out=[];
    for(let i=0;i<pts.length;i++){
      const a=pts[i], b=pts[(i+1)%pts.length];
      out.push(a,[(a[0]+b[0])*0.5,(a[1]+b[1])*0.5]);
    }
    return out;
  };
  const sa=sample(ptsA), sb=sample(ptsB);
  let best=Infinity, pa=null, pb=null;
  for(const a of sa){
    for(const b of sb){
      const d=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(d<best){best=d;pa=a;pb=b}
    }
  }
  return {dist:best,a:pa,b:pb};
}

function pushSkybridge(whiteList,glassList,darkList,a,b,yLow,yHigh,width=4.4){
  const dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz);
  if(L<2.0||L>52)return;
  const cx=(a[0]+b[0])*0.5, cz=(a[1]+b[1])*0.5;
  const rotY=Math.atan2(-dz,dx);
  const fullL=L+2.8; // embed 1.4m into each facade so there is zero floating gap
  // Structural floor slab & roof cornice
  pushBox(whiteList,cx,yLow+0.22,cz,fullL,0.44,width+0.3,rotY);
  pushBox(whiteList,cx,yHigh-0.22,cz,fullL,0.46,width+0.5,rotY);
  pushBox(darkList,cx,yHigh+0.08,cz,fullL+0.1,0.14,width+0.55,rotY);
  // Glazed side walls + dark vertical mullions
  const midY=(yLow+yHigh)*0.5, glassH=(yHigh-yLow)-0.88;
  pushBox(glassList,cx,midY,cz,fullL-0.4,glassH,width-0.16,rotY);
  const cols=Math.max(3,Math.round(L/3.2));
  const ux=dx/L, uz=dz/L, nx=-uz, nz=ux;
  for(let i=0;i<=cols;i++){
    const t=(i/cols-0.5)*L;
    for(const s of [-1,1]){
      const mx=cx+ux*t+nx*(s*width*0.5);
      const mz=cz+uz*t+nz*(s*width*0.5);
      pushBox(whiteList,mx,midY,mz,0.22,glassH+0.1,0.22,rotY);
    }
  }
  // Support columns under long spans (clear of ground walkway center)
  if(L>14){
    for(const frac of [-0.28,0.28]){
      for(const s of [-1,1]){
        const px=cx+ux*(L*frac)+nx*(s*(width*0.5-0.28));
        const pz=cz+uz*(L*frac)+nz*(s*(width*0.5-0.28));
        pushBox(whiteList,px,yLow*0.5,pz,0.46,yLow,0.46,rotY);
      }
    }
  }
}

export function addCampusUpgrades(scene,meta,handles){
  const root=new T.Group();
  root.name='校园写实补强与风雨球场';

  // 1. Rain-covered sports courts beside 04043 Comprehensive Gymnasium
  const gymCourts=buildGymCoveredCourts(root,handles);

  // Prepare building polygon matcher from meta.plan.buildings
  const planPolys=(meta.plan?.buildings||[]).map(ring=>{
    const pts=ring.slice();
    if(pts.length>2){
      const a=pts[0], b=pts[pts.length-1];
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<0.05)pts.pop();
    }
    return {pts,c:polyCentroid(pts)};
  }).filter(p=>p.pts.length>=3);

  function matchPoly(b){
    const [bx,,bz]=b.center;
    let m=planPolys.find(p=>pointInPoly(bx,bz,p.pts));
    if(!m){
      let best=18;
      for(const p of planPolys){
        const d=Math.hypot(p.c[0]-bx,p.c[1]-bz);
        if(d<best){best=d;m=p}
      }
    }
    return m;
  }

  const buckets={
    charcoalRoof:[],
    redBrickPier:[],
    whiteFrame:[],
    darkMetal:[],
    hvacBox:[],
    maroonPool:[],
    poolWater:[],
    domeWhite:[],
    domeSlit:[],
    turquoiseCap:[],
    glassBlue:[],
    canteenRed:[],
  };

  const polyById=new Map();
  for(const b of (meta.buildings||[])){
    const m=matchPoly(b);
    if(m){
      let pts=m.pts.slice();
      if(polyArea(pts)>0)pts.reverse();
      polyById.set(b.mapid,{b,pts});
    }
  }

  // Helper: add architectural white vertical pilasters & horizontal floor bands to college buildings
  function dressCollegeFacade(pts,h,levels,skipRedAccent=false){
    const pitch=h/Math.max(3,levels);
    for(let i=0;i<pts.length;i++){
      const a=pts[i], c=pts[(i+1)%pts.length];
      const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
      if(len<6)continue;
      let nx=-dz/len, nz=dx/len;
      const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
      if(pointInPoly(mx+nx*0.4,mz+nz*0.4,pts)){nx=-nx;nz=-nz}
      const ry=Math.atan2(nx,nz), tx=nz, tz=-nx;
      // Bold white horizontal floor cornice bands
      for(let lv=1;lv<levels;lv++){
        pushBox(buckets.whiteFrame,mx+nx*0.11,lv*pitch,mz+nz*0.11,len+0.18,0.22,0.22,ry);
      }
      // Bold white vertical pilasters breaking up flat wall boxes
      if(len>12){
        const cnt=Math.max(3,Math.round(len/6.2));
        for(let k=0;k<=cnt;k++){
          const off=(k/cnt-0.5)*len;
          const px=mx+tx*off+nx*0.13, pz=mz+tz*off+nz*0.13;
          pushBox(buckets.whiteFrame,px,h*0.5,pz,k===0||k===cnt?0.78:0.46,h,0.28,ry);
        }
      }
      // Warm terracotta entrance accent frame on Fumo/Haixia longest main facade
      if(!skipRedAccent && len>32){
        pushBox(buckets.redBrickPier,mx+nx*0.26,h*0.46,mz+nz*0.26,7.4,h*0.92,0.44,ry);
        pushBox(buckets.glassBlue,mx+nx*0.44,h*0.44,mz+nz*0.44,5.2,h*0.80,0.16,ry);
      }
    }
  }

  // Elevated enclosed glass skybridges matching aerial video links:
  // 1) Engineering A(04042) <-> B(04040) <-> C(04041)
  // 2) Wucheng(04007) <-> Jingcheng(04008)
  // 3) Fuwan(04006) <-> Dacheng(04004)
  // 4) Xinhuadu Business School 04049 & 04050 <-> 04051
  for(const [idA,idB,y0,y1,w] of [
    ['04042','04040',4.6,11.2,4.4],
    ['04040','04041',4.6,11.2,4.4],
    ['04007','04008',4.6,11.2,4.4],
    ['04006','04004',4.8,11.6,4.6],
    ['04049','04051',4.2,8.2,3.8],
    ['04050','04051',4.2,8.2,3.8],
  ]){
    const ea=polyById.get(idA), eb=polyById.get(idB);
    if(!ea||!eb)continue;
    const pair=closestPairBetweenPolys(ea.pts,eb.pts);
    if(pair.a&&pair.b)pushSkybridge(buckets.whiteFrame,buckets.glassBlue,buckets.darkMetal,pair.a,pair.b,y0,y1,w);
  }

  const skipGeneric=new Set(['04060','04043','04063','04001','04002','04003','04068','04047','04013','04010','04051','04012','04011','04066','04071','04045','04046']);

  for(const b of (meta.buildings||[])){
    const mid=b.mapid;
    const h=b.height||12;

    // A. Engineering Bldgs A/B/C (04040/04041/04042) & Wucheng/Jingcheng (04007/04008): uniform-height 5F slabs -> bold white pilasters & floor cornices
    if(['04040','04041','04042','04007','04008'].includes(mid)){
      const entry=polyById.get(mid);
      if(entry)dressCollegeFacade(entry.pts,h,b.floors||5,true);
      continue;
    }

    // B. Fumo & Haixia Teaching Bldgs (04070/04072): multi-tier footprints -> only apply safe 2F-height warm red entrance bay on main facade (zero tall cages over lower annexes!)
    if(['04070','04072'].includes(mid)){
      const entry=polyById.get(mid);
      if(entry){
        let bestLen=0, best=null;
        for(let i=0;i<entry.pts.length;i++){
          const a=entry.pts[i], c=entry.pts[(i+1)%entry.pts.length];
          const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
          if(len>bestLen){
            let nx=-dz/len, nz=dx/len;
            const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
            if(pointInPoly(mx+nx*0.4,mz+nz*0.4,entry.pts)){nx=-nx;nz=-nz}
            bestLen=len;best={mx,mz,nx,nz,ry:Math.atan2(nx,nz)};
          }
        }
        if(best && bestLen>20){
          const eh=Math.min(10.5,h-4.5);
          pushBox(buckets.redBrickPier,best.mx+best.nx*0.24,eh*0.5,best.mz+best.nz*0.24,8.2,eh,0.42,best.ry);
          pushBox(buckets.glassBlue,best.mx+best.nx*0.42,eh*0.48,best.mz+best.nz*0.42,5.6,eh-1.2,0.16,best.ry);
          pushBox(buckets.whiteFrame,best.mx+best.nx*0.30,eh+0.18,best.mz+best.nz*0.30,8.8,0.34,0.68,best.ry);
        }
      }
      continue;
    }

    // C. Fine Arts II (04066) & Fumo Lab (04071): pure white modern flat roof cap + dark parapet + rooftop skylight/penthouse
    if(mid==='04066'||mid==='04071'){
      const entry=polyById.get(mid);
      if(entry){
        const pts=entry.pts;
        // Flat roof deck sealing cleanly where wrong pitched roof was stripped
        pushFlatPolygonCap(buckets.whiteFrame,pts,h-0.25,h+0.12);
        for(let i=0;i<pts.length;i++){
          const a=pts[i], c=pts[(i+1)%pts.length];
          const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
          if(len<1)continue;
          let nx=-dz/len, nz=dx/len;
          const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
          if(pointInPoly(mx+nx*0.4,mz+nz*0.4,pts)){nx=-nx;nz=-nz}
          const ry=Math.atan2(nx,nz), tx=nz, tz=-nx;
          // Crisp modern white parapet + dark coping cap
          pushBox(buckets.whiteFrame,mx+nx*0.06,h+0.55,mz+nz*0.06,len+0.20,0.88,0.28,ry);
          pushBox(buckets.darkMetal,mx+nx*0.06,h+1.04,mz+nz*0.06,len+0.24,0.12,0.34,ry);
          // Deep vertical modern architectural fins along long facades
          if(len>14){
            const cnt=Math.max(4,Math.round(len/4.6));
            for(let k=0;k<=cnt;k++){
              const off=(k/cnt-0.5)*len;
              pushBox(buckets.whiteFrame,mx+tx*off+nx*0.18,h*0.5,mz+tz*off+nz*0.18,0.42,h,0.38,ry);
            }
          }
        }
        const [bx,,bz]=b.center;
        if(mid==='04071'){
          // Aerial Video 2 00:37-38: signature turquoise rooftop skylight/equipment volume on Fumo Lab
          pushBox(buckets.turquoiseCap,bx,h+1.45,bz,16.5,2.6,8.2,0);
          pushBox(buckets.whiteFrame,bx,h+2.85,bz,17.0,0.24,8.7,0);
        }else{
          // Aerial Video 2 00:32-36: crisp white rooftop stair/mechanical penthouses on Fine Arts II
          for(const [ox,oz] of [[-12,-14],[12,14]]){
            if(pointInPoly(bx+ox,bz+oz,pts)){
              pushBox(buckets.whiteFrame,bx+ox,h+1.55,bz+oz,8.5,2.9,6.0,0);
              pushBox(buckets.darkMetal,bx+ox,h+3.05,bz+oz,8.8,0.16,6.3,0);
            }
          }
        }
      }
      continue;
    }

    // D. Fuwan Bldg (04006, tiered tower + 5F wings): clean blue glass entrance/curtain bay kept strictly below main 5F eave (zero skeletal cages or roof clipping!)
    if(mid==='04006'){
      const entry=polyById.get(mid);
      if(entry){
        let bestLen=0, best=null;
        for(let i=0;i<entry.pts.length;i++){
          const a=entry.pts[i], c=entry.pts[(i+1)%entry.pts.length];
          const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
          if(len>bestLen){
            let nx=-dz/len, nz=dx/len;
            const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
            if(pointInPoly(mx+nx*0.4,mz+nz*0.4,entry.pts)){nx=-nx;nz=-nz}
            bestLen=len;best={mx,mz,nx,nz,ry:Math.atan2(nx,nz)};
          }
        }
        if(best){
          const bh=13.2; // stays cleanly beneath the pitched red eave line of Fuwan's main wing
          const cx=best.mx+best.nx*0.48, cz=best.mz+best.nz*0.48;
          pushBox(buckets.glassBlue,cx,bh*0.5,cz,8.8,bh-0.4,0.75,best.ry);
          for(const s of [-1,1])pushBox(buckets.whiteFrame,cx+Math.cos(best.ry)*s*4.6,bh*0.5,cz-Math.sin(best.ry)*s*4.6,0.58,bh+0.2,0.96,best.ry);
          pushBox(buckets.whiteFrame,cx,bh+0.18,cz,9.9,0.42,1.08,best.ry);
        }
      }
      continue;
    }

    // E. Dining Halls 2 & 3 (04045 Huangyuan & 04046 Meiyuan): rooftop HVAC chillers/ducts + Meiyuan signature red horizontal facade band
    if(mid==='04045'||mid==='04046'){
      const entry=polyById.get(mid);
      if(entry){
        const pts=entry.pts;
        const [bx,,bz]=b.center;
        // Rooftop industrial HVAC chillers & silver exhaust ducts clearly seen in Video 1 00:05-06
        for(const [ox,oz,w,d] of [[-7,-4,4.8,2.6],[4,-5,4.2,2.4],[-2,5,5.4,2.8],[10,3,3.6,2.2]]){
          if(pointInPoly(bx+ox,bz+oz,pts)){
            pushBox(buckets.hvacBox,bx+ox,h+0.95,bz+oz,w,1.65,d,0);
            pushBox(buckets.darkMetal,bx+ox,h+1.82,bz+oz,w-0.4,0.14,d-0.4,0);
          }
        }
        // Horizontal ventilation duct runs on roof
        pushBox(buckets.hvacBox,bx,h+0.55,bz-1.2,18.0,0.65,0.85,0.2);
        // Signature red horizontal architectural fascia stripe on straight main faces of Meiyuan Canteen (04046)
        // (skip short curved corner chords so straight bars never clip into the curved corner parapet)
        if(mid==='04046'){
          for(let i=0;i<pts.length;i++){
            const a=pts[i], c=pts[(i+1)%pts.length];
            const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
            if(len<13)continue;
            let nx=-dz/len, nz=dx/len;
            const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
            if(pointInPoly(mx+nx*0.4,mz+nz*0.4,pts)){nx=-nx;nz=-nz}
            const ry=Math.atan2(nx,nz);
            pushBox(buckets.canteenRed,mx+nx*0.24,h-1.35,mz+nz*0.24,len-0.4,0.82,0.22,ry);
            pushBox(buckets.whiteFrame,mx+nx*0.20,h+0.22,mz+nz*0.20,len-0.2,0.46,0.26,ry);
          }
        }
      }
      continue;
    }

    // F. Rongqiao Cultural & Sports Center (04011): tall white colonnaded front portico & grand entrance steps (Video 2 00:24-28)
    if(mid==='04011'){
      const entry=polyById.get(mid);
      if(entry){
        // Place tall white-columned front portico along the prominent east/southeast plaza-facing facade
        let bestLen=0, best=null;
        for(let i=0;i<entry.pts.length;i++){
          const a=entry.pts[i], c=entry.pts[(i+1)%entry.pts.length];
          const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
          if(len<18)continue;
          let nx=-dz/len, nz=dx/len;
          const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
          if(pointInPoly(mx+nx*0.4,mz+nz*0.4,entry.pts)){nx=-nx;nz=-nz}
          // Prefer south/east plaza-facing long facade
          if(nx*0.5+nz*0.86>0.2 && len>bestLen){
            bestLen=len;best={mx,mz,nx,nz,ry:Math.atan2(nx,nz),tx:nz,tz:-nx};
          }
        }
        if(best){
          const pw=Math.min(24,bestLen*0.58), pd=4.4, ph=8.4;
          const px=best.mx+best.nx*2.2, pz=best.mz+best.nz*2.2;
          // Raised portico podium & 4-step wide approach stairs
          pushBox(buckets.whiteFrame,px,0.45,pz,pw+1.2,0.90,pd+0.6,best.ry);
          for(let s=0;s<4;s++){
            const sh=0.18+(3-s)*0.18;
            pushBox(buckets.hvacBox,px+best.nx*(pd*0.5+0.4+s*0.42),sh*0.5,pz+best.nz*(pd*0.5+0.4+s*0.42),pw+0.4,sh,0.44,best.ry);
          }
          // 6 tall monumental white columns + crisp white entablature + glazed lobby backdrop
          for(let k=0;k<6;k++){
            const off=(k/5-0.5)*(pw-1.4);
            const cx=px+best.tx*off+best.nx*(pd*0.5-0.45);
            const cz=pz+best.tz*off+best.nz*(pd*0.5-0.45);
            pushBox(buckets.whiteFrame,cx,ph*0.5+0.4,cz,0.72,ph-0.8,0.72,best.ry);
          }
          pushBox(buckets.whiteFrame,px,ph+0.35,pz,pw+1.8,0.92,pd+1.2,best.ry);
          pushBox(buckets.glassBlue,best.mx+best.nx*0.25,ph*0.5+0.2,best.mz+best.nz*0.25,pw-1.2,ph-1.0,0.22,best.ry);
        }
      }
      continue;
    }

    // 2. 04052 / 04053 / 04054 (Marine Research / Science Innovation 1#-3#):
    //    Upgrade flat glass-box labs to match Video 3 00:32-37: charcoal hip roofs + white eaves + red-brown brick vertical piers + white corner frames!
    if(['04052','04053','04054'].includes(mid)){
      const m=matchPoly(b);
      if(!m)continue;
      let pts=m.pts.slice();
      if(polyArea(pts)>0)pts.reverse();
      // Compute oriented bounding box along longest edge
      let bestLen=0, ux=1, uz=0;
      const edges=[];
      for(let i=0;i<pts.length;i++){
        const a=pts[i], c=pts[(i+1)%pts.length];
        const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
        if(len<1)continue;
        let nx=-dz/len, nz=dx/len;
        const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
        if(pointInPoly(mx+nx*0.4,mz+nz*0.4,pts)){nx=-nx;nz=-nz}
        edges.push({a,c,len,nx,nz,mx,mz});
        if(len>bestLen){bestLen=len;ux=dx/len;uz=dz/len}
      }
      const vx=-uz, vz=ux;
      let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
      for(const [x,z] of pts){
        const u=x*ux+z*uz, v=x*vx+z*vz;
        if(u<u0)u0=u;if(u>u1)u1=u;
        if(v<v0)v0=v;if(v>v1)v1=v;
      }
      const cw=u1-u0, cd=v1-v0;
      const uc=(u0+u1)*0.5, vc=(v0+v1)*0.5;
      const cx=uc*ux+vc*vx, cz=uc*uz+vc*vz;
      const rotY=Math.atan2(-uz,ux);
      // Signature charcoal hip roof + crisp white overhang eave
      pushBox(buckets.whiteFrame,cx,h+0.12,cz,cw+0.9,0.34,cd+0.9,rotY);
      pushHipRoof(buckets.charcoalRoof,cx,h+0.26,cz,cw+0.7,cd+0.7,3.1,rotY);
      // Vertical deep red-brown brick piers & white projecting corner stair frames along facades
      for(const e of edges){
        const ry=Math.atan2(e.nx,e.nz);
        const tx=e.nz, tz=-e.nx;
        // White top cornice & mid-floor horizontal trim
        pushBox(buckets.whiteFrame,e.mx+e.nx*0.14,h-0.06,e.mz+e.nz*0.14,e.len+0.26,0.36,0.28,ry);
        for(let fy=3.6;fy<h-1.2;fy+=3.6){
          pushBox(buckets.darkMetal,e.mx+e.nx*0.09,fy,e.mz+e.nz*0.09,e.len+0.12,0.18,0.16,ry);
        }
        if(e.len>12){
          const bays=Math.max(3,Math.round(e.len/4.8));
          for(let i=0;i<=bays;i++){
            const off=(i/bays-0.5)*e.len;
            const px=e.mx+tx*off+e.nx*0.14;
            const pz=e.mz+tz*off+e.nz*0.14;
            const isCorner=(i===0||i===bays);
            pushBox(isCorner?buckets.whiteFrame:buckets.redBrickPier,px,h*0.5,pz,isCorner?1.15:0.74,h,isCorner?0.42:0.32,ry);
          }
        }
      }
      continue;
    }

    // 3. 04004 (Physics & Electronics / Dacheng Bldg): Iconic white spherical astronomical observatory dome seated flush inside roof footprint
    if(mid==='04004'){
      const m=matchPoly(b);
      if(m){
        const pts=m.pts;
        let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
        for(const [x,z] of pts){if(x<minX)minX=x;if(x>maxX)maxX=x;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z}
        // Pick an interior point safely >=4m inside the actual roof polygon near its southeast wing
        let dx=null, dz=null;
        for(let x=maxX-4.5;x>=minX+4.5&&dx===null;x-=2.5){
          for(let z=maxZ-4.5;z>=minZ+4.5;z-=2.5){
            if(pointInPoly(x,z,pts)&&pointInPoly(x+3.8,z,pts)&&pointInPoly(x-3.8,z,pts)&&pointInPoly(x,z+3.8,pts)&&pointInPoly(x,z-3.8,pts)){
              dx=x;dz=z;break;
            }
          }
        }
        if(dx!==null){
          // Extend cylindrical tower drum 1.5m into roof slab so it sits completely solid with zero floating gap
          const baseCyl=new T.CylinderGeometry(3.45,3.55,3.8,20);
          baseCyl.translate(dx,h+0.7,dz);
          buckets.domeWhite.push(baseCyl);
          const collar=new T.CylinderGeometry(3.72,3.72,0.28,20);
          collar.translate(dx,h+2.6,dz);
          buckets.domeWhite.push(collar);
          const dome=new T.SphereGeometry(3.38,20,12,0,Math.PI*2,0,Math.PI*0.54);
          dome.translate(dx,h+2.62,dz);
          buckets.domeWhite.push(dome);
          pushBox(buckets.domeSlit,dx,h+4.45,dz+1.45,0.85,2.4,2.8,0.35);
        }
      }
      continue;
    }

    // 4. 04048 (Langqi Swimming Pool): Open-air turquoise pool surface + twin maroon-roofed poolside sheds (Video 2 00:06-10)
    if(mid==='04048'){
      const [bx,,bz]=b.center;
      // Bright turquoise pool basin atop the low footprint + white lane ropes
      pushBox(buckets.poolWater,bx,3.02,bz,24.0,0.08,46.0);
      for(let lx=-9;lx<=9;lx+=3)pushBox(buckets.whiteFrame,bx+lx,3.09,bz,0.09,0.06,45.2);
      // Side terracotta/maroon pitched-roof changing & spectator sheds
      for(const s of [-1,1]){
        pushBox(buckets.whiteFrame,bx+s*15.2,2.1,bz,4.6,4.2,36.0);
        pushHipRoof(buckets.maroonPool,bx+s*15.2,4.25,bz,5.4,37.2,1.65,0);
      }
      continue;
    }

    // 5. Generic non-dorm flat-roofed buildings: add rooftop stair penthouses, HVAC chillers, parapet caps & entrance canopies
    if(b.cat==='dorm'||b.has_indoor||skipGeneric.has(mid))continue;
    if(b.roof!=='flat'||h<4.8)continue;
    const m=matchPoly(b);
    if(!m)continue;
    let pts=m.pts.slice();
    if(polyArea(pts)>0)pts.reverse();
    if(Math.abs(polyArea(pts))<130)continue;

    let bestLen=0, bestEdge=null;
    for(let i=0;i<pts.length;i++){
      const a=pts[i], c=pts[(i+1)%pts.length];
      const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
      if(len<1)continue;
      let nx=-dz/len, nz=dx/len;
      const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
      if(pointInPoly(mx+nx*0.4,mz+nz*0.4,pts)){nx=-nx;nz=-nz}
      const ry=Math.atan2(nx,nz);
      // Crisp parapet coping + shadow trim so flat boxes read as real architecture
      pushBox(buckets.whiteFrame,mx+nx*0.08,h+0.26,mz+nz*0.08,len+0.24,0.48,0.28,ry);
      if(len>bestLen){bestLen=len;bestEdge={mx,mz,nx,nz,ry,len}}
    }
    if(bestEdge){
      const [bx,,bz]=b.center;
      // Rooftop mechanical/elevator penthouse
      if(pointInPoly(bx,bz,pts)){
        pushBox(buckets.whiteFrame,bx,h+1.35,bz,Math.min(6.4,bestLen*0.18),2.5,4.4,bestEdge.ry);
        pushBox(buckets.darkMetal,bx,h+2.64,bz,Math.min(6.8,bestLen*0.19),0.14,4.8,bestEdge.ry);
      }
      // Rooftop HVAC chillers & cooling equipment beside penthouse
      const hx=bx+Math.cos(bestEdge.ry)*5.6, hz=bz-Math.sin(bestEdge.ry)*5.6;
      if(pointInPoly(hx,hz,pts)){
        pushBox(buckets.hvacBox,hx,h+0.82,hz,3.2,1.45,1.8,bestEdge.ry);
        pushBox(buckets.darkMetal,hx,h+1.58,hz,2.8,0.12,1.5,bestEdge.ry);
      }
      // Architectural entrance glass-and-steel canopy on the longest main facade
      if(bestEdge.len>16){
        const ex=bestEdge.mx+bestEdge.nx*1.35, ez=bestEdge.mz+bestEdge.nz*1.35;
        pushBox(buckets.darkMetal,ex,3.75,ez,6.8,0.22,2.4,bestEdge.ry);
        pushBox(buckets.whiteFrame,ex,3.88,ez,6.9,0.08,2.5,bestEdge.ry);
      }
    }
  }

  const mats={
    charcoalRoof:new T.MeshStandardMaterial({name:'up_charcoal_roof',color:0x363e45,roughness:.76,metalness:.14}),
    redBrickPier:new T.MeshStandardMaterial({name:'up_red_brick_pier',color:0x823e30,roughness:.84}),
    whiteFrame:new T.MeshStandardMaterial({name:'up_white_frame',color:0xeeece4,roughness:.78}),
    darkMetal:new T.MeshStandardMaterial({name:'up_dark_metal',color:0x394246,roughness:.48,metalness:.46}),
    hvacBox:new T.MeshStandardMaterial({name:'up_hvac_unit',color:0xcbd1cf,roughness:.58,metalness:.26}),
    maroonPool:new T.MeshStandardMaterial({name:'up_pool_roof',color:0x8c3c36,roughness:.72}),
    poolWater:new T.MeshStandardMaterial({name:'up_pool_water',color:0x2da9c4,roughness:.12,metalness:.08}),
    domeWhite:new T.MeshStandardMaterial({name:'up_obs_dome',color:0xf4f5f2,roughness:.44,metalness:.10}),
    domeSlit:new T.MeshStandardMaterial({name:'up_obs_slit',color:0x232a2e,roughness:.36,metalness:.30}),
    turquoiseCap:new T.MeshStandardMaterial({name:'up_turquoise_cap',color:0x2b8c8e,roughness:.52,metalness:.16}),
    glassBlue:new T.MeshStandardMaterial({name:'up_skybridge_glass',color:0x274c6b,roughness:.18,metalness:.32,envMapIntensity:1.35}),
    canteenRed:new T.MeshStandardMaterial({name:'up_canteen_red',color:0xa82e2b,roughness:.62,metalness:.08}),
  };

  for(const [key,list] of Object.entries(buckets)){
    if(!list.length)continue;
    const merged=mergeGeometries(list.map(normalizeGeo),false);
    if(!merged)continue;
    const m=new T.Mesh(merged,mats[key]);
    m.name='CampusUpgrade_'+key;
    m.receiveShadow=true;
    root.add(m);
  }

  const gymBox=gymCourts?.group?new T.Box3().setFromObject(gymCourts.group):null;
  scene.add(root);
  return {
    root,
    update(night,pos,walking){
      if(gymCourts?.group)gymCourts.group.visible=!walking||gymBox.distanceToPoint(pos)<250;
      if(gymCourts?.lampMat)gymCourts.lampMat.emissiveIntensity=night?1.45:0.12;
    }
  };
}
