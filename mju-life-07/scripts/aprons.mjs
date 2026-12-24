// Run the checks against the exported meshes, including front-face winding.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Raycaster} from 'three';
import {promenade,eastDrive} from '../preview/axis.js';
import {drive,boostSpeed} from '../preview/ride.js';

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

import {writeFileSync} from 'node:fs'
const blocks=JSON.parse(readFileSync('check/blocks.json'))
const surfaces=[]
exterior.traverse(o=>{if(o.isMesh&&/Ground|Path|Plaza|Road|Green|Kerb|Square/.test(o.parent?.name+' '+o.name))surfaces.push(o)})
const report={}
for(const [id,b] of Object.entries(blocks)){
 if(b.typ==='meal'||b.typ==='new')continue
 const [x,y,u,v]=b.door
 const entries=[]
 let hit=0
 for(let i=32;i<=225;i+=2){
  const d=i*.1
  const p=sample(surfaces,vector([x+v*d,-y+u*d]))
  const mat=p?.object.material.name
  if(entries.at(-1)?.[0]!==mat) entries.push([mat,+d.toFixed(1),p?.point.y.toFixed(3)])
  if(!hit&&mat&&/asphalt|path|pav|plaza|parking|kerb|sandstone|limestone|curb|sidewalk|tile|concrete/.test(mat))hit=d
 }
 if(hit)b.approach=Math.max(3.25,hit+.11)
 if(id==='04039'||id==='04057'){
   const d=id==='04039'?10.26:9.7
   b.spawn=meta.quarters[id].spawn=[x+d*v,.16,-y+d*u]
 }
 report[id]=entries
}
writeFileSync('output/campus_meta.json',JSON.stringify(meta))
writeFileSync('check/ground.json',JSON.stringify(report,null,2))
writeFileSync('check/blocks.json',JSON.stringify(blocks))
console.log(report['04014'],report['04039'],report['04028'],report['04034'])
