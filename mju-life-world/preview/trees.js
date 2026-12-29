import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {leaves} from './avenue.js';
import {seededRandom} from './stone.js';

// Use a branching skeleton shared across all instances. Low sun can shine
// between the leaf clusters. Each spray has its own plane, yaw and inclination.
export function broadleafGeometry(style){
  const random=seededRandom(430+style),twigs=[],wood=[],lobes=[];
  const up=new T.Vector3(0,1,0),v=new T.Vector3(),axis=new T.Vector3();
  const count=style?12:10;
  function branch(root,tip,radius){
    const d=tip.clone().sub(root);
    const g=new T.CylinderGeometry(radius*.27,radius,d.length(),5,1,true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()));
    const m=root.clone().lerp(tip,.5);
    g.translate(m.x,m.y,m.z);
    wood.push(g);
  }
  for(let i=0;i<count;i++){
    const a=2.39996*i, dist=(i<3?.49:1.92)+random()*(style?1.12:1.64);
    const center=new T.Vector3(Math.cos(a)*dist,(style?8.97:8.1)-dist*.71+random()*1.74,Math.sin(a)*dist);
    const rad=(style?1.35:1.62)+random()*.68;
    // Two upright sprays and a sloping upper tier keep the fork open
    // both at eye level and when looking down from the map.
    for(let k=0;k<3;k++){
      const core=new T.PlaneGeometry(rad*2.24,rad*(style?2.06:1.68))
      core.rotateZ(Math.sin(a+k)*.33).rotateX(k===2?-1.18:.24*Math.cos(a+k))
      core.rotateY(-a+k*1.53).translate(center.x,center.y+.14*k,center.z)
      const p=core.attributes.position,n=core.attributes.normal,colors=[]
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j).sub(center).normalize()
        v.y+=.64;v.normalize()
        n.setXYZ(j,v.x,v.y,v.z)
        const s=Math.min(1,.76+.065*(p.getY(j)-6))
        colors.push(s*.94,s,s*.9)
      }
      core.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      lobes.push(core)
    }
    const root=new T.Vector3(0,2.5+random()*1.68,0);
    // Short uneven buttress roots stay inside the planting pit.
    if(i<5)branch(new T.Vector3(0,.69+.13*Math.sin(i),0),new T.Vector3(.57*Math.cos(a),.025,.56*Math.sin(a)),.155);
    const elbow=root.clone().lerp(center,.6);elbow.y-=.26;elbow.x+=.37*Math.sin(a);
    branch(root,elbow,.112+random()*.064);
    branch(elbow,center,.082);
    for(let j=0;j<10;j++){
      const h=2*(j+.36)/10-1,t=j*2.4+a,r=Math.sqrt(1-h*h);
      axis.set(r*Math.cos(t),h,r*Math.sin(t));
      const tip=center.clone().addScaledVector(axis,rad*(.76+.29*random()));
      if(j%7===0)branch(elbow,tip,.041);
      const leaf=new T.PlaneGeometry(2.16+random()*1.01,2.01+random()*1.04);
      leaf.rotateZ((random()-.5)*1.18);
      leaf.rotateX(-.35+random()*.75);
      leaf.rotateY(random()*6.28);
      leaf.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis));
      leaf.translate(tip.x,tip.y,tip.z);
      const tint=[];
      for(let k=0;k<4;k++){
        const y=leaf.attributes.position.getY(k);
        const f=Math.min(1,.76+(y-4)*.062)*(.78+random()*.22);
        tint.push(f*.96,f,f*.91);
        v.fromBufferAttribute(leaf.attributes.position,k).sub(center).normalize();
        v.y+=.64;v.normalize();
        leaf.attributes.normal.setXYZ(k,v.x,v.y,v.z);
      }
      leaf.setAttribute('color',new T.Float32BufferAttribute(tint,3));
      twigs.push(leaf);
    }
  }
  return {wood:mergeGeometries(wood),leaves:mergeGeometries(twigs),core:mergeGeometries(lobes)};
}

