// Single source for the meshes, playable hoops and court boundaries.
// Browser and room host use the same fixed-step ball simulation.
const hoops=[]
function pair(zone,x,z,end=z+28){
  for(const s of [1,-1])hoops.push({id:hoops.length,zone,x,baseZ:s===1?z:end,z:(s===1?z:end)+s*1.411,s,y:3.214})
}
for(const x of [466.48,483.72,501.625,519.65,537.74])pair(0,x,303.427,331.253)
const north=[
  [[456.27,54.24,493.98,117.47],[465.14,484.09],[55.78,87.57]],
  [[504.12,83.59,581.32,115.55],[514.89,533.81,552.78,571.83],[85.52]],
  [[587.19,51.74,624.98,115.18],[596.14,615.13],[53.33,85.24]],
  [[575.62,118.18,613.43,149.8],[585.19,604.23],[120.11]]
]
for(const [,xs,zs] of north)for(const x of xs)for(const z of zs)pair(1,x,z)
const distance=(p,h)=>Math.hypot(p.x-h.x,p.z-h.z)
function nearest(p){
  if(p.x<456||p.x>625||p.z<51||p.z>333||p.y<0||p.y>.4)return null
  let found=null,best=10.1
  for(const h of hoops){
    const d=distance(p,h)
    if((p.z-h.z)*h.s<1.3||Math.abs(p.x-h.x)>7.4||d<2.2||d>=best)continue
    best=d;found=h
  }
  return found
}
const ideal=d=>.44+Math.min(10,d)*.032
const margin=d=>.103-.004*d
const value=d=>d>=6.75?3:2
function flight(origin,h,power){
  const dt=1/180,r=.119,g=9.81
  const d=distance(origin,h),dx=(h.x-origin.x)/d,dz=(h.z-origin.z)/d
  const error=power-ideal(d),off=Math.max(0,Math.abs(error)-margin(d))
  const variance=Math.sign(error)*(Math.min(Math.abs(error),margin(d))*.48+off*5.1)
  const target=Math.max(1,d-.46+variance)
  let x=origin.x+dx*.46,z=origin.z+dz*.46,y=origin.y+1.797
  // The descending branch clears the near rim even from a short shot.
  let vy=Math.sqrt(2*g*(h.y-y+1.05+d*.15))
  const flightTime=(vy+Math.sqrt(vy*vy-2*g*(h.y-y)))/g
  let vx=dx*target/flightTime,vz=dz*target/flightTime
  let made=0,board=false,rim=false,landing=0
  const path=[[x,y,z]]
  for(let i=1;i<=480;i++){
    const prev=y
    x+=vx*dt;z+=vz*dt;y+=vy*dt-.5*g*dt*dt;vy-=g*dt
    const plane=(z-h.z)*h.s
    if(Math.abs(x-h.x)<.9+r&&y>3.095-r&&y<4.165+r&&plane<-.295+r&&plane>-.4&&vz*h.s<0){
      z=h.z+(-.295+r)*h.s;vz*=-.62;vx*=.91;board=true
    }
    const rho=Math.hypot(x-h.x,z-h.z)
    const gap=Math.hypot(rho-.227,y-h.y)
    if(gap<r+.021&&rho>1e-5&&gap>1e-5){
      const k=(rho-.227)/rho/gap,nx=(x-h.x)*k,ny=(y-h.y)/gap,nz=(z-h.z)*k
      const v=vx*nx+vy*ny+vz*nz
      if(v<0){
        const push=r+.021-gap
        x+=nx*push;y+=ny*push;z+=nz*push
        vx-=1.58*v*nx;vy-=1.58*v*ny;vz-=1.58*v*nz;rim=true
      }
    }
    if(!made&&prev>=h.y&&y<h.y&&rho<.12){
      made=i*dt;vx*=.32;vz*=.32
    }
    const floor=(h.zone?.162:.138)+r
    if(y<floor){
      if(!landing)landing=i*dt
      y=floor;vy=Math.abs(vy)*.55;vx*=.66;vz*=.66
    }
    if(i%3===0)path.push([x,y,z])
  }
  const duration=Math.min(2.6,(landing||2)+.48)
  return {path,points:made?value(d):0,made,board,rim,duration}
}
function record(){
  return {tries:0,score:0,hits:0,best:0,games:0}
}
function apply(stats,points){
  if(stats.tries===5){stats.tries=0;stats.score=0;stats.hits=0}
  stats.tries++;stats.score+=points
  if(points)stats.hits++
  if(stats.tries===5){stats.best=Math.max(stats.best,stats.score);stats.games++}
}
function play(player,op,now){
  const p=player.pose,h=nearest(p)
  if(!h||p.bus!=null||p.b||p.j>0||h.id!==op.hoop)return '步行到篮筐前再出手'
  if(!Number.isFinite(op.power)||op.power<0||op.power>1)return '请重新蓄力'
  if(player.shot&&now-player.shot.at<1750)return '等球落地再投'
  const origin={x:p.x,y:p.y,z:p.z},points=flight(origin,h,op.power).points
  player.shot={origin,at:now,hoop:h.id,power:op.power,points,n:op.n}
  player.hoops??=record()
  apply(player.hoops,points)
}
module.exports={hoops,north,nearest,distance,ideal,margin,flight,value,record,apply,play}
