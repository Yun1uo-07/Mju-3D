import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import helvetiker from 'three/examples/fonts/helvetiker_bold.typeface.json' with {type:'json'};
import {angle, world} from './axis.js';
import {inscription, palette, stoneUV, surface, seededRandom} from './stone.js';
import {furong} from './furong.js';
import {plantAvenue} from './avenue.js';
import {gateApproach,plazaDisplay} from './entrance.js';
import {localBatches} from './trees.js';

const pi=Math.PI;
const vec=(...v)=>new T.Vector3(...v);

// Merge fixed details by location, material and collision type. Walkable slabs
// have real risers. Narrow plant details never enter the collision queries.
function masonry(root,name,collisions) {
  const batches=new Map();
  function put(m,g,x,y,z,solid=true,yaw=0){
    g.rotateY(yaw);g.translate(x,y,z);
    if(m.userData.meters)stoneUV(g,m.userData.meters);
    const key=m.id+':'+solid;
    if(!batches.has(key)) batches.set(key,{parts:[],m,solid});
    batches.get(key).parts.push(g.index?g.toNonIndexed():g);
  }
  const box=(m,x,y,z,w,h,d,solid=true,yaw=0)=>put(m,new T.BoxGeometry(w,h,d),x,y,z,solid,yaw);
  const pole=(m,x,y,z,rt,rb,h,solid=false)=>put(m,new T.CylinderGeometry(rt,rb,h,12),x,y+h/2,z,solid);
  function flush(){
    const group=new T.Group();group.name=name;root.add(group);
    for(const {parts,m,solid} of batches.values()){
      const mesh=new T.Mesh(mergeGeometries(parts),m);
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);if(solid)collisions.push(mesh);
    }
    batches.clear();
  }
  return {put,box,pole,flush};
}

function flagTexture() {
  return surface(600,400,ctx=>{
    ctx.fillStyle='#e21b14';ctx.fillRect(0,0,600,400);
    ctx.fillStyle='#ffde00';
    for(const [x,y,r] of [[100,100,60],[200,40,20],[240,80,20],[240,140,20],[200,180,20]]){
      const a=r>20?-pi/2:Math.atan2(100-y,100-x);
      ctx.beginPath();
      for(let j=0;j<10;j++){
        const d=j%2?r*.382:r;
        ctx.lineTo(x+d*Math.cos(a+j*pi/5),y+d*Math.sin(a+j*pi/5));
      }
      ctx.closePath();ctx.fill();
    }
  });
}

function banner(root,x,top,z,w,h,material,phase) {
  const g=new T.PlaneGeometry(w,h,16,10);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i);
    p.setXYZ(i,u*w*(.9+.07*v),h*(v-1)-u*(.12*h+.09*Math.cos(7*u+phase)),
      u*w*(.19*Math.sin(u*7+v*1.5+phase)+.08*Math.sin(u*14+v)));
  }
  g.computeVertexNormals();
  const flag=new T.Mesh(g,material);flag.position.set(x,top,z);
  flag.castShadow=flag.receiveShadow=true;
  root.add(flag);
}

function southGate(root,m,collisions) {
  const {box,pole,put,flush}=masonry(root,'南门 · 校名墙与门卫室',collisions);
  const cx=-1, z=415.5;
  // Entrance forecourt, central grass panel and drainage kerbs.
  box(m.paving,cx,.082,434,30.9,.18,54);
  box(m.path,cx,.085,468,31,.16,14);
  box(m.basalt,cx,.192,433.6,26.1,.18,33.4);
  box(m.turf,cx,.237,433.6,25.82,.13,33.14);
  box(m.pearl,cx,.272,z,19.9,.26,2.25);
  box(m.ash,cx,.43,z,19.8,.1,2.04);
  box(m.pearl,cx,1.945,z,18,2.95,1.3);
  box(m.ash,cx,3.44,z,18.04,.055,1.36,false);
  for(const dx of [-6,-3,0,3,6])box(m.ash,cx+dx,1.945,z+.653,.011,2.94,.008,false);
  put(inscription([['闽江大学',1024,274,444,485]],2048,512),
    new T.PlaneGeometry(11.74,2.81),cx,1.985,z+.666,false);

  const letters=new TextGeometry('MINJIANG UNIVERSITY',{
    font:new FontLoader().parse(helvetiker),size:1,depth:.42,
    bevelEnabled:true,bevelSegments:2,bevelThickness:.012,bevelSize:.01,curveSegments:6
  });
  letters.center();letters.computeBoundingBox();
  const size=letters.boundingBox.getSize(vec());
  letters.scale(21.2/size.x,1.08/size.y,1.3);
  put(m.pearl,letters,cx,.737,453.12);
  box(m.ash,cx,.181,453.12,22.1,.035,1.15);
  const red=new T.MeshStandardMaterial({color:0xd60b13,side:T.DoubleSide,roughness:.8});
  for(const sign of [-1,1]) {
    const u=cx+14.15*sign;
    // Guard booths sit either side of the lettering.
    box(m.basalt,u,.26,451.9,2.55,.37,4.38);
    box(m.ash,u,.77,451.9,2.25,.83,4.1);
    box(m.glass,u,2,451.9,2.24,1.73,4.09);
    box(m.pearl,u,2.99,451.9,2.8,.26,4.6);
    box(m.black,u,3.16,451.9,2.86,.1,4.64);
    for(const dx of [-1.1,1.1])for(const dz of [-2,-.67,.67,2])
      box(m.steel,u+dx,2,451.9+dz,.09,1.75,.12,false);
    for(const dx of [-.76,0,.76])box(m.steel,u+dx,2,453.97,.061,1.76,.075,false);
    box(m.pearl,u,.79,454,.99,.48,.13,false);
    for(let j=0;j<5;j++){
      const x=cx+sign*13.62, fz=416.9+j*3.15;
      pole(m.basalt,x,.17,fz,.16,.24,.29,true);
      pole(m.steel,x,.45,fz,.018,.033,2.94,true);
      put(m.steel,new T.SphereGeometry(.06,8,6),x,3.4,fz,false);
      banner(root,x,3.27,fz,.84,1.94,red,j*.47+sign);
    }
    // Driveway paint is part of Campus_Roads so there is only one centre line.
    for(let j=0;j<4;j++){
      const x=cx+sign*(1.4+2.1*j);
      box(m.black,x,.414,417.6,.52,.22,.24,false);
      box(m.lamp,x,.52,417.6,.43,.04,.18,false);
    }

  }
  flush();
}

