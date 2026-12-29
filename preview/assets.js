import {gunzipSync} from 'three/addons/libs/fflate.module.js'

const readScript=id=>JSON.parse(document.getElementById(id)?.textContent||'null')
const files=readScript('campus-files')
const {sizes={},zones={}}=readScript('campus-layout')||{}
export {zones}
export const standalone=!!files||!!document.querySelector('#embedded')
export const mobileRoom=standalone&&(matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<600)
const pending=new Map(),queue=[],bytes=new Map(),retrying=new Set()
let active=0
const core=name=>!name.startsWith('props-')&&(!mobileRoom||!name.startsWith('field-'))
const total=Object.keys(sizes).filter(core).reduce((n,k)=>n+sizes[k],0)
const progress=document.getElementById('loading-progress')
const detail=document.getElementById('loading-detail')
let lastUpdate=-Infinity
function note(name,n,force=false){
  if(!progress||!core(name)||document.getElementById('loading').hidden)return
  bytes.set(name,n)
  if(!force&&performance.now()-lastUpdate<140)return
  lastUpdate=performance.now()
  const received=[...bytes.values()].reduce((a,b)=>a+b,0)
  progress.hidden=false
  progress.max=total
  progress.value=received
  const mb=value=>(value/1e6).toFixed(1)
  detail.textContent=received===total?'基础资源已就绪 · 正在生成场景':
    (retrying.size?'网络中断，正在续传':'接收校园资源')+'　'+mb(received)+' / '+mb(total)+' MB'
}

async function download(name){
  if(!files[name])throw Error('缺少资源 '+name)
  const size=sizes[name]
  let parts=[],offset=0
  for(let attempt=0;attempt<3;attempt++){
    const controller=new AbortController()
    let timer
    const watchdog=()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>controller.abort(),12000)
    }
    try{
      watchdog()
      const result=await fetch(files[name],{
        signal:controller.signal,cache:attempt?'no-store':'default',
        headers:offset?{Range:'bytes='+offset+'-'}:{}
      })
      if(!result.ok)throw Error('HTTP '+result.status)
      if(result.status===206){
        if(!offset||result.headers.get('Content-Range')!=='bytes '+offset+'-'+(size-1)+'/'+size){
          offset=0;parts=[];throw Error('续传范围不符')
        }
      }else{offset=0;parts=[]}
      if(!result.body?.getReader){
        const blob=await result.blob()
        parts.push(blob);offset+=blob.size
      }else{
        const reader=result.body.getReader()
        for(;;){
          watchdog()
          const {value,done}=await reader.read()
          if(done)break
          parts.push(value);offset+=value.length
          note(name,offset)
        }
      }
      if(offset!==size)throw Error('资源长度不符')
      retrying.delete(name);note(name,size,true)
      return new Blob(parts)
    }catch(error){
      controller.abort()
      if(offset>=size){parts=[];offset=0}
      if(attempt===2){
        retrying.delete(name)
        const message=document.querySelector('meta[name="mju-solo"]')
          ?'校园资源下载中断，请检查网络后重新加载，或下载离线单机版。'
          :'与开房电脑的连接中断，请确认房间仍开启，恢复连接后重试。'
        throw Error(message,{cause:error})
      }
      retrying.add(name);note(name,offset,true)
      clearTimeout(timer)
      await new Promise(resolve=>setTimeout(resolve,450*(attempt+1)))
    }finally{clearTimeout(timer)}
  }
}

// Explicit reads take precedence over warm-up. A slow connection should not
// share the main model transfer with a long queue of distant interiors.
function drain(){
  while(active<3&&queue.length){
    const {name,resolve,reject}=queue.shift()
    active++
    download(name).then(resolve,reject).finally(()=>{active--;drain()})
  }
}
function request(name,urgent){
  if(!pending.has(name)){
    const task=new Promise((resolve,reject)=>queue.push({name,resolve,reject}))
    pending.set(name,task)
    task.catch(()=>{if(pending.get(name)===task)pending.delete(name)})
  }
  const index=urgent?queue.findIndex(job=>job.name===name):-1
  if(index>0)queue.unshift(...queue.splice(index,1))
  drain()
  return pending.get(name)
}
export function warmAssets(models){
  if(!files)return
  const list=models||['campus_meta.json','campus_exterior.glb','heights.bin','contact.bin','portico.bin',
    ...Object.keys(files).filter(k=>k.startsWith('scans/'))]
  for(const name of list)request(name,false)
}

