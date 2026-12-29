// Repack existing lossless Lite payloads, leaving the original exports and the
// lite-assets cache untouched. Each row occupies one standalone glTF bufferView.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {Matrix4,Box3,Vector3} from 'three'

const fieldGroups={
 hotel:'pic239',
 water:'pic102 pic210 pic206',
 track:'trackGate pic303 pic304',
 school:'pic115_0 pic115_1 pic117 pic201 pic216 pic214 pic301 pic218 pic204',
 service:'pic221 infoLink',
 library:'pic120 pic122 pic222 pic225 pic226 pic227',
 north:'pic121 pic116_04019 pic116_04020 pic116_04021 pic235 pic234 pic302',
 food:'pic123 pic233 pic229 pic231',
 west:'pic118 pic119 pic238'
}

// Local triangle indices repeat the same few steps, even when absolute
// vertex numbers do not. Byte planes preserve both u16 and u32 exactly.
function encodeIndex(raw,width){
 const n=raw.length/width,planes=Buffer.alloc(n*4)
 let prev=0,used=0
 for(let i=0;i<n;i++){
  const value=raw.readUIntLE(i*width,width),delta=value-prev
  assert(Math.abs(delta)<0x40000000)
  const bits=(delta<<1)^(delta>>31)
  used|=bits
  for(let j=0;j<4;j++)planes[j*n+i]=bits>>>(8*j)
  prev=value
 }
 const count=Math.max(1,Math.ceil((32-Math.clz32(used))/8))
 return {info:[n,1,-width,count],bytes:planes.subarray(0,n*count)}
}

function readPacked(buf){
 const offset=8+buf.readUInt32LE(4)
 const [prefix,,codec]=JSON.parse(buf.toString('utf8',8,offset))
 const doc=JSON.parse(buf.toString('utf8',offset+20,offset+prefix-8))
 const widths=new Map()
 for(const mesh of doc.meshes)for(const p of mesh.primitives){
  if(p.indices===undefined)continue
  const a=doc.accessors[p.indices]
  assert(!a.byteOffset&&[5123,5125].includes(a.componentType))
  widths.set(a.bufferView,a.componentType===5123?2:4)
 }
 let at=offset+prefix
 const rows=codec.map(([,n,step,scale,count],i)=>{
  const bytes=buf.subarray(at,at+=(step?n*count:n))
  assert.equal(doc.bufferViews[i].byteLength,step?n*4:n)
  if(widths.has(i))return encodeIndex(bytes,widths.get(i))
  return {bytes,info:step?[n,step,scale,count]:[n]}
 })
 assert.equal(at,buf.length)
 return {doc,rows}
}

