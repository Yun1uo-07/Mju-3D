// Teaching floors only. The two flights share an XZ footprint with other
// storeys. Use the signed lane and the last support height to select a landing.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const run=2.9, depth=4.5, edge=.29, level=3.3
export function teachingMotion(meta){
 const stairs=[],doors=new Map()
 const cell=(x,z)=>Math.floor(x/5)*4096+Math.floor(z/5)
 for(const id of ['04001','04002','04003']){
   const b=meta.indoor_buildings[id]
   if(!b)continue
   for(const c of b.stair_cores||[]){
     if(!Number.isFinite(c.dx))continue
     stairs.push({...c,w:c.width/2,low:b.level_elevations[c.first],high:b.level_elevations[c.last]})
   }
   for(const [lv,no,x,z,nx,nz] of b.door_axes||[]){
     if(b.closed_doors?.some(([floor,id,a,b])=>floor===lv&&id===no&&a===x&&b===z))continue
     const door={no,x,z,nx,nz,h:b.level_elevations[lv]}
     for(let i=Math.floor((x-2)/5);i<=Math.floor((x+2)/5);i++)
       for(let j=Math.floor((z-2)/5);j<=Math.floor((z+2)/5);j++){
         const key=i*4096+j
         if(!doors.has(key))doors.set(key,[])
         doors.get(key).push(door)
       }
   }
 }
 function near(p,margin){
   for(const c of stairs){
     if(p.y<c.low-.22||p.y>c.high+.25)continue
     const x=p.x-c.x,z=p.z-c.z
     if(Math.abs(x)>7||Math.abs(z)>7)continue
     const u=-c.dz*x+c.dx*z,s=c.dx*x+c.dz*z
     if(Math.abs(u)<=c.w+margin&&s>=-margin&&s<=depth+margin)return {c,u,s}
   }
 }
 function place(p,c,u,s,h){
   p.x=c.x-c.dz*u+c.dx*s;p.z=c.z+c.dx*u+c.dz*s;p.y=h
 }
 // Offset by half a riser so the feet track the tread centres. Snap flat
 // platforms exactly, with no cumulative error on successive floors.
 function support(c,u,s,y){
   const step=s>=run?10:s<=0?0:Math.min(10,s*10/run+.5)
   const h=level*(u<0?step:20-step)/20
   const i=Math.round((y-c.low-h)/level)
   if(i<0||i>=c.last-c.first)return null
   return c.low+level*i+h
 }
 function rescue(p){
   const a=near(p,0)
   if(!a||a.s<.001)return false
   const {c,u,s}=a,ground=support(c,u,s,p.y)
   if(ground!=null&&Math.abs(ground-p.y)<.48)return false
   const y=clamp(c.low+level*Math.round((p.y-c.low)/level),c.low,c.high)
   place(p,c,y===c.high?c.w*.5:-c.w*.5,-.75,y)
   return true
 }
 // Only the open mouth connects to the hall. Clip both railings even when a
 // frame spans the gap between posts. Don't sweep the knee ray into a riser.
 function advance(p,dir,meters){
   const a=near(p,.84)
   if(!a)return false
   const {c,u,s}=a
   const du=(-c.dz*dir.x+c.dx*dir.z)*meters,ds=(c.dx*dir.x+c.dz*dir.z)*meters
   let x=u+du,t=s+ds
   // A point just outside the side/back wall stays under the normal world
   // collision solver. Never snap a passer-by into the stairwell.
   if(s>0&&(Math.abs(u)>=c.w||s>=depth)){
     if((Math.abs(u)>=c.w&&Math.abs(x)<c.w+.19&&Math.abs(x)<Math.abs(u)&&t>0&&t<depth)||
        (s>=depth&&t<depth+.2&&ds<0&&Math.abs(x)<c.w))return true
     return false
   }
   const limit=c.w-.38
   if(s<=0){
     if(t<-.29||ds<=0)return false
     if(Math.abs(u)>c.w-.14||Math.abs(x)>c.w-.05)return t>-.12&&Math.abs(x)<c.w+.1
     // At the first and last storey only one side exists. Guide a glancing
     // approach away from the centre rail, never across a closed flight.
     let lane=u<0?-1:1
     if(p.y<c.low+.45)lane=-1
     if(p.y>c.high-.45)lane=1
     if(lane*u<-.06&&Math.abs(u)>.41)return true
     if(lane*x<.32){
       x=u+lane*Math.min(meters,.36-u*lane)
       t=Math.min(t,-.16)
     }
     if(Math.abs(x)>limit){
       x=Math.sign(x)*Math.max(limit,Math.abs(u)-meters)
       if(Math.abs(x)>limit+.01)t=Math.min(t,-.12)
     }
     if(t<=0){place(p,c,x,t,p.y);return true}
   }else if(s<run+.22){
     // Preserve the current flight until the whole body clears the return rail.
     const lane=u<0?-1:1
     if(lane*x<.30&&s>run-.18&&ds>=0)t=Math.max(t,Math.min(run+.26,s+Math.abs(du)))
     x=lane*clamp(lane*x,.30,limit)
   }else if(t<run+.22&&Math.abs(x)<.30){
     t=run+.22
   }
   x=clamp(x,-limit,limit);t=Math.min(t,depth-.43)
   const h=support(c,x,t,p.y)
   if(h==null||Math.abs(h-p.y)>.46)return true
   place(p,c,x,t,h)
   return true
 }
 // Adjust a near miss only while intentionally crossing a door. All normal
 // collision rays still run, so this doesn't open new paths through walls.
 function alignDoor(p,dir){
   const candidates=doors.get(cell(p.x,p.z))
   if(!candidates)return
   let best=Infinity,choice
   for(const d of candidates){
     if(Math.abs(d.h-p.y)>.13)continue
     const {nx,nz}=d,dx=p.x-d.x,dz=p.z-d.z
     const normal=dx*nx+dz*nz,along=dx*nz-dz*nx,forward=dir.x*nx+dir.z*nz
     if(Math.abs(forward)<.64||normal*forward>=0||Math.abs(normal)>1.45)continue
     const side=dir.x*nz-dir.z*nx,miss=along-side*normal/forward
     if(Math.abs(miss)>1.02||Math.abs(miss)<.27||Math.abs(along)>1.22)continue
     const score=normal*normal+along*along
     if(score<best){choice={nx,nz,along,forward,normal,miss};best=score}
   }
   if(!choice)return
   const {nx,nz,along,normal,forward,miss}=choice
   const correction=clamp((Math.sign(miss)*.22-along)/Math.max(.14,Math.abs(normal)),-2.2,2.2)
   const f=Math.sign(forward)
   dir.set(nx*f+nz*correction,0,nz*f-nx*correction).normalize()
   return choice
 }
 return {near,rescue,advance,alignDoor}
}
