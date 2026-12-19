import {Box3,BufferGeometry,Mesh,Vector3} from 'three';

// The exterior model batches the whole campus into a few draw calls. For
// short interaction rays, cache only triangles intersecting the player's
// current 18 m cell plus the maximum orbit of the follow camera.
export function collisionQueries(meshes) {
  const source=meshes.map(mesh=>({mesh,box:new Box3().setFromObject(mesh)}));
  const size=18, margin=12;
  const min=new Vector3(), max=new Vector3();
  let lastX,lastZ,candidates=[];
  function localMesh({mesh,box},tile) {
    const g=mesh.geometry,p=g.attributes.position;
    if(p.count<1800 || tile.containsBox(box))return {mesh,box};
    const local=tile.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    const idx=g.index?.array,count=idx?.length??p.count;
    const subset=[];
    for(let i=0;i<count;i+=3){
      const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
      if(Math.max(p.getX(a),p.getX(b),p.getX(c))<local.min.x ||
         Math.min(p.getX(a),p.getX(b),p.getX(c))>local.max.x ||
         Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<local.min.z ||
         Math.min(p.getZ(a),p.getZ(b),p.getZ(c))>local.max.z)continue;
      subset.push(a,b,c);
    }
    if(!subset.length)return null;
    const geo=new BufferGeometry();
    geo.setAttribute('position',p);
    geo.setIndex(subset);
    if(!g.boundingSphere)g.computeBoundingSphere();
    geo.boundingSphere=g.boundingSphere;
    const proxy=new Mesh(geo,mesh.material);
    proxy.matrixWorld.copy(mesh.matrixWorld);
    return {mesh:proxy,box};
  }
  return (at,radius)=>{
    const x=Math.floor(at.x/size),z=Math.floor(at.z/size);
    if(x!==lastX || z!==lastZ){
      min.set(x*size-margin,-100,z*size-margin);
      max.set((x+1)*size+margin,500,(z+1)*size+margin);
      const tile=new Box3(min,max);
      candidates=source.filter(({box})=>tile.intersectsBox(box)).map(o=>localMesh(o,tile)).filter(Boolean);
      lastX=x;lastZ=z;
    }
    return candidates.filter(({box})=>box.distanceToPoint(at)<radius).map(o=>o.mesh);
  };
}
