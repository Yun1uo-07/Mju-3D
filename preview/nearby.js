import {Box3,BufferGeometry,Mesh,Vector3} from 'three';

// The exterior model batches the whole campus into a few draw calls. For
// short interaction rays, cache only triangles intersecting the player's
// current 18 m cell plus the maximum orbit of the follow camera.
export function collisionQueries(meshes) {
  const source=meshes.map(mesh=>({mesh,box:new Box3().setFromObject(mesh)}));
  const size=18, margin=12;
  const min=new Vector3(), max=new Vector3();
  const recent=new Map();
  function localMesh({mesh,box},tile) {
    const g=mesh.geometry,p=g.attributes.position;
    if(p.count<720||mesh.userData.galleryDeck)return {mesh,box};
    const local=tile.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    const idx=g.index?.array,count=idx?.length??p.count;
    // A full storey used to be tested on every footstep. Partition only the
    // current tile. Keep long triangles intact, using their full bounds.
    const bins=new Map(),v=new Vector3();
    for(let i=0;i<count;i+=3){
      const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
      if(Math.max(p.getX(a),p.getX(b),p.getX(c))<local.min.x ||
         Math.min(p.getX(a),p.getX(b),p.getX(c))>local.max.x ||
         Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<local.min.z ||
         Math.min(p.getZ(a),p.getZ(b),p.getZ(c))>local.max.z)continue;
      const key=Math.floor((p.getX(a)+p.getX(b)+p.getX(c))/12)+
        4096*Math.floor((p.getZ(a)+p.getZ(b)+p.getZ(c))/12)+
        16777216*Math.floor((p.getY(a)+p.getY(b)+p.getY(c))/10);
      let bin=bins.get(key);
      if(!bin){bin={bounds:new Box3(),indices:[]};bins.set(key,bin)}
      bin.indices.push(a,b,c);
      bin.bounds.expandByPoint(v.fromBufferAttribute(p,a));
      bin.bounds.expandByPoint(v.fromBufferAttribute(p,b));
      bin.bounds.expandByPoint(v.fromBufferAttribute(p,c));
    }
    if(!bins.size)return null;
    const subset=[],ranges=[],localBounds=new Box3();
    for(const {bounds,indices} of bins.values()){
      bounds.applyMatrix4(mesh.matrixWorld).expandByScalar(.001);
      localBounds.union(bounds);
      ranges.push({bounds,offset:subset.length,length:indices.length});
      for(const index of indices)subset.push(index);
    }
    const geo=new BufferGeometry();
    geo.setAttribute('position',p);
    geo.setIndex(subset);
    if(!g.boundingSphere)g.computeBoundingSphere();
    geo.boundingSphere=g.boundingSphere;
    const proxy=new Mesh(geo,mesh.material);
    proxy.matrixWorld.copy(mesh.matrixWorld);
    const cast=proxy.raycast;
    const rayEnd=new Vector3(),sweep=new Box3();
    proxy.raycast=function(q,hits){
      q.ray.at(q.far,rayEnd);
      sweep.makeEmpty().expandByPoint(q.ray.origin).expandByPoint(rayEnd);
      for(const part of ranges){
        if(!part.bounds.intersectsBox(sweep)||!q.ray.intersectsBox(part.bounds))continue;
        geo.setDrawRange(part.offset,part.length);
        cast.call(proxy,q,hits);
      }
      geo.setDrawRange(0,Infinity);
    };
    return {mesh:proxy,box:localBounds};
  }
  return (at,radius)=>{
    const x=Math.floor(at.x/size),z=Math.floor(at.z/size);
    // Only append the new collision records when furnishings stream in.
    // Rebuilding the entire outdoor triangle set made a doorway stutter.
    for(let i=source.length;i<meshes.length;i++){
      const mesh=meshes[i]
      source.push({mesh,box:new Box3().setFromObject(mesh)})
    }
    const key=x+','+z
    let entry=recent.get(key)
    if(!entry){
      min.set(x*size-margin,-100,z*size-margin)
      max.set((x+1)*size+margin,500,(z+1)*size+margin)
      entry={tile:new Box3(min.clone(),max.clone()),loaded:0,candidates:[]}
      if(recent.size>=3)recent.delete(recent.keys().next().value)
      recent.set(key,entry)
    }
    const {candidates,tile}=entry
    for(let i=entry.loaded;i<source.length;i++){
      const item=source[i]
      if(!tile.intersectsBox(item.box))continue
      const local=localMesh(item,tile)
      if(local)candidates.push(local)
    }
    entry.loaded=source.length
    return candidates.filter(({box})=>box.distanceToPoint(at)<radius).map(o=>o.mesh);
  };
}
