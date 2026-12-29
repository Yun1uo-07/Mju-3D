import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seededRandom} from './stone.js';

// Simpler than the rideable vehicle. Reuse the same vertex buffers across
// both shelters and bake colours into the geometry for one local draw call.
export function addParking(parent){
  const rng=seededRandom(473),parts=[];
  const colors=[0x1c4646,0xf3e7d4,0x2d3238,0x8e312e,0xbfc9c7,0x385577];
  const rubber=0x1c1e21,steel=0x93999b;
  function coloured(geom,color,x,y,z,rx=0,ry=0,rz=0){
    const g=geom.index?geom.toNonIndexed():geom;
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
    const c=new T.Color(color),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));return g;
  }
  const variants=colors.map((body,k)=>{
    const pieces=[];
    function box(color,x,y,z,w,h,d,r=0,rx=0,rz=0){
      const geo=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
      pieces.push(coloured(geo,color,x,y,z,rx,0,rz));
    }
    for(const z of [-.56,.56]){
      pieces.push(coloured(new T.TorusGeometry(.182,.052,5,12),rubber,0,.235,z,0,Math.PI/2));
      pieces.push(coloured(new T.CylinderGeometry(.122,.122,.088,10),steel,0,.235,z,0,0,Math.PI/2));
      for(const s of [-1,1])box(steel,.071*s,.394,z,.033,.38,.04);
    }
    box(rubber,0,.24,0,.38,.093,1.06);
    box(body,0,.48,.344,.43,.342,.61,.081);
    box(rubber,0,.71,.32,.415,.15,.66,.071);
    box(body,0,.57,-.435,.426,.647,.147,.057,.19);
    box(steel,0,.86,-.439,.041,.35,.041,0,.19);
    box(rubber,0,1.026,-.39,.69,.042,.056);
    box(body,0,1.003,-.44,.305,.177,.16,.058);
    box(0xffefcf,0,1.007,-.525,.194,.086,.021);
    box(0xc4311c,0,.536,.66,.225,.065,.026);
    box(0xededda,0,.438,.663,.172,.083,.016);
    if(k%2)box(rubber,0,.863,.691,.357,.263,.114,.037,.18);
    if(k%3!==0){
      for(const s of [-1,1]){
        box(steel,.249*s,1.153,-.44,.018,.278,.018,0,.24,-.46*s);
        box(rubber,.33*s,1.27,-.473,.142,.093,.052,.021);
      }
    }else box(0x34363b,0,.851,-.623,.357,.245,.244,.033);
    return mergeGeometries(pieces);
  });
  for(const side of [-1,1])for(const row of [5.29,11.86])for(let j=-9;j<=8;j++){
    if(rng()<(row<10?.34:.68))continue;
    const geo=variants[Math.floor(rng()*variants.length)].clone();
    const scale=.93+.11*rng();
    geo.scale(scale,scale,scale);
    geo.rotateY((rng()-.5)*.31+(rng()<.22?Math.PI:0));
    geo.translate(-174+side*17.8+(j+.5)*.895,.16,-758.15+row+.29*(rng()-.5));
    parts.push(geo);
  }
  const material=new T.MeshStandardMaterial({name:'parked_scooters',vertexColors:true,roughness:.52,metalness:.22});
  const parking=new T.Mesh(mergeGeometries(parts),material);
  parking.name='菊园餐厅 · 电动车停车区';
  parking.castShadow=parking.receiveShadow=true;
  parent.add(parking);
  // The photos of Songyuan and Meiyuan show parked scooters on either side.
  // Use the same small meshes and leave a wide centre aisle and the west stair clear.
  for(const [label,x,z,angle,spaces] of [
    ['松园',354.32,-28.58,0,[-10,-8.9,-7.8,-6.6,6.8,7.96,9.18,10.4]],
    ['梅园',-103.48,-247.64,.573,[5.1,6.35,7.42,8.65,9.8]]]){
    const lot=[]
    for(const t of spaces){
      const a=variants[Math.floor(rng()*variants.length)].clone()
      a.rotateY((rng()-.5)*.32+(rng()<.62?0:Math.PI))
      a.translate(t,.147,5.73+.6*(rng()-.5));a.rotateY(angle);a.translate(x,0,z)
      lot.push(a)
    }
    const row=new T.Mesh(mergeGeometries(lot),material)
    row.name=label+' · 入口停车';row.castShadow=row.receiveShadow=true;parent.add(row)
  }
  // Left of the 1B to 2C route, outside the crossing and its two sight lines.
  const bikes=[]
  for(const [x,z] of [[325,215.3],[326,236.5]]){
    for(let i=-5;i<=5;i++){
      if(i===-2||i===4)continue
      const geo=variants[Math.floor(rng()*variants.length)].clone()
      geo.rotateY(-1.42+(rng()-.5)*.38)
      geo.translate(x+(rng()-.5)*.34,.157,z+i*.83)
      bikes.push(geo)
    }
  }
  const lane=new T.Mesh(mergeGeometries(bikes),material)
  lane.name='一二教 · 树下停车';lane.castShadow=lane.receiveShadow=true;parent.add(lane)
}