export function farCanopyGeometry(style){
  // Replace faceted low-poly octahedron balls with crossed foliage cards using
  // soft spherical normals so distant groves read as organic leafy crowns.
  const random=seededRandom(710+style), cards=[];
  const up=new T.Vector3(0,1,0), v=new T.Vector3(), center=new T.Vector3(0,style?7.9:7.2,0);
  const clusters=style?5:4;
  for(let c=0;c<clusters;c++){
    const a=c*2.39996+random()*.6, r=c===0?0:(style?1.6:1.95)*(.8+random()*.35);
    const cx=Math.cos(a)*r, cz=Math.sin(a)*r, cy=(c===0?(style?8.8:8.2):(style?6.8:6.3)+random()*1.3);
    const rad=(c===0?3.4:2.55)+random()*.65;
    for(let k=0;k<3;k++){
      const ang=a+k*1.57+random()*.35;
      const card=new T.PlaneGeometry(rad*1.95,rad*1.68);
      card.rotateX(k===2?-1.27:(random()-.5)*.63);
      card.rotateY(ang);
      card.translate(cx+(random()-.5)*.35,cy+(random()-.5)*.35,cz+(random()-.5)*.35);
      const pos=card.attributes.position, norm=card.attributes.normal, col=[];
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).sub(center).normalize();
        v.y+=.52;v.normalize();
        norm.setXYZ(j,v.x,v.y,v.z);
        const h=T.MathUtils.clamp((pos.getY(j)-3.6)/6.4,0,1);
        const s=.64+.36*h;
        col.push(s*.94,s,s*.88);
      }
      card.setAttribute('color',new T.Float32BufferAttribute(col,3));
      cards.push(card);
    }
  }
  return mergeGeometries(cards);
}

export function metasequoiaGeometry(){
  // Tall slender upright metasequoia / eucalyptus spires seen along South Gate west flank & Furong Plaza.
  const random=seededRandom(904), cards=[], v=new T.Vector3(), center=new T.Vector3(0,7.5,0);
  for(let lvl=0;lvl<7;lvl++){
    const t=lvl/6, y=3.6+t*8.4, r=(1.75-1.15*t)*(.9+.2*random());
    const count=lvl>4?3:4;
    for(let k=0;k<count;k++){
      const ang=(k/count)*Math.PI+lvl*.65+random()*.3;
      const w=r*1.85, h=2.35-t*.45;
      const card=new T.PlaneGeometry(w,h);
      card.rotateX(-.18+random()*.36);
      card.rotateY(ang);
      card.translate(Math.cos(ang)*r*.22,y,Math.sin(ang)*r*.22);
      const pos=card.attributes.position, norm=card.attributes.normal, col=[];
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).sub(center).normalize();
        v.y+=.45;v.normalize();
        norm.setXYZ(j,v.x,v.y,v.z);
        const s=T.MathUtils.clamp(.58+.42*(pos.getY(j)-3.0)/9.2,0.52,1.0);
        col.push(s*.95,s,s*.86);
      }
      card.setAttribute('color',new T.Float32BufferAttribute(col,3));
      cards.push(card);
    }
  }
  return mergeGeometries(cards);
}

