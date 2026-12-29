export const categories=['这里能走','墙体封闭','楼梯折返','架空连廊','门或入口','室外空地','位置不对','拍摄方向']
export const nameOf=id=>Number(id.slice(-1))+' 号楼'
export const schema='mju.teaching.v1'
const finite=n=>Number.isFinite(n)
export function valid(v){
 return v&&typeof v.id==='string'&&/^[a-z0-9-]{6,64}$/i.test(v.id)&&['04001','04002','04003'].includes(v.mid)&&
 (v.scope===undefined||['all','from','one'].includes(v.scope))&&Number.isInteger(v.floor)&&v.floor>=1&&v.floor<=6&&categories.includes(v.kind)&&
 typeof v.text==='string'&&v.text.length<=300&&typeof v.file==='string'&&v.file.length<=150&&
 Array.isArray(v.path)&&v.path.length>=1&&v.path.length<=256&&v.path.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(finite)&&pair[0]>=150&&pair[0]<=490&&pair[1]>=-30&&pair[1]<=390)
}
export function journal(plan,key='mju.teaching.marks.1.'+plan.meta,seed=null){
 let rows=[]
 let saved=null
 try{
  saved=localStorage.getItem(key)
  if(!saved&&key.endsWith(plan.meta)){
   for(const prev of plan.compatibleMeta||[]){
    saved=localStorage.getItem(key.slice(0,-plan.meta.length)+prev)
    if(saved)break
   }
  }
  if(saved)rows=JSON.parse(saved).filter(valid).slice(-400)
 }catch{}
 if(!saved&&seed)load(JSON.stringify(seed))
 function save(){
   try{localStorage.setItem(key,JSON.stringify(rows));return true}catch{return false}
 }
 function load(raw){
   const v=JSON.parse(raw)
   if(v.axis!=='game X east / Z south, metres'||v.schema!==schema||(v.meta!==plan.meta&&!plan.compatibleMeta?.includes(v.meta)&&(!plan.previousMeta||v.meta!==plan.previousMeta))||!Array.isArray(v.items)||v.items.length>400||!v.items.every(valid))throw Error('格式或底图版本不符')
   const seen=new Set(rows.map(r=>r.id))
   const fresh=v.items.filter(r=>{if(seen.has(r.id))return false;seen.add(r.id);return true})
   if(fresh.length+rows.length>400)throw Error('标注超过 400 条')
   rows.push(...fresh);return [fresh.length,save()]
 }
 function download(){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify({schema,meta:plan.meta,axis:'game X east / Z south, metres',items:rows},null,2)],{type:'application/json'}))
   a.download='教学楼反馈-'+Date.now()+'.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),15000)
 }
 return {rows,save,load,download}
}

// Missing scope is the previous format. An entrance to the outside and an
// observation viewpoint have different semantics from a typical repeated bay.
export function markScope(r){
 if(r.scope)return r.scope
 if(r.kind==='拍摄方向'||/^(这是个)?(入口|出口)$/.test(r.text))return 'one'
 if(/除了一层|一楼没有|2层以上/.test(r.text))return 'from'
 return 'all'
}
export function onFloor(r,n){
 const scope=markScope(r)
 return scope==='all'||r.floor===n||(scope==='from'&&n>=r.floor)
}