// Copy only reachable nodes and their attributes, textures and image bytes.
// Derive conservative streaming bounds from transformed source vertices.
function district({doc,rows},names){
 const out={asset:doc.asset,scene:0,scenes:[{nodes:[0]}],extensionsUsed:doc.extensionsUsed}
 const saved={},parts=[],bounds={}
 function copy(type,index,edit){
  const table=saved[type]??=new Map()
  if(table.has(index))return table.get(index)
  const item=structuredClone(doc[type][index]),list=out[type]??=[]
  table.set(index,list.length)
  list.push(item)
  edit?.(item,index)
  return table.get(index)
 }
 let offset=0
 function view(i){
  return copy('bufferViews',i,(v,j)=>{
   parts.push(rows[j])
   v.byteOffset=offset
   offset+=Math.ceil(v.byteLength/4)*4
  })
 }
 const attr=i=>copy('accessors',i,a=>{a.bufferView=view(a.bufferView)})
 function material(m){
  const tex=m.pbrMetallicRoughness?.baseColorTexture
  if(tex)tex.index=copy('textures',tex.index,t=>{
   t.name='station-'+t.source+'-'+t.sampler
   t.sampler=copy('samplers',t.sampler)
   t.source=copy('images',t.source,image=>{image.bufferView=view(image.bufferView)})
  })
 }
 function descend(id,parent,box){
  const node=doc.nodes[id]
  const matrix=node.matrix?parent.clone().multiply(new Matrix4().fromArray(node.matrix)):parent
  assert(!node.translation&&!node.rotation&&!node.scale)
  if(node.mesh!==undefined){
   for(const p of doc.meshes[node.mesh].primitives){
    const {min,max}=doc.accessors[p.attributes.POSITION]
    box.union(new Box3(new Vector3(...min),new Vector3(...max)).applyMatrix4(matrix))
   }
  }
  return copy('nodes',id,o=>{
   if(o.children)o.children=o.children.map(child=>descend(child,matrix,box))
   if(o.mesh!==undefined)o.mesh=copy('meshes',o.mesh,m=>{
    for(const p of m.primitives){
     for(const k in p.attributes)p.attributes[k]=attr(p.attributes[k])
     if(p.indices!==undefined)p.indices=attr(p.indices)
     p.material=copy('materials',p.material,material)
    }
   })
  })
 }
 copy('nodes',doc.scenes[0].nodes[0],root=>{
  root.children=root.children.filter(j=>names.includes(doc.nodes[j].name)).map(j=>{
   const box=new Box3(),id=descend(j,new Matrix4(),box)
   assert(!box.isEmpty())
   bounds[doc.nodes[j].name]=[...box.min.toArray(),...box.max.toArray()].map(Math.round)
   return id
  })
 })
 assert.equal(Object.keys(bounds).length,names.length)
 out.buffers=[{byteLength:offset}]
 return {doc:out,rows:parts,bounds}
}

function encode({doc,rows}){
 const table=Buffer.from(JSON.stringify([doc,rows.map(r=>r.info)]))
 const head=Buffer.alloc(8)
 head.write('LIT2');head.writeUInt32LE(table.length,4)
 return gzipSync(Buffer.concat([head,table,...rows.map(r=>r.bytes)]),{level:6})
}

export function webAssets(input){
 const manifest={},sizes={},zones={}
 function add(key,data){
  const hash=createHash('sha256').update(data).digest('hex').slice(0,24)+'.bin'
  writeFileSync('dist/web/'+hash,data)
  manifest[key]=hash
  sizes[key]=data.length
 }
 for(const [name,file] of Object.entries(input)){
  const bytes=readFileSync('lite-assets/'+file)
  if(!name.endsWith('.glb')||name==='mascot.glb'){add(name,bytes);continue}
  const raw=gunzipSync(bytes)
  assert.equal(raw.toString('ascii',0,4),'LIT1')
  const data=readPacked(raw)
  if(name!=='field.glb'){add(name,encode(data));continue}
  const keys=Object.values(fieldGroups).flatMap(s=>s.split(' '))
  const nodes=data.doc.nodes
  assert.deepEqual(keys.sort(),nodes[data.doc.scenes[0].nodes[0]].children.map(i=>nodes[i].name).sort())
  const chunks=Object.entries(fieldGroups).map(([key,group])=>({
   file:'field-'+key+'.glb',...district(data,group.split(' '))
  }))
  // Don't send the same signs and planting textures with every neighbourhood.
  const reused=new Map(),shared=new Map(),blocks=[]
  for(const chunk of chunks)for(const img of chunk.doc.images||[]){
   const row=chunk.rows[img.bufferView]
   reused.set(row,(reused.get(row)||0)+1)
  }
  let offset=0
  for(const chunk of chunks){
   for(const img of chunk.doc.images||[]){
    const row=chunk.rows[img.bufferView]
    if(reused.get(row)<2)continue
    if(!shared.has(row)){
     shared.set(row,offset)
     blocks.push(row.bytes)
     offset+=row.bytes.length
    }
    chunk.rows[img.bufferView]={info:[row.bytes.length,0,shared.get(row)],bytes:Buffer.alloc(0)}
   }
   zones[chunk.file]=chunk.bounds
   add(chunk.file,encode(chunk))
  }
  if(offset)add('field-shared.bin',gzipSync(Buffer.concat(blocks)))
 }
 return {manifest,sizes,zones}
}