async function payload(name){
  if(files){
    const value=await request(name,true)
    pending.delete(name)
    return value
  }
  const node=document.getElementById('asset-'+name)
  if(!node)throw Error('缺少模型文件 '+name)
  const encoded=node.textContent
  let bytes
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded)
  else{
    const raw=atob(encoded)
    bytes=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  }
  node.remove()
  return new Blob([bytes])
}
async function inflate(name){
  const blob=await payload(name)
  if(typeof DecompressionStream!=='undefined'&&blob.stream)
    return blob.stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(gunzipSync(new Uint8Array(await blob.arrayBuffer()))).body
}
export async function readAsset(name,json=false){
  const response=standalone?new Response(await inflate(name)):await fetch('../output/'+name)
  if(!response.ok)throw Error(name+' 加载失败')
  return json?response.json():response.arrayBuffer()
}

export const yieldForPaint=()=>new Promise(resolve=>setTimeout(resolve,0))

// Read exactly one attribute at a time. Hand its final storage to GLTFLoader
// instead of keeping both decompressed bytes and a complete GLB allocation.
function streamReader(stream){
  const reader=stream.getReader()
  let part=new Uint8Array(),at=0
  return {
    async take(size){
      const bytes=new Uint8Array(size)
      for(let i=0;i<size;){
        if(at===part.length){
          const next=await reader.read()
          if(next.done)throw Error('模型数据不完整')
          part=next.value;at=0
        }
        const n=Math.min(size-i,part.length-at)
        bytes.set(part.subarray(at,at+n),i)
        i+=n;at+=n
      }
      return bytes
    },
    async end(){
      if(at!==part.length||!(await reader.read()).done)throw Error('模型数据长度不符')
    },
    cancel:()=>reader.cancel().catch(()=>{})
  }
}

function deltaBuffer(src,n,step,scale,count){
  const dst=scale===-2?new Uint16Array(n):scale===-4?new Uint32Array(n):new Float32Array(n)
  for(let i=0;i<n;i++){
    const x=src[i]|(count>=2?src[n+i]<<8:0)|(count>=3?src[2*n+i]<<16:0)|(count===4?src[3*n+i]<<24:0)
    dst[i]=((x>>>1)^-(x&1))+(i<step?0:dst[i-step])
  }
  if(scale>0)for(let i=0;i<n;i++)dst[i]/=scale
  return dst.buffer
}
let sharedImages
async function commonImages(){
  if(!sharedImages)sharedImages=readAsset('field-shared.bin').catch(error=>{sharedImages=null;throw error})
  return sharedImages
}
export async function loadModel(loader,name){
  if(!standalone)return (await loader.parseAsync(await readAsset(name),'')).scene
  const stream=streamReader(await inflate(name))
  try{
    const head=new DataView((await stream.take(8)).buffer)
    if(head.getUint32(0,true)!==0x3254494c)throw Error('模型版本不符，请重新打开邀请链接')
    const [doc,rows]=JSON.parse(new TextDecoder().decode(await stream.take(head.getUint32(4,true))))
    const views=[]
    let slice=performance.now()
    for(const [n,step,scale,count] of rows){
      let buffer
      if(step===0)buffer=(await commonImages()).slice(scale,scale+n)
      else if(!step)buffer=(await stream.take(n)).buffer
      else buffer=deltaBuffer(await stream.take(n*count),n,step,scale,count)
      if(buffer.byteLength!==doc.bufferViews[views.length].byteLength)throw Error('模型属性长度不符')
      views.push(buffer)
      if(performance.now()-slice>22){await yieldForPaint();slice=performance.now()}
    }
    await stream.end()
    const modelLoader=new loader.constructor(loader.manager)
    modelLoader.register(()=>({name:'CampusBuffers',loadBufferView:i=>Promise.resolve(views[i])}))
    return (await modelLoader.parseAsync(doc,'')).scene
  }catch(error){
    await stream.cancel()
    throw error
  }
}
