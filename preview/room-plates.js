import * as T from 'three'

export function roomTitle({no,name,closed}){
 return name&&(closed||/^[123][WK]\d/.test(no))?name+' '+no:no||name
}

// One shared atlas, one batch per storey. These are fixed plaques,
// separate from camera-facing search results and omitted from collision queries.
export function roomPlates(indoor,meta){
 const canvas=document.createElement('canvas')
 // Allocate only occupied rows and keep each label at full resolution.
 const labels=new Set()
 const titles=new Map()
 for(const r of meta.indoor_rooms)if(r.closed||/^[123][WK]\d/.test(r.no)){
   titles.set(r.mapid+'/'+r.level+'/'+r.no,roomTitle(r))
 }
 const title=(mid,lv,no,x,z)=>{
   const text=titles.get(mid+'/'+lv+'/'+no)
   if(!text)return no
   // 1A501 occurs twice even on the same floor.
   if(no[1]!=='W'&&no[1]!=='K'&&!meta.indoor_buildings[mid].closed_doors?.some(([l,n,a,b])=>l===lv&&n===no&&a===x&&b===z))return no
   return text
 }
 labels.add('折返平台 · 请往 2F / 4F')
 for(let n=1;n<=6;n++)labels.add('↑  '+n+'F').add('↓  '+n+'F')
 for(const {mapid} of indoor){
   const info=meta.indoor_buildings[mapid]
   if(!info.door_axes)continue
   for(const [lv,no,x,z] of info.door_axes)if(no&&lv>0&&lv<=6)labels.add(title(mapid,lv,no,x,z))
   for(const c of info.stair_cores)for(let lv=1;lv<6;lv++)labels.add(c.label+' · '+lv+'–'+(lv+1)+'F')
 }
 canvas.width=2048;canvas.height=36*Math.max(1,Math.ceil(labels.size/16))
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const material=new T.MeshStandardMaterial({map,roughness:.62})
 material.name='RoomID'
 const cache=new Map()
 function slot(text){
  if(cache.has(text))return cache.get(text)
  const n=cache.size,x=n%16*128,y=Math.floor(n/16)*36
  if(y+36>canvas.height)throw Error('Room ID atlas full')
  ctx.fillStyle=/^男[厕卫]/.test(text)?'#143d78':/^女[厕卫]/.test(text)?'#903749':text.startsWith('↑')?'#14655e':'#173e50'
  ctx.fillRect(x,y,128,36)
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
      uv.push((a+64+62*s)/2048,1-(b+18-16*t)/canvas.height)
    }
    index.push(i,i+1,i+2,i,i+2,i+3)
   }
   // Inlaid wayfinding at the two mouths. Share the existing room-number
   // atlas and batch; no floating labels or extra collision geometry.
   function treadSign(c,lane,text){
     const [a,b]=slot(text),i=pos.length/3
     for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const side=lane*c.width/4+s*.42,forward=-.58+t*.16
       pos.push(c.x-c.dz*side+c.dx*forward,h+.014,c.z+c.dx*side+c.dz*forward)
       uv.push((a+64+62*s)/2048,1-(b+18-16*t)/canvas.height)
     }
     index.push(i,i+1,i+2,i,i+2,i+3)
   }
   for(const [lv,no,x,z,dx,dz] of info.door_axes){
    if(lv!==level||!no)continue
    const text=title(mapid,level,no,x,z)
    plaque(text,x+.1*dx,h+2.515,z+.1*dz,dx,dz,text===no ? .92 : 1.15)
   }
   for(const c of info.stair_cores){
    const dx=c.dx??0,dz=c.dz??c.sign
    if(mapid==='04001'&&c.label==='1B东'&&level===3){
      plaque('折返平台 · 请往 2F / 4F',c.x-1.48*dx,h+1.64,c.z-1.48*dz,dx,dz,1.88)
    }
    if(Number.isFinite(c.dx)&&level>=c.first&&level<=c.last){
      if(level<c.last)treadSign(c,-1,'↑  '+(level+1)+'F')
      if(level>c.first)treadSign(c,1,'↓  '+(level-1)+'F')
    }
    if(level>=(c.first??1)&&level<(c.last??6))plaque(c.label+' · '+level+'–'+(level+1)+'F',c.x+4.397*dx,h+2.664,c.z+4.397*dz,-dx,-dz,1.16)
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
