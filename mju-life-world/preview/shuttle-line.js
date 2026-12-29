import * as T from 'three'

// Fictional service. Control points follow the asphalt in the current mesh,
// including the offset approach to the bridge north of Furong Square.
const alignment=[
 [603,849],[585,824],[556,784],[511,721],[477,674],[427,605],[414,587],
 [411,579],[412,571],[415,559],[418,543],[421,522],[429,472],[436.6,423],
 [439.6,403],[440,386],[443,340],[445,301],[446.6,249],[447,214],
 [445.6,166],[444.3,144],[440,121],[435,101],[427.4,81],[417,61],
 [408,45],[397.5,32],[396,25],[396,0],[395.8,-35],[395.6,-54]
]
const stops=[
 [836,'南门',5.3],[604,'芙蓉广场',5.4],[302,'一号楼 · 1B',4.35],
 [176,'致强田径场',4.25],[-43,'一堂 · 六意',3.92]
]
const V=T.Vector3
const lane=1.55
export const dwell=11
export const fleetSize=5
const wrap=(x,n)=>(x%n+n)%n
const clamp=T.MathUtils.clamp
const curve=new T.CatmullRomCurve3(alignment.map(([x,z])=>new V(x,0,z)))
curve.arcLengthDivisions=2200
const middle=curve.getSpacedPoints(1024)
const line=[],limits=[]
function put(pos,limit){
 // Three slightly raised decks, with short, sloping approaches.
 const {z}=pos
 const ramp=(a,b,span)=>clamp(Math.min(z-a,b-z)/span,0,1)
 const outbound=line.length<1040
 pos.y=.125+.31*Math.max(outbound?ramp(788.83,808.57,2.5):ramp(790.65,810.39,2.5),
   outbound?ramp(685.81,707.83,2.5):ramp(687.64,709.65,2.5),outbound?ramp(528.9,555.9,3.1):ramp(528.3,555.1,3.1))
 line.push(pos);limits.push(limit)
}
for(const sign of [1,-1]){
 const points=sign===1?middle:[...middle].reverse()
 let side,f
 for(let i=0;i<points.length;i++){
  const p=points[i]
  f=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
  side=new V(-f.z,0,f.x)
  const slow=p.z>558&&p.z<592||p.z<47&&p.z>23
  put(p.clone().addScaledVector(side,lane),slow?5:9.15)
 }
 for(let i=1;i<16;i++){
  const a=Math.PI*i/16
  put(points.at(-1).clone().addScaledVector(side,lane*Math.cos(a)).addScaledVector(f,lane*Math.sin(a)),1.35)
 }
}
line.push(line[0]);limits.push(limits[0])
export const platforms=[]
function tangent(i){
 const v=line[wrap(i+1,line.length-1)].clone().sub(line[wrap(i-1,line.length-1)])
 return v.setY(0).normalize()
}
for(const j of [0,1,2,3,4,3,2,1]){
 const [z,name,width]=stops[j],outbound=platforms.length<4
 let i=outbound?0:1040
 while(outbound?line[i].z>z:line[i].z<z)i++
 limits[i]=0
 const forward=tangent(i),side=new V(-forward.z,0,forward.x)
 const at=line[i].clone().addScaledVector(side,width-lane)
 const pad=at.clone().addScaledVector(forward,4.4)
 const id='xb'+platforms.length
 platforms.push({id,name,at,pad,forward,side,index:i,outbound,terminal:outbound?'一堂':'南门'})
}
// Limit acceleration and braking, including across the turnarounds.
const metres=[0],time=[0],delay=[]
for(let i=1;i<line.length;i++){
 const d=line[i].distanceTo(line[i-1])
 metres.push(metres.at(-1)+d)
 limits[i]=Math.min(limits[i],Math.sqrt(limits[i-1]**2+3.4*d))
}
limits[0]=limits[limits.length-1]
for(let i=line.length-2;i>=0;i--)
 limits[i]=Math.min(limits[i],Math.sqrt(limits[i+1]**2+4.2*(metres[i+1]-metres[i])))
limits[limits.length-1]=limits[0]
for(let i=0;i<line.length-1;i++){
 const stop=platforms.find(s=>s.index===i)
 if(stop)stop.arrival=time[i]
 delay.push(stop?dwell:0)
 time.push(time[i]+delay[i]+2*(metres[i+1]-metres[i])/(limits[i]+limits[i+1]))
}
export const period=time.at(-1)
const interval=period/fleetSize
export const path=line
export function vehicle(id,seconds){
 const t=wrap(seconds+platforms[0].arrival+id*interval,period)
 let i=0,r=time.length-1
 while(i+1<r){
  const mid=(i+r)>>1
  if(time[mid]<=t)i=mid
  else r=mid
 }
 const since=t-time[i]-delay[i],span=time[r]-time[i]-delay[i]
 const u=clamp(since/span,0,1),speed=T.MathUtils.lerp(limits[i],limits[r],u)
 const distance=(limits[i]+speed)*.5*u*span
 const frac=distance/(metres[r]-metres[i])
 const at=line[i].clone().lerp(line[r],frac)
 const f=tangent(i).lerp(tangent(r),frac).normalize()
 const h=k=>line[wrap(k,line.length-1)].y
 const pitch=Math.atan((T.MathUtils.lerp(h(i+2),h(r+2),frac)-T.MathUtils.lerp(h(i-2),h(r-2),frac))/4)
 const stop=since<0?platforms.find(s=>s.index===i):null
 const next=platforms.find(s=>s.arrival>t)||platforms[0]
 return {id,at,stop,next,speed,pitch,yaw:Math.atan2(-f.x,-f.z),metres:metres[i]+distance,
   left:Math.max(0,-since),eta:wrap(next.arrival-t,period)}
}
export function arrivals(seconds,station){
 let best=Infinity,id
 for(let i=0;i<fleetSize;i++){
  const eta=wrap(station.arrival-platforms[0].arrival-seconds-i*interval+dwell,period)-dwell
  if(eta<best){best=eta;id=i}
 }
 return {eta:best,id}
}
