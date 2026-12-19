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
    const core=new T.IcosahedronGeometry(rad*.78,0);
    core.scale(1,style?1.19:.81,1).translate(center.x,center.y,center.z);
    const p=core.attributes.position,n=core.attributes.normal,colors=[];
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j).sub(center).normalize();
      v.y+=.26;v.normalize();
      n.setXYZ(j,v.x,v.y,v.z);
      const s=Math.min(1,.62+.088*(p.getY(j)-6));
      colors.push(s*.89,s,s*.84);
    }
    core.setAttribute('color',new T.Float32BufferAttribute(colors,3));lobes.push(core);
    const root=new T.Vector3(0,2.2+random()*2.1,0);
    const elbow=root.clone().lerp(center,.6);elbow.y-=.26;elbow.x+=.37*Math.sin(a);
    branch(root,elbow,.112+random()*.064);
    branch(elbow,center,.082);
    for(let j=0;j<15;j++){
      const h=2*(j+.36)/15-1,t=j*2.4+a,r=Math.sqrt(1-h*h);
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

export function twigMaterial(){
  const map=leaves(seededRandom(8529));
  return new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.37,
    alphaToCoverage:true,vertexColors:true});
}

// A compact list of nearby crowns is updated only after moving several metres.
// Exporters use the original instance buffers, with no camera-based exclusions.
export function localBatches(){
  const batches=[],previous=new T.Vector3(Infinity,0,0);
  function add(batch,items,radius){
    const transforms=batch.instanceMatrix.array.slice();
    const colors=batch.instanceColor?.array.slice();
    batch.frustumCulled=false;
    batches.push({batch,items,radius,transforms,colors});
  }
  function update(camera){
    if(previous.distanceToSquared(camera)<49)return;
    previous.copy(camera);
    for(const {batch,items,radius,transforms,colors} of batches){
      let count=0;
      for(let i=0;i<items.length;i++){
        const {x,z}=items[i];
        if((x-camera.x)**2+(z-camera.z)**2+(camera.y-6)**2>radius*radius)continue;
        batch.instanceMatrix.array.set(transforms.subarray(i*16,i*16+16),count*16);
        if(colors)batch.instanceColor.array.set(colors.subarray(i*3,i*3+3),count*3);
        count++;
      }
      batch.count=count;batch.instanceMatrix.needsUpdate=true;
      if(colors)batch.instanceColor.needsUpdate=true;
    }
  }
  return {add,update};
}