function square(root,m,collisions) {
  const {box,pole,put,flush}=masonry(root,'芙蓉广场 · 办学理念石与旗台',collisions);
  box(m.paving,0,.075,79,53,.19,30.4);
  for(let i=0;i<6;i++){
    const h=.15*(i+1);
    box(m.ash,0,.17+h/2,80,29-i*.76,h,27.5-i*.88);
    box(m.paving,0,.17+h+.011,80,29-i*.76,.022,27.5-i*.88);
    box(m.basalt,0,.17+h-.036,93.75-i*.44,29-i*.76,.017,.014,false);
  }
  for(const x of [-10.8,-6.4,6.4,10.8])box(m.basalt,x,1.093,80,.083,.012,23.1,false);
  for(const z of [70,76,83,90])box(m.basalt,0,1.094,z,25.2,.012,.08,false);
  for(let j=0;j<3;j++)box(m.ash,0,1.15+j*.145,79,5-j*.62,.15,5-j*.62);
  pole(m.steel,0,1.5,79,.059,.145,20,true);
  put(m.steel,new T.SphereGeometry(.15,10,8),0,21.55,79,false);
  banner(root,0,21.25,79,3.6,2.4,new T.MeshStandardMaterial({map:flagTexture(),side:T.DoubleSide}),1.9);

  // Granite monolith with a level inscription bed and an asymmetric crown.
  const rock=new RoundedBoxGeometry(5.76,1.89,1.57,7,.45);
  const p=rock.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const top=Math.max(0,(y-.25)/.695);
    const noise=.036*Math.sin(x*4.4+z*3.6)*Math.sin(6*y+z*9)+.017*Math.sin(y*15+z*11-x*13);
    const edge=Math.min(1,Math.max(0,Math.abs(x)-2.05,Math.abs(y)-.58)*3);
    p.setXYZ(i,x+noise*edge,y+top*(-.071*x-.013*x*x+noise),Math.min(.785,z+noise*edge));
  }
  rock.computeVertexNormals();
  box(m.basalt,0,1.16,89.55,5.86,.135,1.69);
  put(m.boulder,rock,0,2.093,89.55);
  const face=inscription([['不求最大 但求最优',861,177,192,183],['但求适应社会需要',1178,433,194,192]],2048,624);
  put(face,new T.PlaneGeometry(4.94,1.48),0,2.03,90.352,false);
  flush();
}

