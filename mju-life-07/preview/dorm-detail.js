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

function acUnitTexture(){
  const c=document.createElement('canvas');
  c.width=128;c.height=96;
  const g=c.getContext('2d');
  g.fillStyle='#e9ece8';g.fillRect(0,0,128,96);
  g.strokeStyle='#c5cbc4';g.lineWidth=3;g.strokeRect(2,2,124,92);
  // Circular dark fan grille on left side
  g.fillStyle='#2a3134';
  g.beginPath();g.arc(44,48,30,0,Math.PI*2);g.fill();
  g.strokeStyle='#5a6366';g.lineWidth=2;
  for(let r=9;r<=27;r+=6){g.beginPath();g.arc(44,48,r,0,Math.PI*2);g.stroke()}
  for(let y=22;y<=74;y+=6){g.beginPath();g.moveTo(16,y);g.lineTo(72,y);g.stroke()}
  // Right-hand louvre / control plate
  g.fillStyle='#d4dad3';g.fillRect(86,18,30,58);
  g.fillStyle='#788488';g.fillRect(92,26,18,5);
  g.fillStyle='#9ca6a3';
  for(let y=42;y<=68;y+=6)g.fillRect(90,y,22,2);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function solarCollectorTexture(){
  const c=document.createElement('canvas');
  c.width=128;c.height=128;
  const g=c.getContext('2d');
  g.fillStyle='#10243d';g.fillRect(0,0,128,128);
  // Parallel vacuum glass tubes seen from aerial drone shots
  for(let x=4;x<124;x+=8){
    const grad=g.createLinearGradient(x,0,x+6,0);
    grad.addColorStop(0,'#0c1a2e');
    grad.addColorStop(.45,'#2a5482');
    grad.addColorStop(1,'#0c1a2e');
    g.fillStyle=grad;g.fillRect(x,4,6,120);
  }
  g.strokeStyle='#a8b7c2';g.lineWidth=4;g.strokeRect(2,2,124,124);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function pushOrientedBox(list,cx,cy,cz,w,h,d,rotY){
  const g=new T.BoxGeometry(w,h,d);
  if(rotY)g.rotateY(rotY);
  g.translate(cx,cy,cz);
  list.push(g);
}

function pushPyramidCap(list,cx,yBase,cz,w,d,h,rotY){
  const g=new T.ConeGeometry(1,h,4);
  g.rotateY(Math.PI/4);
  g.scale(w*0.72,1,d*0.72);
  if(rotY)g.rotateY(rotY);
  g.translate(cx,yBase+h*0.5,cz);
  list.push(g);
}

function pushGableDormer(whiteList,roofList,cx,yBase,cz,rotY){
  // Crisp white triangular pediment + small terracotta mini-roof seen on Zone 1 (Lide) dorms
  const shape=new T.Shape();
  shape.moveTo(-1.35,0);shape.lineTo(1.35,0);shape.lineTo(0,1.18);shape.closePath();
  const ped=new T.ExtrudeGeometry(shape,{depth:0.35,bevelEnabled:false});
  ped.translate(0,0,-0.175);
  if(rotY)ped.rotateY(rotY);
  ped.translate(cx,yBase,cz);
  whiteList.push(ped);
  // Small pitched cap over dormer
  for(const s of [-1,1]){
    const cap=new T.BoxGeometry(1.62,0.12,1.15);
    cap.rotateZ(-s*0.69);
    cap.translate(s*0.66,0.68,-0.32);
    if(rotY)cap.rotateY(rotY);
    cap.translate(cx,yBase,cz);
    roofList.push(cap);
  }
}

export function addDormRealism(scene,meta){
  const root=new T.Group();
  root.name='宿舍区航拍写实细节';
  const planPolys=(meta.plan?.buildings||[]).map(ring=>{
    const pts=ring.slice();
    if(pts.length>2){
      const a=pts[0], b=pts[pts.length-1];
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<0.05)pts.pop();
    }
    return {pts,c:polyCentroid(pts)};
  }).filter(p=>p.pts.length>=3);

  const buckets={
    juyuanBlue:[],
    whiteTrim:[],
    creamWall:[],
    terraRoof:[],
    darkGlass:[],
    gableWhite:[],
  };

  const solarMatrices=[];
  const acMatrices=[];
  const dummy=new T.Object3D();

  const dorms=(meta.buildings||[]).filter(b=>b.cat==='dorm'&&b.residence_style);
  for(const b of dorms){
    const [bx,,bz]=b.center;
    // Match exact mapped footprint polygon
    let match=planPolys.find(p=>pointInPoly(bx,bz,p.pts));
    if(!match){
      let bestD=16;
      for(const p of planPolys){
        const d=Math.hypot(p.c[0]-bx,p.c[1]-bz);
        if(d<bestD){bestD=d;match=p}
      }
    }
    if(!match)continue;
    let pts=match.pts.slice();
    // Ensure consistent winding so outward normal of edge (a->b) is (dz/len, -dx/len) when area < 0 (XZ screen coords)
    // Test with signed area in XZ: if area > 0, reverse so outward normal is cleanly computed.
    if(polyArea(pts)>0)pts.reverse();

    const style=b.residence_style;
    const h=b.height||21;
    const levels=b.floors||7;
    const h0=style==='new'?1.77:0.42;
    const pitch=(h-h0)/levels;
    const isJuyuan=style==='qiushi'||style==='mingda';
    const isMeiyuan=style==='xinghe'||style==='bolan';
    const isLide=style==='lide';
    const isYuying=style==='yuying';

    // Find primary long axis of the dorm block for solar water heater alignment
    let bestLen=0, axisUx=1, axisUz=0;
    const edges=[];
    for(let i=0;i<pts.length;i++){
      const a=pts[i], c=pts[(i+1)%pts.length];
      const dx=c[0]-a[0], dz=c[1]-a[1], len=Math.hypot(dx,dz);
      if(len<0.5)continue;
      const ux=dx/len, uz=dz/len;
      // Compute outward normal and verify with centroid
      let nx=-uz, nz=ux;
      const mx=(a[0]+c[0])*0.5, mz=(a[1]+c[1])*0.5;
      if(pointInPoly(mx+nx*0.4,mz+nz*0.4,pts)){nx=-nx;nz=-nz}
      edges.push({a,c,dx,dz,len,ux,uz,nx,nz,mx,mz});
      if(len>bestLen){bestLen=len;axisUx=ux;axisUz=uz}
    }

    const qDoor=meta.quarters?.[b.mapid]?.door;
    const placedTowers=[];

    for(const e of edges){
      const rotY=Math.atan2(e.nx,e.nz); // local +Z faces outward along (nx, nz), local +X runs along edge
      const tx=e.nz, tz=-e.nx; // right-hand tangent aligned with rotY

      // 1. Rooftop stair/elevator towers first so dormers & solar panels keep clear of them
      if(e.len>24){
        const spots=e.len>46?[-0.33,0,0.33]:[0];
        for(const s of spots){
          const sx=e.mx+tx*(s*e.len)-e.nx*2.5;
          const sz=e.mz+tz*(s*e.len)-e.nz*2.5;
          if(!pointInPoly(sx,sz,pts))continue;
          if(placedTowers.some(([px,pz])=>Math.hypot(px-sx,pz-sz)<9.5))continue;
          placedTowers.push([sx,sz]);
          const tw=4.0, td=3.5, th=isJuyuan?2.45:2.10;
          if(isJuyuan){
            pushOrientedBox(buckets.whiteTrim,sx,h+th*0.5,sz,tw,th,td,rotY);
            pushOrientedBox(buckets.juyuanBlue,sx,h+th-0.34,sz,tw+0.16,0.58,td+0.16,rotY);
            pushOrientedBox(buckets.whiteTrim,sx,h+th+0.12,sz,tw+0.24,0.24,td+0.24,rotY);
          }else if(isMeiyuan||isLide||isYuying){
            pushOrientedBox(buckets.creamWall,sx,h+th*0.5,sz,tw,th,td,rotY);
            pushPyramidCap(buckets.terraRoof,sx,h+th,sz,tw+0.54,td+0.54,1.35,rotY);
          }else{
            pushOrientedBox(buckets.whiteTrim,sx,h+1.25,sz,4.2,2.4,3.6,rotY);
          }
        }
      }

      // 2. Roof fascia bands, pitched roof skirts, gables, and Juyuan end-wall blue shafts
      if(isJuyuan){
        // Signature Juyuan royal-blue horizontal top fascia band + crisp white coping
        pushOrientedBox(buckets.juyuanBlue,e.mx+e.nx*0.09,h-0.36,e.mz+e.nz*0.09,e.len+0.22,0.78,0.22,rotY);
        pushOrientedBox(buckets.whiteTrim,e.mx+e.nx*0.14,h+0.34,e.mz+e.nz*0.14,e.len+0.30,0.62,0.28,rotY);
        // Short gable ends get Juyuan's vertical navy-blue central corridor light strip
        if(e.len>=6.5 && e.len<=16.5){
          pushOrientedBox(buckets.juyuanBlue,e.mx+e.nx*0.14,h0+(h-h0)*0.48,e.mz+e.nz*0.14,1.62,(h-h0)*0.94,0.18,rotY);
          pushOrientedBox(buckets.darkGlass,e.mx+e.nx*0.21,h0+(h-h0)*0.48,e.mz+e.nz*0.21,0.92,(h-h0)*0.86,0.08,rotY);
        }
      }else if(isMeiyuan){
        // Meiyuan terracotta-red cornice trim under stepped cream parapet
        pushOrientedBox(buckets.terraRoof,e.mx+e.nx*0.12,h-0.08,e.mz+e.nz*0.12,e.len+0.26,0.44,0.32,rotY);
        pushOrientedBox(buckets.creamWall,e.mx+e.nx*0.06,h+0.42,e.mz+e.nz*0.06,e.len+0.18,0.56,0.22,rotY);
      }else if(isLide||isYuying){
        // Steep terracotta/maroon pitched roof skirt pulled slightly back from inner corners to avoid intersection
        const skirtH=isLide?1.75:1.25;
        const skirtD=isLide?1.50:1.15;
        const trimLen=Math.max(1.2,e.len-0.45);
        const slopeAng=Math.atan2(skirtH,skirtD);
        const slantLen=Math.hypot(skirtH,skirtD);
        const g=new T.BoxGeometry(trimLen,0.20,slantLen);
        g.rotateX(slopeAng);
        g.translate(0,skirtH*0.5,-skirtD*0.5+0.14);
        g.rotateY(rotY);
        g.translate(e.mx,h+0.02,e.mz);
        buckets.terraRoof.push(g);
        // Crisp white triangular gable dormers along Zone 1 (Lide) long facades, well clear of corners & stair towers
        if(isLide && e.len>22){
          const usable=e.len-11.0;
          const cnt=Math.max(2,Math.round(usable/13.5));
          for(let k=0;k<cnt;k++){
            const off=(k+0.5)/cnt*usable-usable*0.5;
            const gx=e.mx+tx*off+e.nx*0.16;
            const gz=e.mz+tz*off+e.nz*0.16;
            if(placedTowers.some(([px,pz])=>Math.hypot(px-gx,pz-gz)<4.6))continue;
            pushGableDormer(buckets.gableWhite,buckets.terraRoof,gx,h+0.10,gz,rotY);
          }
        }
      }else{
        // Modern dorms (Mingda 5# / Staff) clean double cornice cap
        pushOrientedBox(buckets.whiteTrim,e.mx+e.nx*0.10,h+0.36,e.mz+e.nz*0.10,e.len+0.24,0.34,0.28,rotY);
      }

      // 3. Instanced white AC outdoor units along balcony bays on long facades
      if(e.len>16){
        const bayW=style==='lide'||style==='yuying'?3.65:3.90;
        const nBays=Math.max(3,Math.round(e.len/bayW));
        const step=e.len/nBays;
        for(let i=0;i<nBays;i++){
          // Alternating bay AC mounts so balconies read organically lived-in
          if(i%2!==0 && !isJuyuan)continue;
          const off=(i+0.16)*step-e.len*0.5;
          const ax=e.mx+tx*off+e.nx*(style==='new'||style==='staff'?0.22:1.05);
          const az=e.mz+tz*off+e.nz*(style==='new'||style==='staff'?0.22:1.05);
          // Avoid placing low units right above the building entrance portal
          const nearDoor=qDoor && Math.hypot(ax-qDoor[0],az+qDoor[1])<4.2;
          for(let lv=0;lv<levels;lv++){
            if(lv===0 && nearDoor)continue;
            const ay=h0+lv*pitch+0.46;
            dummy.position.set(ax,ay,az);
            dummy.rotation.set(0,rotY,0);
            dummy.scale.set(1,1,1);
            dummy.updateMatrix();
            acMatrices.push(dummy.matrix.clone());
          }
        }
      }
    }

    // 4. Rooftop solar water heater arrays (tilted blue collector + white cylindrical tank)
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(const [x,z] of pts){
      if(x<minX)minX=x; if(x>maxX)maxX=x;
      if(z<minZ)minZ=z; if(z>maxZ)maxZ=z;
    }
    const solarYaw=Math.atan2(axisUx,axisUz);
    const stepX=5.8, stepZ=6.8;
    for(let x=minX+3.6;x<=maxX-3.6;x+=stepX){
      for(let z=minZ+3.6;z<=maxZ-3.6;z+=stepZ){
        if(!pointInPoly(x,z,pts))continue;
        // Keep clear of rooftop parapet edges and stair towers
        if(!pointInPoly(x+2.4,z,pts)||!pointInPoly(x-2.4,z,pts)||!pointInPoly(x,z+2.4,pts)||!pointInPoly(x,z-2.4,pts))continue;
        if(placedTowers.some(([px,pz])=>Math.hypot(px-x,pz-z)<4.8))continue;
        dummy.position.set(x,h+0.06,z);
        // Face solar panels south (+Z) for realistic northern-hemisphere orientation
        dummy.rotation.set(0,0,0);
        dummy.scale.set(1,1,1);
        dummy.updateMatrix();
        solarMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // Merge static architectural roof/trim geometry by material
  const matDefs={
    juyuanBlue:new T.MeshStandardMaterial({name:'dorm_juyuan_blue',color:0x1f3d6c,roughness:.72}),
    whiteTrim:new T.MeshStandardMaterial({name:'dorm_white_trim',color:0xf0f2ec,roughness:.78}),
    creamWall:new T.MeshStandardMaterial({name:'dorm_cream_trim',color:0xe8dcc2,roughness:.80}),
    terraRoof:new T.MeshStandardMaterial({name:'dorm_terra_roof',color:0x92402f,roughness:.76}),
    darkGlass:new T.MeshStandardMaterial({name:'dorm_shaft_glass',color:0x182b3a,roughness:.24,metalness:.18}),
    gableWhite:new T.MeshStandardMaterial({name:'dorm_gable_white',color:0xf5f5f0,roughness:.76}),
  };

  for(const [key,list] of Object.entries(buckets)){
    if(!list.length)continue;
    const normList=list.map(g=>{
      const ng=g.index?g.toNonIndexed():g;
      if(ng!==g)g.dispose();
      ng.deleteAttribute('uv');
      if(!ng.attributes.normal)ng.computeVertexNormals();
      return ng;
    });
    const merged=mergeGeometries(normList,false);
    normList.forEach(g=>g.dispose());
    if(!merged)continue;
    const mesh=new T.Mesh(merged,matDefs[key]);
    mesh.name='DormRoof_'+key;
    mesh.castShadow=false;
    mesh.receiveShadow=true;
    root.add(mesh);
  }

  // Instanced rooftop solar water heaters (2 draw calls for entire campus: dark blue collectors + white tanks)
  let solarGroup=null;
  if(solarMatrices.length){
    solarGroup=new T.Group();
    solarGroup.name='DormSolarHeaters';

    const panelGeo=new T.BoxGeometry(2.15,0.08,1.55);
    panelGeo.rotateX(0.54);
    panelGeo.translate(0,0.68,0.12);
    const panelMat=new T.MeshStandardMaterial({
      name:'dorm_solar_panel',map:solarCollectorTexture(),roughness:.26,metalness:.34
    });
    const panels=new T.InstancedMesh(panelGeo,panelMat,solarMatrices.length);

    const tankGeo=new T.CylinderGeometry(0.22,0.22,2.22,10);
    tankGeo.rotateZ(Math.PI/2);
    tankGeo.translate(0,1.24,-0.52);
    const tankMat=new T.MeshStandardMaterial({name:'dorm_solar_tank',color:0xf2f4f0,roughness:.36,metalness:.18});
    const tanks=new T.InstancedMesh(tankGeo,tankMat,solarMatrices.length);

    solarMatrices.forEach((m,i)=>{panels.setMatrixAt(i,m);tanks.setMatrixAt(i,m)});
    panels.instanceMatrix.needsUpdate=true;
    tanks.instanceMatrix.needsUpdate=true;
    solarGroup.add(panels,tanks);
    root.add(solarGroup);
  }

  // Instanced white AC outdoor units (1 draw call for entire campus!)
  let acMesh=null;
  if(acMatrices.length){
    const acGeo=new T.BoxGeometry(0.76,0.54,0.30);
    const acMat=new T.MeshStandardMaterial({
      name:'dorm_ac_unit',map:acUnitTexture(),roughness:.58,metalness:.12
    });
    acMesh=new T.InstancedMesh(acGeo,acMat,acMatrices.length);
    acMatrices.forEach((m,i)=>acMesh.setMatrixAt(i,m));
    acMesh.instanceMatrix.needsUpdate=true;
    acMesh.name='DormACUnits';
    acMesh.receiveShadow=true;
    root.add(acMesh);
  }

  scene.add(root);
  return {
    root,
    stats:{dorms:dorms.length,solar:solarMatrices.length,ac:acMatrices.length},
    update(camPos,active,quality){
      // AC units visible at mid-range & aerials, culled far away when walking for max FPS
      if(acMesh)acMesh.visible=!active||quality||camPos.z<160;
      if(solarGroup)solarGroup.visible=!active||camPos.y>12||quality;
    }
  };
}
