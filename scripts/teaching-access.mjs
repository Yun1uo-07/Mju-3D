import {writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Former automatic exterior portals behind the lecture halls, facing east.
const rear={'04001':[[413.05,264.06]],'04002':[[430.47,192.85],[422.98,141.52]],'04003':[[351.82,40.85],[357.49,88.13]]}
export async function checkAccess(page,phone){
 const plans=JSON.parse(readFileSync('survey/plans.json','utf8')).buildings
 // Regression coordinates come from the shipped mesh. No private survey files required.
 const report=JSON.parse(readFileSync(new URL('./teaching-routes.json',import.meta.url),'utf8'))
 const pins=Object.entries(report).flatMap(([mid,{field}])=>field.map(([i,no,x,z])=>{
   const floor=no==='entry'?1:plans[mid].doors.find(([,id,a,b])=>no===id&&Math.hypot(a-x,b-z)<.02)?.[0]
   assert.ok(floor,'未找到门位 '+mid+' '+no)
   return {mid,i,no,x,z,floor}
 }))
 assert.equal(pins.length,54)
 for(const [i,x,z] of [[25,277.56,45.59],[26,278.22,73.65]]){
   pins.push({mid:'04003',i,floor:1,no:'中廊',x,z})
 }
 const out=await page.evaluate(({plans,rear,pins})=>{
   const {walker:w,meta}=qa,levels=[],failures=[]
   for(const [mid,plan] of Object.entries(plans)){
     const info=meta.indoor_buildings[mid]
     for(const {i,floor,x,z,no} of pins.filter(p=>p.mid===mid)){
       if(no==='中廊'){
         for(const sign of [-1,1])for(let j=-4;j<=4;j++){
           const [y,,hit]=w.inspectPath(x,.24,z+j*.2,0,sign,.2)
           if(hit||y==null||Math.abs(y-.24)>.22)failures.push([mid,floor,'中廊门',i,j])
         }
       }else if(no==='entry'){
         if(!info.entrances.some(e=>Math.hypot(x-e.pos[0],z-e.pos[2])<.02))failures.push([mid,floor,'缺入口',i])
       }else if(!info.door_axes.some(([l,n,a,b])=>l===floor&&n===no&&Math.hypot(x-a,z-b)<.02)){
         failures.push([mid,floor,'缺门位',i])
       }
     }
     const rows=meta.indoor_rooms.filter(r=>r.mapid===mid)
     if(JSON.stringify(info.door_axes)!==JSON.stringify(plan.doors))throw Error('stale plan '+mid)
     const byLevel={}
     for(const floor of plan.levels){
       const lv=floor.level
       const result={mid,lv,entries:[],public:[],closed:[],washrooms:[],rear:[],missing:[]}
       levels.push(result);byLevel[lv]=result
       for(const [no] of floor.rooms){
         const use=floor.uses?.[no]
         if(/^[男女][厕卫]$/.test(use))result.washrooms.push([no,use])
         if(!info.door_axes.some(d=>d[0]===lv&&d[1]===no)&&!floor.shared?.[no])result.missing.push(no)
       }
       for(const gender of ['男','女'])if(!result.washrooms.some(([,name])=>name.startsWith(gender)))failures.push([mid,lv,gender])
     }
     const cell=d=>Math.floor(d[2]/18)*100+Math.floor(d[3]/18)
     for(const [lv,no,x,z,u,v] of [...info.door_axes].sort((a,b)=>cell(a)-cell(b))){
       const h=info.level_elevations[lv],result=byLevel[lv]
       const row=rows.filter(r=>r.level===lv&&r.no===no&&r.door)
         .sort((a,b)=>Math.hypot(a.door[0]-x,a.door[2]-z)-Math.hypot(b.door[0]-x,b.door[2]-z))[0]
       const closed=['配电间','弱电间','第二变电室','杂物间'].includes(row?.name)
       if(closed!==info.closed_doors.some(([l,id,a,b])=>l===lv&&id===no&&a===x&&b===z))failures.push([mid,lv,no,'state',x,z])
       let ok=true
       if(closed){
         for(const t of [-.31,0,.31]){
           const [y,,hit]=w.inspectPath(x+.48*u+t*v,h,z+.48*v-t*u,-u,-v,.27)
           if(!hit||y==null||Math.abs(y-h)>.14)ok=false
         }
       }else{
         for(const dir of [-1,1])for(const t of [-.53,-.27,0,.27,.53]){
           const [y,,hit]=w.inspectPath(x+t*u,h,z+t*v,dir*u,dir*v,.13)
           if(hit||y==null||Math.abs(y-h)>.14)ok=false
         }
       }
       const label=closed?'closed':'public'
       result[label].push(no)
       if(!ok)failures.push([mid,lv,no,label,x,z])
     }
     for(const {pos:[x,h,z],outward:[u,v]} of info.entrances){
       byLevel[1].entries.push([x,z])
       for(const dir of [-1,1])for(let i=-6;i<=6;i++){
         const [y,,blocked]=w.inspectPath(x+i*.17*u,h,z+i*.17*v,u*dir,v*dir,.17)
         if(blocked||y==null||Math.abs(y-h)>.27){failures.push([mid,1,'entry',x,z,i]);break}
       }
     }
     for(const [x,z] of rear[mid]){
       byLevel[1].rear.push([x,z])
       if(info.entrances.some(e=>Math.hypot(e.pos[0]-x,e.pos[2]-z)<2))failures.push([mid,1,'rear metadata',x,z])
       for(const t of [-.72,0,.72]){
         if(!w.inspectPath(x-.66,.24,z+t,1,0,.66)[2])failures.push([mid,1,'rear wall',x,z,t])
       }
     }
   }
   return {levels,failures,pins}
 },{plans,rear,pins})
 writeFileSync('check/teaching-access'+(phone?'-phone':'')+'.json',JSON.stringify(out,null,1))
 console.log('teaching access',out.levels.length,'floors, failures',out.failures.length,out.failures.slice(0,8))
 assert.equal(out.levels.length,18)
 assert.deepEqual(out.failures,[])
}