function waterfront(root,m,collisions) {
  const {box,put,pole,flush}=masonry(root,'芙蓉广场 · 临水立碑与水岸台阶',collisions);
  const disk=(mat,x,y,z,r,h)=>put(mat,new T.CylinderGeometry(r,r,h,100),x,y,z);
  // Concentric seating steps descending to the water.
  for(let j=0;j<6;j++){
    const height=.16+.145*j;
    disk(j===5?m.path:m.ash,.3,height/2,-.25,30.4-.95*j,height);
  }
  const ring=(mat,ri,ro,y,start=0,length=pi*2)=>{
    const arc=new T.RingGeometry(ri,ro,120,1,start,length);
    put(mat,arc.rotateX(-pi/2),.3,y,-.25,false);
  };
  ring(m.pearl,22.5,22.92,.894);ring(m.pearl,16.7,17.04,.894);
  ring(m.rose,8.8,16.1,.896,.03,pi-.06);
  ring(m.pearl,8.53,8.85,.898,0,pi);
  ring(m.pearl,16.06,16.38,.898,0,pi);
  for(let j=0;j<=13;j++){
    const a=.09+j*(pi-.18)/13;
    const x=.3+20.55*Math.cos(a),z=-.25-20.55*Math.sin(a);
    box(m.basalt,x,1.082,z,.56,.39,1.58,true,a);
    box(m.pearl,x,1.312,z,.7,.1,1.7,true,a);
  }
  box(m.paving,0,.42,32.8,15,.94,16.4);
  for(let j=0;j<6;j++)box(m.ash,0,.425-j*.065,41.21+j*.45,15,.85-j*.13,.46);
  for(let j=0;j<3;j++)box(m.ash,0,.99+.2*j,23.5,8.6-.61*j,.2,4-.61*j);
  box(m.umber,0,4.96,23.5,5.32,7,1.12);
  box(m.basalt,0,1.74,23.5,5.77,.48,1.49);
  box(m.ash,0,8.53,23.5,5.48,.17,1.3);
  // The aerial photograph establishes a pale inset. Mark the title only,
  // without inventing a facsimile of a long, illegible inscription.
  for(const side of [-1,1]){
    box(m.pearl,0,5.23,23.5+.57*side,4.05,4.07,.075,false);
    const title=inscription([['闽江学院赋',512,144,158,177]],1024,256,'#743725','KaiTi, serif');
    put(title,new T.PlaneGeometry(3.48,.86),0,5.23,23.5+.62*side,false,side>0?0:pi);
  }
  for(const sign of [-1,1])for(let j=0;j<6;j++){
    const x=6.97*sign,z=42.2+4*j;
    pole(m.black,x,.16,z,.063,.105,.73,true);
    pole(m.lamp,x,.89,z,.093,.093,.19);
    pole(m.black,x,1.08,z,.113,.113,.045);
  }
  flush();
}

// Reuse the four crown shapes across both road verges. Build the draw
// batches on the first interactive frame so GLB keeps ordinary tree nodes.
function batchCrowns(root){
  const nearby=localBatches(), groups=new Map();
  for(const tree of [...root.children]){
    if(tree.name!=='行道树')continue;
    const key=tree.children[0].geometry;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(tree);
    tree.removeFromParent();
  }
  for(const trees of groups.values()){
    for(const part of trees[0].children){
      const batch=new T.InstancedMesh(part.geometry,part.material,trees.length);
      batch.castShadow=part.castShadow;
      batch.receiveShadow=part.receiveShadow;
      trees.forEach((tree,i)=>batch.setMatrixAt(i,tree.matrix));
      root.add(batch);
      const worldPoints=trees.map(t=>t.position.clone().applyMatrix4(root.matrixWorld))
      nearby.add(batch,worldPoints,part.material.alphaTest?86:117,part.geometry.farCrown,part.geometry.farMaterial);
    }
  }
  return nearby;
}

export function addSouth(scene,collisions,library){
  const root=new T.Group();root.name='南门至芙蓉广场';
  root.rotation.y=angle;root.position.set(...world(0,0,0));scene.add(root);
  const m=palette();
  m.turf=new T.MeshStandardMaterial({...library.grass,color:0xe4c78f,roughness:.95});
  m.turf.userData.meters=4.5;
  m.bark=new T.MeshStandardMaterial({...library.bark,roughness:.94});
  southGate(root,m,collisions);
  gateApproach(m,masonry(root,'南门 · 门柱与出入口',collisions));
  square(root,m,collisions);
  plazaDisplay(m,masonry(root,'芙蓉广场 · 东侧显示屏',collisions));
  waterfront(root,m,collisions);
  const trees=plantAvenue(root,m,masonry(root,'进校林荫道与引水渠',collisions),seededRandom(2002));
  const water=furong(root,m,collisions,masonry);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.updateMatrixWorld(true);
  let crowns;
  const islands=root.children.filter(o=>o.isGroup&&!o.name.includes('林荫道')&&o.name&&o.name!=='行道树')
   .map(o=>[o,new T.Box3().setFromObject(o)])
  const sample=new T.Vector3();
  return {root,trees,detail(position,cam){
    for(const [o,box] of islands)o.visible=cam?.userData.full||box.distanceToPoint(position)<218
    sample.copy(position).sub(root.position).applyAxisAngle(T.Object3D.DEFAULT_UP,-angle);
    if(Math.abs(sample.x)<172 && sample.z<351)water(reduced.matches?0:performance.now()*.001,m.lamp.emissiveIntensity>1);
    crowns??=batchCrowns(root);
    crowns.update(position,cam);
  },lighting(time){m.lamp.emissiveIntensity=time==='night'?3:time==='sunset'?1:.12}};
}