export function addFoliageSSS(mat){
  mat.customProgramCacheKey=()=>'foliage-sss-v1';
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vLeafWorld;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n#ifdef USE_INSTANCING\n vLeafWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\n vLeafWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
    s.fragmentShader='varying vec3 vLeafWorld;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      vec3 leafView=normalize(cameraPosition-vLeafWorld);
      vec3 sunApprox=normalize(vec3(.48,.86,.42));
      float backLit=pow(clamp(dot(-leafView,sunApprox),0.,1.),3.0);
      float rimLift=smoothstep(4.2,10.5,vLeafWorld.y);
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.34,.42,.12)*(backLit*.55+.08*rimLift);
    `);
  };
  return mat;
}

export function twigMaterial(){
  const map=leaves(seededRandom(8529));map.anisotropy=1;
  return addFoliageSSS(new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.37,
    alphaToCoverage:true,vertexColors:true}));
}

// A compact list of nearby crowns is updated only after moving several metres.
// Exporters use the original instance buffers, with no camera-based exclusions.
export function localBatches(){
  const batches=[],frustum=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),13),prior=new T.Quaternion(),previous=new T.Vector3(Infinity,0,0);
  function add(batch,items,radius,low=null,farMaterial=batch.material){
    const transforms=batch.instanceMatrix.array.slice();
    const colors=batch.instanceColor?.array.slice();
    let proxy
    if(low){
      proxy=new T.InstancedMesh(low,farMaterial,items.length)
      proxy.count=0;proxy.frustumCulled=false;proxy.receiveShadow=true
      if(colors)proxy.instanceColor=batch.instanceColor.clone()
      batch.parent.add(proxy)
    }
    batch.frustumCulled=false;
    batches.push({batch,items,radius,transforms,colors,proxy,
      nearList:new Int32Array(items.length).fill(-1),
      farList:proxy?new Int32Array(items.length).fill(-1):null});
  }
  // Only upload the changed prefix of the active instances, never a full
  // 9700-tree buffer when a handful of trees enter the camera frustum.
  function commit(mesh,count,from){
    mesh.count=count
    if(from>=count)return
    for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
      if(!a)continue
      const begin=a.updateRanges.length?Math.min(a.updateRanges[0].start,from*a.itemSize):from*a.itemSize
      a.clearUpdateRanges();a.addUpdateRange(begin,count*a.itemSize-begin);a.needsUpdate=true
    }
  }
  let full,aspect;
  function update(camera,cam){
    if(!cam)cam=null;
    if(full===cam?.userData.full&&aspect===cam?.aspect&&previous.distanceToSquared(camera)<25&&(!cam||prior.angleTo(cam.quaternion)<.102))return;
    full=cam?.userData.full;aspect=cam?.aspect
    const trim=cam&&camera.y<110
    if(cam){
      prior.copy(cam.quaternion);cam.updateMatrixWorld()
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    }
    previous.copy(camera);
    const budget=full?1:matchMedia('(pointer:coarse)').matches?.52:.64;
    for(const {batch,items,radius,transforms,colors,proxy,nearList,farList} of batches){
      const reach=radius*budget
      let count=0,far=0,first=Infinity,other=Infinity;
      for(let i=0;i<items.length;i++){
        const {x,z}=items[i];
        const d2=(x-camera.x)**2+(z-camera.z)**2+(camera.y-6)**2
        if(trim&&!full&&d2>360*360)continue
        if(trim&&d2>43*43){
          sphere.radius=13+Math.sqrt(d2)*.146
          sphere.center.set(x,6,z)
          if(!frustum.intersectsSphere(sphere))continue
        }
        if(d2>reach*reach){
          if(proxy){
            if(farList[far]===i){far++;continue}
            other=Math.min(other,far);farList[far]=i
            proxy.instanceMatrix.array.set(transforms.subarray(i*16,i*16+16),far*16)
            if(colors)proxy.instanceColor.array.set(colors.subarray(i*3,i*3+3),far*3)
            far++
          }
          continue
        }
        if(nearList[count]===i){count++;continue}
        first=Math.min(first,count);nearList[count]=i
        batch.instanceMatrix.array.set(transforms.subarray(i*16,i*16+16),count*16);
        if(colors)batch.instanceColor.array.set(colors.subarray(i*3,i*3+3),count*3);
        count++;
      }
      if(proxy)commit(proxy,far,other)
      commit(batch,count,first)
    }
  }
  return {add,update};
}
