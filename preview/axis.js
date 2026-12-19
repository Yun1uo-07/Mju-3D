// Local coordinates in metres. +Z follows the entrance axis towards the street.
// The origin is the centre of the semicircular paving on the riverbank.
export const angle=Math.PI/5;
const s=Math.sin(angle), c=Math.cos(angle), ox=326.6, oz=501.2;
export function world(x,y,z) {return [ox+c*x+s*z,y,oz-s*x+c*z]}
function local(x,z) {return [(x-ox)*c-(z-oz)*s,(x-ox)*s+(z-oz)*c]}

export const southViews={
  gate:{name:'南门',title:'南门 · 闽江大学校名石',alias:'南大门 南门石碑 校名墙 英文校名 闽江大学 MINJIANG UNIVERSITY',
    eye:world(-1,3.45,471.6),look:world(-1,1.92,439),spawn:world(-1,0.22,434),pin:world(-1,3.5,415),path:world(10.8,0.2,431)},
  furong:{name:'芙蓉广场',title:'芙蓉广场 · 办学理念石',alias:'芙蓉广场石碑 校训石 旗台 旗杆 不求最大 但求最优 但求适应社会需要',
    eye:world(1.9,2.95,102.1),look:world(0,1.99,89.5),spawn:world(0,0.14,96.2),pin:world(0,3,89.5),path:world(0,0.2,95.6)},
  tablet:{name:'临水立碑',title:'芙蓉广场 · 临水立碑',alias:'闽江学院赋 赋碑 石碑 水岸 滨水台阶',
    eye:world(5.4,4.3,6),look:world(0,3.1,23.5),spawn:world(0,0.86,11.5),pin:world(0,7,23.5),path:world(0,0.9,16)},
};
// A scenic walk down the east side of the fountain. Keep clear of the
// wall, the pool coping and the bridge rails. This path is for the 3D tour.
export const promenade=[
  [9.38,420],[10.04,417.3],[10.01,413.7],[8.43,409.8],[7.5,402],
  [7.5,351],[5.65,345],[5.65,127],[4,118],[0,105],[0,96.3],
].map(([x,z])=>world(x,0,z));

export function prepareSouth(meta,exterior){
  // Keep the unmodified proxy in the lightweight UE split export only.
  exterior.getObjectByName('SouthGate_Proxy')?.removeFromParent();
  meta.planting=meta.planting.filter(([x,z])=>{
    const [u,d]=local(x,z);
    return !(d>389 && d<503 && Math.abs(u+1)<25 ||
             d>=120 && d<=389 && Math.abs(u)<16 ||
             d>6 && d<96 && Math.abs(u)<23);
  });
  meta.outer_groves=meta.outer_groves.filter(([x,z])=>{
    const [u,d]=local(x,z);
    return d<460 || d>536 || Math.abs(u)>38;
  });
}
