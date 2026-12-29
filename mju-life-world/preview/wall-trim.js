import * as T from 'three'
import spans from './wall-spans.json'

// Only attach shallow relief within the measured free interval. No cutouts,
// room windows, signs or collision proxies are inferred from an empty wall.
export function wallTrim(root){
  const geometry=new T.BoxGeometry(),material=new T.MeshLambertMaterial()
  const rows=new Map(),matrix=new T.Matrix4(),axis=new T.Vector3(0,1,0)
  for(const {mid,kind,a,b,N,y0,y1,floors} of spans){
    const width=Math.hypot(a[0]-b[0],a[1]-b[1]),H=y1-y0
    const blue=/qiushi|mingda/.test(kind),warm=/lide|yuying|bolan|xinghe|brick/.test(kind)
    const accent=blue?0x526780:warm?0xa17458:0x97988e
    const light=blue?0xd1d7d4:warm?0xe5d3b5:0xd9d7cb
    const [nx,nz]=N,dir=Math.atan2(nx,nz)
    if(!rows.has(mid))rows.set(mid,[])
    const run=rows.get(mid)
    function band(x,y,w,h,d,color){
      const xx=a[0]+nz*x+nx*(d/2-.004),zz=a[1]-nx*x+nz*(d/2-.004)
      matrix.makeRotationAxis(axis,dir).scale(new T.Vector3(w,h,d)).setPosition(xx,y,zz)
      run.push([matrix.clone(),color])
    }
    const top=y1-.24,low=Math.max(.52,y0+.13)
    const pier=kind.startsWith('pier_'),rise=H/Math.max(1,Math.min(floors,Math.round(H/3.12)))
    if(y0<.58)band(width*.5,.66,width-.14,.25,.069,0x858781)
    for(const edge of [.21,width-.21]){
      band(edge,(low+top)*.5,.19,top-low,.083,light)
      band(edge+(edge<1?.135:-.135),(low+top)*.5,.038,top-low,.027,accent)
    }
    band(width*.5,top,width-.1,.145,.123,light)
    for(let y=y0+rise;y<top-.42;y+=rise){
      band(width*.5,y,width-.68,.104,.072,light)
      band(width*.5,y-.091,width-.68,.047,.034,pier?accent:0x958e83)
    }
  }
  const chunks=[]
  for(const [id,list] of rows){
    const mesh=new T.InstancedMesh(geometry,material,list.length)
    mesh.name='侧墙分格_'+id
    mesh.receiveShadow=true;mesh.castShadow=false
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))})
    mesh.computeBoundingBox();root.add(mesh);chunks.push([id,mesh])
  }
  return {count:spans.length,update(pos,high,selected,floor){
    for(const [id,mesh] of chunks)mesh.visible=(selected!==id||floor==='all')&&mesh.boundingBox.distanceToPoint(pos)<(high?150:92)
  }}
}
