import * as T from 'three'

// One shared atlas, one batch per storey. These are fixed plaques,
// separate from camera-facing search results and omitted from collision queries.
export function roomPlates(indoor,meta){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=2048
 const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const material=new T.MeshStandardMaterial({map,roughness:.62})
 material.name='RoomID'
 const cache=new Map()
 function slot(text){
  if(cache.has(text))return cache.get(text)
  const n=cache.size,x=n%16*128,y=Math.floor(n/16)*36
  if(y+36>2048)throw Error('Room ID atlas full')
  ctx.fillStyle='#173e50';ctx.fillRect(x,y,128,36)
  ctx.fillStyle='#e9c089';ctx.fillRect(x+4,y,3,36)
  ctx.fillStyle='#fdf9e9';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 24px Arial, Microsoft YaHei, sans-serif'
  ctx.fillText(text,x+66,y+18.7,111)
  cache.set(text,[x,y]);return [x,y]
 }
 for(const {group,mapid,parts} of indoor){
  const info=meta.indoor_buildings[mapid]
  if(!info.door_axes)continue
  for(const level of [1,2,3,4,5,6]){
   const pos=[],uv=[],index=[],h=info.level_elevations[level]
   function plaque(text,x,y,z,dx,dz,w){
    const [a,b]=slot(text),i=pos.length/3
    for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(x+s*dz*w*.5,y+t*w*.135,z-s*dx*w*.5)
      uv.push((a+64+62*s)/2048,1-(b+18-16*t)/2048)
    }
    index.push(i,i+1,i+2,i,i+2,i+3)
   }
   for(const [lv,no,x,z,dx,dz] of info.door_axes){
    if(lv===level&&no)plaque(no,x+.1*dx,h+2.515,z+.1*dz,dx,dz,.92)
   }
   for(const c of info.stair_cores){
    const sign=c.sign
    if(level<6)plaque(c.label+' · '+level+'–'+(level+1)+'F',c.x,h+2.664,c.z+4.397*sign,0,-sign,1.04)
   }
   if(!pos.length)continue
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(index);g.computeVertexNormals()
   const node=new T.Mesh(g,material);node.name='B'+mapid+'_L'+level+'_IntWalls_Plates';group.add(node)
   parts.push({node,box:new T.Box3().setFromObject(node),level:String(level),internal:true,range:24})
  }
 }
 map.needsUpdate=true
}
