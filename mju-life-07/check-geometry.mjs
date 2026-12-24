// Run the checks against the exported meshes, including front-face winding.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Raycaster} from 'three';
import {promenade,eastDrive} from './preview/axis.js';
import {drive,boostSpeed} from './preview/ride.js';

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
  if(b.axisXZ.length>2){
    const line=b.axisXZ.map(vector);
    assert.equal(b.deckY.length,line.length);
    assert.ok(Math.max(...b.deckY)>3 && Math.abs(b.deckY[0]-.435)<.001 && Math.abs(b.deckY.at(-1)-.435)<.001);
    const village=exterior.getObjectByName('Zhishan_Backdrop');
    assert.ok(village);
    let length=0;
    for(let i=1;i<line.length;i++){
      const a=line[i-1],c=line[i],dir=c.clone().sub(a).normalize();
      const normal=new Vector3(dir.z,0,-dir.x);
      length+=c.distanceTo(a);
      const y=(b.deckY[i]+b.deckY[i-1])/2;
      assert.ok(Math.abs(b.deckY[i]-b.deckY[i-1])<.046*c.distanceTo(a));
      const center=a.clone().lerp(c,.5).setY(y+1.35);
      assert.ok(!sample([village],center.clone().setY(22),down,24),'Bridge blocked by west bank at '+i);
      if(i%3===1)
        assert.equal(sample([bridges],center)?.object.material.name,'road_marking_yellow','Centre marking '+i);
      for(const side of [-1,1]){
        const shoulder=center.clone().addScaledVector(normal,side*3.48);
        assert.equal(sample([bridges],shoulder)?.object.material.name,'road_marking','Edge line '+i);
      }
      for(const u of [-4.22,-3,0,3,4.22]){
        const p=center.clone().addScaledVector(normal,u);
        const hit=sample([bridges],p);
        assert.ok(hit && Math.abs(hit.point.y-y-(Math.abs(u)>3.7?.122:0))<.018,b.id+' curve '+i);
      }
      if(i===1||i===line.length-1){
        const end=i===1?a:c;
        for(const u of [-2.8,0,2.8])for(const d of [1,2,3]){
          const p=end.clone().addScaledVector(normal,u).addScaledVector(dir,i===1?-d:d);
          assert.ok(Math.abs(sample([bridges],p).point.y-(.435-.1*d))<.013,b.id+' approach');
        }
      }
    }
    assert.ok(Math.abs(length-b.length)<.05);
    continue;
  }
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
  if(/^(gate|plaza)-(east|west)$/.test(b.id)){
    for(const side of [-1,1]){
      const u=side*(b.width/2-.72);
      for(const d of [-2,1,b.length-1,b.length+2]){
        const hit=sample([bridges],at(d,u));
        assert.equal(hit?.object.material.name,'road_marking',b.id+' edge line at '+d);
      }
      const rayDir=lateral.clone().multiplyScalar(side);
      const origin=at(1.31,0);
      assert.ok(sample([bridges],origin.setY(.98),rayDir,b.width/2),b.id+' stone panel');
      assert.ok(!sample([bridges],origin.setY(1.28),rayDir,b.width/2),b.id+' opening under rail');
    }
  }
  if(/^(gate|plaza)-(walk|east)$/.test(b.id)){
    const mid=at(b.length/2,0);
    const path=b.id.endsWith('-walk')?promenade:eastDrive;
    const line=path.map(([x,,z])=>new Vector3(x,2,z));
    assert.ok(line.slice(1).some((q,i)=>{
      const p=line[i];
      const da=p.clone().sub(mid).dot(forward),db=q.clone().sub(mid).dot(forward);
      return da*db<0 && Math.max(...[p,q].map(r=>Math.abs(r.clone().sub(mid).dot(lateral))))<b.width/2-1;
    }),b.id+' rail clearance');
  }
}
const halls=[],academicModels=[];
// The guided walk and minimap come from the same river centreline. Query the
// exported surface even on the bevels, near both edges and at both entrances.
const timber=exterior.getObjectByName('Qingzhi_Walk');
for(const [key,material,limits] of [['boardwalk','river_boards',[149,163]],['promenade','granite_path',[225,236]]]){
const path=meta.plan[key].map(vector);
const len=path.slice(1).reduce((v,p,i)=>v+p.distanceTo(path[i]),0)
assert.ok(len>=limits[0]&&len<=limits[1],key+' span '+len);
for(let i=1;i<path.length;i++){
  const delta=path[i].clone().sub(path[i-1]);
  const normal=new Vector3(delta.z,0,-delta.x).normalize();
  assert.ok(delta.length()<2.2);
  for(const ratio of [.1,.5,.9])for(const u of [-1.2,0,1.2]){
    const p=path[i-1].clone().lerp(path[i],ratio).addScaledVector(normal,u);
    assert.equal(sample([timber],p)?.object.material.name,material,key+' missing surface '+i);
  }
}
console.log(key,len,path.length)
}
const aien=exterior.getObjectByName('B04114_Grandstand');
assert.equal(meta.buildings.find(b=>b.mapid==='04114').roof,'tensile');
for(const z of [-331.3,-340,-348.7]){
  const roof=sample([aien],new Vector3(-452.4,10,z),down,6);
  assert.ok(roof?.point.y>7.2,'missing membrane peak at '+z);
}
const canteen=exterior.getObjectByName('B04047_Juyuan');
for(const x of [-192,-156]){
  const roof=sample([canteen],new Vector3(x,4,-752),down,4);
  assert.equal(roof?.object.material.name,'metal_roof');
}
assert.equal(sample([canteen],new Vector3(-174,4,-752),down,4)?.object.material.name,'granite_path');
// Check the exported rubber, including the bends and the fourth-lane guide.
const sports=[exterior.getObjectByName('Campus_Track')];
for(const [id,track] of Object.entries(meta.tracks)){
  const loop=track.loop.map(vector);
  assert.ok(loop[0].distanceTo(loop.at(-1))<.01,id+' lap open');
  const distance=loop.slice(1).reduce((d,p,i)=>d+p.distanceTo(loop[i]),0);
  assert.ok(Math.abs(distance-track.length)<.1,id+' distance');
  assert.equal(track.lanes,8);
  const forward=loop[1].clone().sub(loop[0]).normalize();
  const outward=new Vector3(-forward.z,0,forward.x);
  const mid=loop[0].clone().lerp(loop[1],.36);
  for(let i=0;i<=8;i++){
    const p=mid.clone().addScaledVector(outward,(i-3.5)*track.lane_width);
    assert.equal(sample(sports,p)?.object.material.name,'court_line',id+' boundary '+i);
  }
  for(let i=1;i<loop.length;i++){
    const n=Math.ceil(loop[i].distanceTo(loop[i-1])/3.5);
    for(let k=0;k<n;k++){
      const p=loop[i-1].clone().lerp(loop[i],k/n);
      const mat=sample(sports,p)?.object.material.name;
      assert.ok(['track_red','court_line'].includes(mat),id+' off track at '+i+' '+mat);
    }
  }
}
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
// The twelve loggia centre lines must be open at head height. A flat
// decorative arch on top of an old window wall fails this test.
for(const [x,z,u,v] of [
  [327.57,271.67,.979,.202],[326.20,277.79,.972,.235],[324.64,283.87,.965,.262],[322.91,289.90,.957,.290],
  [316.10,164.99,.923,-.384],[318.43,170.80,.933,-.360],[320.56,176.68,.947,-.321],[322.53,182.62,.951,-.309],
  [245.37,84.15,.526,-.851],[250.67,87.51,.545,-.839],[255.88,91.01,.569,-.822],[261.03,94.60,.575,-.818]
]){
  const dir=new Vector3(u,0,v).normalize();
  const origin=new Vector3(x,1.86,z).addScaledVector(dir,-2.5);
  const obstruction=sample(halls,origin,dir,4.7);
  assert.ok(!obstruction,'Teaching arcade at '+x+' blocked by '+obstruction?.object.name);
}
for(const model of academicModels){
  const first=model.children.filter(n=>n.name.includes('_L1_'));
  const finishes=new Set();
  for(const node of first)node.traverse(o=>{if(o.isMesh)finishes.add(o.material.name)});
  for(const material of ['stair_green','class_floor','class_panel','class_curtain'])
    assert.ok(finishes.has(material),'Missing '+material+' in '+first[0].name);
}
assert.deepEqual(meta.teaching_directories.map(d=>d[0]),['2A','2B','1A','1B']);
const lib=await load(meta.indoor_buildings['04063'].glb_file);
const nodes=[exterior,...academicModels,lib];
const L=(u,v)=>[.829038*u-.559193*v,-.559193*u-.829038*v];
const H=(s,d)=>[455.2+.809017*d-.587785*s,826-.587785*d-.809017*s];
// Follow the actual travel direction through the exported meshes. Cast near
// both sides of traffic lanes, too, so a resurfaced road cannot hide a wall.
for(const [name,a,b,kind] of [
  ['Teaching road',[445.7,298],[446,165],'asphalt'],
  ['1B',[340,325.2],[420,325.2],'asphalt'],
  ['Library street',L(-105,7.6),L(95,7.6),'asphalt'],
  ['Haixia underpass',[-463,-563],[-488,-602],'asphalt'],
  ['Fumo underpass',[-430,-516],[-444,-536],'asphalt'],
  ['Administration passage',[482,472],[506,472],'asphalt'],
  ['Garden approach',[75.1,351.4],[86.6,317.7],'garden'],
  ['Garden diagonal',[65,292.45],[146,237.45],'stone'],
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
    const ok=road?['road_asphalt','road_marking','yellow_line']:['granite_path','red_pavers','cream_stone','corridor_tile','sandstone'];
    if(kind==='garden')ok.push('bridge_deck','ashlar');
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
const houses=meta.buildings.filter(b=>b.style==='dorm');
assert.equal(houses.length,29);
assert.equal(new Set(houses.map(b=>b.residence_style)).size,8);
assert.ok(houses.every(b=>b.facade_bays>0));
const canopy=heightAt(-264.33,-804,dormBlock);
assert.ok(canopy>6 && canopy<7,'Mingda canopy must have open sky');
assert.ok(heightAt(-271,-803,dormBlock)>18);
// Sample each side of the former break and the centre of the T turn.
const driveable=new Set(['road_asphalt','road_marking','yellow_line']);
const surface=[exterior.getObjectByName('Campus_Roads')];
// Target the paving mesh itself, so a floor that covers stray asphalt cannot mask a regression.
for(const p of [[4.3,143.4],[-172.9,141.8],[102.4,73.6],[-136.8,-312.2],
                [357.8,-63.7],[327.4,-85.8],[218.7,-280.7],[-116.8,-417.1],
                [-68.9,-358.3],[337.8,-140.1],[650.5,-14]]){
  assert.ok(!driveable.has(sample(surface,vector(p))?.object.material.name),'Asphalt through building '+p);
}
for(const [x,z,soffit] of [[-471.7,-576.47,4.25],[-437.02,-525.99,4.25],[495,472,2.82]]){
  const hit=sample([exterior],vector([x,z]),new Vector3(0,1,0),6);
  assert.ok(hit && Math.abs(hit.point.y-soffit)<.015,'Missing or low passage at '+x);
}
// Follow every shifted navigation vertex. Check both the pavement and incident edge weights.
const sourceGraph=JSON.parse(readFileSync('data/walk.json'));
const graph=JSON.parse(readFileSync('output/'+meta.walk_graph));
const moved=new Set();
const spur=[...meta.plan.boardwalk,...meta.plan.promenade];
assert.equal(graph.n.length,sourceGraph.n.length+2*spur.length);
assert.equal(graph.e.length,sourceGraph.e.length+3*(spur.length+1));
const start=sourceGraph.n.length/2
assert.ok(!('boardwalkBranch' in meta.plan))
const eastStart=meta.plan.boardwalkEast
assert.ok(eastStart>5 && eastStart<meta.plan.boardwalk.length-5)
for(let i=1;i<meta.plan.boardwalk.length;i++){
  assert.ok(meta.plan.boardwalk[i][0]>meta.plan.boardwalk[i-1][0],'shoreline doubles back')
}
for(let i=0;i<spur.length;i++){
  const j=sourceGraph.n.length+2*i;
  assert.deepEqual([graph.n[j],-graph.n[j+1]],spur[i]);
}
for(let i=0;i<sourceGraph.n.length;i+=2){
  const x=graph.n[i],z=-graph.n[i+1];
  if(x===sourceGraph.n[i] && z===-sourceGraph.n[i+1])continue;
  moved.add(i/2);
  const hit=sample(surface,vector([x,z]));
  assert.ok(driveable.has(hit?.object.material.name),'Navigation off road at '+[x,z]);
}
assert.ok(moved.size>0);
for(let i=0;i<graph.e.length;i+=3){
  const a=graph.e[i],b=graph.e[i+1];
  if(i<sourceGraph.e.length){
    assert.equal(a,sourceGraph.e[i]);assert.equal(b,sourceGraph.e[i+1]);
    if(!moved.has(a)&&!moved.has(b))continue;
  }else assert.ok(a>=sourceGraph.n.length/2 && graph.e[i+2]<6.5);
  const metres=Math.hypot(graph.n[2*a]-graph.n[2*b],graph.n[2*a+1]-graph.n[2*b+1]);
  assert.ok(Math.abs(metres-graph.e[i+2])<.001 && metres>0,'Bad detour length at '+i);
}
for(const [x,z] of [[443.15,135],[445.85,280],[444.74,311],[444.65,313],[444.05,325],
                     [443,340],[441,370],[438.5,410],[432.27,450],[424.5,500],
                     [10,-280],[243,-112],[395.7,-35],[506.9,20]]){
  for(const d of [-2.6,0,2.6]){
    const mat=sample([exterior],vector([x+d,z]))?.object.material.name;
    assert.ok(driveable.has(mat),'Break at '+[x+d,z]+': '+mat);
  }
}
for(const z of [309,311,313,317,330,335]){
  const mat=sample([exterior],vector([450.4,z]))?.object.material.name;
  assert.ok(!driveable.has(mat),'Duplicate road at '+z);
}
for(const x of [435,437,439,440,441,442,443,444]){
  const mat=sample([exterior],vector([x,324.4]))?.object.material.name;
  assert.ok(driveable.has(mat),'Blocked 1B turn at '+x+' by '+mat);
}
const scooter={speed:0,turn:0,lean:0};
for(let i=0;i<100;i++)drive(scooter,.05,1,0,true,false);
assert.equal(scooter.speed,boostSpeed);
assert.ok(drive(scooter,.05,1,1,false,false).rotation<0);
for(let i=0;i<24;i++)drive(scooter,.05,1,0,false,true);
assert.equal(scooter.speed,0);
drive(scooter,.05,-1,0,false,false);
assert.ok(scooter.speed<0);
assert.equal(heightAt(-166,-556,dormBlock),undefined);
assert.ok(heightAt(-166,-540,dormBlock)>15);
console.log('Checked bridges, 15 routes, twelve arches, classrooms, 29 residences, 1B turn, scooter dynamics and',moved.size,'rerouted vertices.');
