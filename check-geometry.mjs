// Run the checks against the exported meshes, including front-face winding.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Raycaster} from 'three';
import {promenade} from './preview/axis.js';

const meta=JSON.parse(readFileSync('output/campus_meta.json'));
const loader=new GLTFLoader();
async function load(file){
  const bytes=readFileSync('output/'+file);
  const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  const {scene}=await loader.parseAsync(buffer,'');
  scene.updateMatrixWorld(true);
  return scene;
}
const down=new Vector3(0,-1,0);
const vector=([x,z])=>new Vector3(x,2,z);
const exterior=await load(meta.exterior_glb);
const bridges=exterior.getObjectByName('Campus_Bridges');
const ray=new Raycaster();
function sample(nodes,origin,direction=down,far=2.1){
  ray.set(origin,direction);ray.far=far;
  return ray.intersectObjects(nodes,true)[0];
}
for(const b of meta.crossings){
  const [a,c]=b.axisXZ.map(vector);
  const forward=c.clone().sub(a).normalize();
  const lateral=new Vector3(forward.z,0,-forward.x);
  const at=(d,u)=>a.clone().addScaledVector(forward,d).addScaledVector(lateral,u);
  if(b.kind==='pending'){
    assert.equal(sample([bridges],at(b.length/2,0)),undefined,b.id);
    continue;
  }
  for(const u of [0,b.width/2-1,1-b.width/2]){
    let prev=null;
    for(let d=-3;d<b.length+3.01;d+=.5){
      const hit=sample([bridges],at(d,u));
      assert.ok(hit,b.id+' has a gap at '+d);
      const h=hit.point.y;
      if(d>=0&&d<=b.length)assert.ok(h>=.43 && h<.46,b.id+' deck height '+h);
      if(prev!==null)assert.ok(Math.abs(h-prev)<.08,b.id+' ramp step');
      prev=h;
    }
  }
  if(b.id.endsWith('-walk')){
    const mid=at(b.length/2,0);
    const line=promenade.map(([x,,z])=>new Vector3(x,2,z));
    assert.ok(line.slice(1).some((q,i)=>{
      const p=line[i];
      const da=p.clone().sub(mid).dot(forward),db=q.clone().sub(mid).dot(forward);
      return da*db<0 && Math.max(...[p,q].map(r=>Math.abs(r.clone().sub(mid).dot(lateral))))<b.width/2-1;
    }),b.id+' rail clearance');
  }
}
const halls=[],academicModels=[];
for(const id of ['04001','04002','04003']){
  const model=await load(meta.indoor_buildings[id].glb_file);
  if(id==='04001')for(const level of [7,8,9]){
    assert.ok(model.getObjectByName('B04001_L'+level+'_Clock'));
    assert.ok(!model.getObjectByName('B04001_L'+level+'_Furniture'));
  }
  academicModels.push(model);
  halls.push(...model.children.filter(obj=>obj.name.includes('_L1_')));
}
for(const [x,z,u,v] of [[331.93,204.02,.167,.986],[281.29,106.35,.724,.69]]){
  const center=vector([x,z]),direction=new Vector3(u,0,v).normalize();
  for(const t of [-1.4,-.4,0,.4,1.4]){
    const h=sample(halls,center.clone().addScaledVector(direction,t))?.point.y;
    assert.ok(Math.abs(h-.24)<.012,'Missing floor at joint '+x+' '+t+' '+h);
  }
  for(const height of [.73,1.48]){
    const hit=sample(halls,center.clone().setY(height).addScaledVector(direction,-1.7),direction,3.4);
    assert.ok(!hit,'Ground floor blocked at joint '+x+' by '+hit?.object.material.name);
  }
}
const lib=await load(meta.indoor_buildings['04063'].glb_file);
const nodes=[exterior,...academicModels,lib];
const L=(u,v)=>[.829038*u-.559193*v,-.559193*u-.829038*v];
const H=(s,d)=>[455.2+.809017*d-.587785*s,826-.587785*d-.809017*s];
// Follow the actual travel direction through the exported meshes. Cast near
// both sides of traffic lanes, too, so a resurfaced road cannot hide a wall.
for(const [name,a,b,kind] of [
  ['1B',[340,325.2],[420,325.2],'asphalt'],
  ['Library street',L(-105,7.6),L(95,7.6),'asphalt'],
  ['1–2 gallery',[316,225],[352,225],'stone'],
  ['2–3 gallery',[274,134],[303.1,114.6],'stone'],
  ['Boxue N–S',L(-10.5,13),L(-10.5,77),'stone'],
  ['Boxue W–E',L(-39,47.75),L(31,47.75),'stone'],
  ['Hotel entrance',H(0,32),H(0,4),'porch'],
  ['Gym apron',[-260,-438],[-260,-462],'stone'],
  ['Library forecourt',L(7.6,-101),L(7.6,-12),'asphalt']
]){
  const start=vector(a),end=vector(b),dir=end.clone().sub(start).normalize();
  const span=end.distanceTo(start),road=kind==='asphalt';
  const across=new Vector3(dir.z,0,-dir.x);
  for(const offset of road?[-1.4,0,1.4]:[-.32,0,.32]){
    const origin=start.clone().addScaledVector(across,offset);
    for(const height of [kind==='porch' ? .97 : .64,1.55,2.52]){
      const hit=sample(nodes,origin.clone().setY(height),dir,span);
      assert.ok(!hit,name+' blocked at '+hit?.distance+' by '+hit?.object.name);
    }
  }
  for(let t=.5;t<span;t+=3.5){
    const hit=sample(nodes,start.clone().addScaledVector(dir,t));
    const mat=hit?.object.material.name;
    const ok=road?['road_asphalt','road_marking']:['granite_path','red_pavers','cream_stone','corridor_tile','sandstone'];
    assert.ok(ok.includes(mat),name+' unexpected surface '+mat+' at '+t);
  }
}
// The level above each open gallery must remain. A bare gap is also an error.
for(const [x,z] of [[334,225],[294,120.67]]){
  const mid=vector([x,z]);
  const hit=sample(academicModels,
    mid,new Vector3(0,1,0),7);
  assert.ok(hit && hit.point.y>5.5,'Missing elevated classroom or low ceiling '+x);
}
assert.deepEqual(meta.buildings.find(b=>b.mapid==='04013').hotel.wings,[4,6]);
// Verify the actual roofs, paving and courtyard voids in the geometry.
const heightAt=(x,z,nodes=[exterior])=>sample(nodes,new Vector3(x,56,z),down,60)?.point.y;
assert.ok(heightAt(-255.6,-516)>18 && heightAt(-225,-516)<15);
for(const d of [-9.53,9.53]){
  assert.ok(heightAt(-224.77+.829*d,-411.97-.5592*d)>8.8);
}
for(const u of [-48.59,25.94])for(const v of [-18.04,-94.43]){
  assert.ok(heightAt(...L(u,v))>14);
}
for(const [x,z,material] of [[163.59,219.84,'dark_rib'],[-256.3,201.45,'pool']]){
  assert.equal(sample([exterior],vector([x,z]))?.object.material.name,material);
}
assert.equal(meta.buildings.filter(b=>b.courtyard).length,9);
const dormBlock=[exterior.getObjectByName('Campus_Buildings_Exterior')];
assert.equal(heightAt(-166,-556,dormBlock),undefined);
assert.ok(heightAt(-166,-540,dormBlock)>15);
console.log('Checked bridges, clock tower, nine routes, road materials, galleries, roofs, courtyards and paving.');
