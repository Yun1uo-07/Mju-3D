import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {surface} from './stone.js';

const pi=Math.PI;
const fabric=color=>new T.MeshStandardMaterial({color,roughness:.86});
function attach(parent,node,x=0,y=0,z=0){
  node.position.set(x,y,z);parent.add(node);
  return node;
}
const joint=(...args)=>attach(args[0],new T.Group(),...args.slice(1));
function mesh(parent,mat,geometry,x,y,z){
  const o=attach(parent,new T.Mesh(geometry,mat),x,y,z);
  o.receiveShadow=true;
  return o;
}
const oval=(p,m,x,y,z,w,h,d)=>mesh(p,m,new T.SphereGeometry(1,20,14).scale(w,h,d),x,y,z);
const pad=(p,m,x,y,z,w,h,d,r)=>mesh(p,m,new RoundedBoxGeometry(w,h,d,3,r),x,y,z);
function seam(p,m,pts,r){
  const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
  mesh(p,m,new T.TubeGeometry(curve,14,r,7,false),0,0,0);
}
// Elliptical rings allow shoulder seams, waistband, cuffs and fabric folds to
// follow the limb, including at the articulations.
function cloth(p,m,rings) {
  const points=rings.map(([y,r])=>new T.Vector2(r,y));
  const geo=new T.LatheGeometry(points,24);
  const v=geo.attributes.position;
  for(let i=0;i<v.count;i++) {
    const [,r,d,z=0]=rings[i%rings.length];
    v.setZ(i,v.getZ(i)*d/r+z);
  }
  geo.computeVertexNormals();
  return mesh(p,m,geo,0,0,0);
}

export function createStudent(scene) {
  const root=joint(scene),hips=joint(root),torso=joint(hips),head=joint(torso,0,.57,-.026);
  root.name='学生';root.visible=false;
  const jacket=fabric(0xf4ead3), rib=fabric(0xd7d0bc), stripe=fabric(0x1d645f);
  const pant=fabric(0x303c53),jean=fabric(0x273447),skin=fabric(0xd49a71);
  const hair=fabric(0x291e1d),eyes=fabric(0x211811),white=fabric(0xfffbf1);
  const bag=fabric(0x255451),binding=fabric(0x173436),tab=fabric(0xc8804c);
  oval(hips,jean,0,-.009,0,.167,.111,.121);
  cloth(torso,jacket,[[-.039,.158,.118],[.01,.188,.138],[.075,.192,.134],[.113,.181,.13],
    [.15,.189,.129],[.32,.196,.148],[.429,.218,.126],[.469,.168,.105],[.49,.084,.084]]);
  cloth(torso,rib,[[-.052,.169,.119],[-.022,.178,.13],[.005,.18,.131]]);
  seam(torso,rib,[[0,-.03,-.126],[0,.23,-.144],[0,.35,-.148],[0,.45,-.113]],.004);
  oval(torso,skin,0,.507,-.014,.068,.102,.069);
  oval(torso,jacket,0,.446,.075,.185,.092,.108);
  oval(torso,rib,0,.481,.064,.154,.074,.1);
  oval(head,skin,0,.063,-.016,.107,.137,.108);
  oval(head,skin,0,.009,-.026,.09,.091,.095);
  oval(head,skin,0,.035,-.121,.016,.022,.017);
  oval(head,hair,0,.098,.012,.114,.127,.115);
  oval(head,hair,0,.047,.06,.091,.094,.064);
  for(const side of [-1,1]){
    oval(head,skin,side*.105,.031,-.008,.019,.034,.019);
    oval(head,hair,side*.094,.083,-.025,.018,.049,.047);
    oval(head,eyes,side*.043,.053,-.118,.008,.009,.005);
    oval(head,hair,side*.044,.078,-.112,.022,.004,.004).rotation.z=side*.1;
  }
  seam(head,fabric(0x975544),[[-.022,-.008,-.116],[0,-.013,-.118],[.022,-.008,-.116]],.0023);
  // Six-panel cap and visor.
  cloth(head,stripe,[[.098,.119,.134],[.129,.122,.133],[.177,.112,.119],[.214,.081,.085],[.236,.032,.031],[.238,.001,.001]]);
  oval(head,stripe,0,.102,-.121,.108,.012,.098).rotation.x=-.09;
  oval(head,stripe,0,.241,0,.014,.01,.014);
  for(let j=0;j<6;j++){
    const a=pi*j/3;
    seam(head,bag,[[0,.239,0],[.093*Math.cos(a),.204,.101*Math.sin(a)],[.12*Math.cos(a),.124,.133*Math.sin(a)]],.0018);
  }
  pad(head,binding,0,.114,.131,.078,.018,.009,.004);
  pad(head,tab,.023,.113,.137,.021,.018,.006,.003);
  pad(head,white,0,.148,-.13,.041,.029,.007,.003);

  // Canvas daypack, zip pulls, side pockets, leather trim and embroidered tab.
  pad(torso,binding,0,.222,.164,.337,.445,.178,.081);
  pad(torso,bag,0,.226,.193,.333,.436,.181,.077);
  pad(torso,binding,0,.128,.271,.293,.182,.101,.042);
  pad(torso,bag,0,.12,.281,.281,.16,.095,.035);
  pad(torso,tab,0,.03,.218,.303,.054,.176,.024);
  pad(torso,tab,-.09,.199,.332,.014,.05,.009,.004);
  seam(torso,binding,[[-.048,.406,.165],[-.037,.48,.165],[.037,.48,.165],[.048,.406,.165]],.01);
  const patch=surface(256,96,c=>{
    c.fillStyle='#faf0d4';c.fillRect(0,0,256,96);
    c.fillStyle='#18423e';c.textAlign='center';c.font='bold 76px Arial';c.fillText('MJU',128,75);
  });
  mesh(torso,new T.MeshStandardMaterial({map:patch}),new T.PlaneGeometry(.098,.038),0,.318,.285);
  const limbs=[];
  for(const sign of [-1,1]){
    seam(torso,binding,[[sign*.102,.35,.184],[sign*.15,.483,.021],[sign*.144,.403,-.11],[sign*.174,.25,-.08],[sign*.179,.124,.02],[sign*.139,.08,.159]],.022);
    pad(torso,bag,sign*.156,.15,.195,.055,.151,.102,.023);
    if(sign===1){
      oval(torso,fabric(0x93afa9),.156,.225,.195,.035,.094,.036);
      pad(torso,white,.156,.316,.195,.048,.027,.048,.006);
    }
    const shoulder=joint(torso,sign*.208,.406,0),elbow=joint(shoulder,0,-.295,0);
    shoulder.rotation.z=.112*sign;
    oval(shoulder,jacket,0,0,0,.079,.071,.083);
    cloth(shoulder,jacket,[[-.319,.067,.073],[-.26,.075,.077],[-.228,.071,.071],[-.09,.084,.085],[.017,.077,.078]]);
    cloth(shoulder,stripe,[[-.176,.078,.081],[-.143,.082,.082]]);
    oval(elbow,jacket,0,-.014,0,.068,.071,.07);
    cloth(elbow,jacket,[[-.245,.052,.049],[-.225,.065,.062],[-.172,.06,.065],[-.16,.064,.067],[-.03,.074,.076]]);
    cloth(elbow,rib,[[-.278,.047,.045],[-.237,.054,.057]]);
    oval(elbow,skin,0,-.33,0,.037,.078,.047);
    oval(elbow,skin,-.014*sign,-.324,-.033,.026,.044,.025);
    const thigh=joint(hips,.091*sign,0,0),knee=joint(thigh,0,-.438,0),shoe=joint(knee,0,-.427,0);
    cloth(thigh,pant,[[-.451,.08,.082],[-.39,.077,.08],[-.32,.082,.091],[-.1,.102,.111],[.026,.092,.106]]);
    oval(knee,pant,0,0,0,.081,.077,.083);
    cloth(knee,pant,[[-.414,.064,.072],[-.394,.071,.077],[-.36,.063,.066],[-.19,.072,.088,.011],[-.096,.077,.081,.008],[-.043,.076,.078],[-.006,.08,.082]]);
    pad(shoe,white,0,-.044,-.043,.138,.103,.262,.046);
    pad(shoe,jean,0,-.076,-.052,.144,.035,.274,.016);
    pad(shoe,rib,0,-.062,-.052,.146,.027,.276,.013);
    pad(shoe,stripe,0,-.02,.077,.094,.057,.016,.007);
    for(let i=0;i<3;i++)pad(shoe,rib,0,.007-i*.006,-.066-i*.026,.079,.009,.013,.004);
    limbs.push({thigh,knee,shoe,shoulder,elbow});
  }
  const shade=surface(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#0f130ffe');g.addColorStop(.54,'#1618198d');g.addColorStop(1,'#17191a00');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  mesh(root,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,opacity:.73}),
    new T.PlaneGeometry(.92,.66).rotateX(-pi/2),0,.018,0);
  // Project the moving skeleton onto a small transparent patch. This keeps
  // limb shadows in sync without rebuilding the campus shadow map every frame.
  const shadowTex=surface(256,256,()=>{}), ctx=shadowTex.image.getContext('2d');
  const shadow=mesh(scene,new T.MeshBasicMaterial({
    map:shadowTex,transparent:true,depthWrite:false,opacity:.42
  }),new T.PlaneGeometry(6,6).rotateX(-pi/2),0,0,0);
  shadow.visible=false;
  const point=new T.Vector3(),a=new T.Vector2(),b=new T.Vector2();
  function project(out,obj,x,y,z,sun) {
    point.set(x,y,z).applyMatrix4(obj.matrixWorld).sub(root.position);
    const d=point.y/sun.y;
    out.set(128+(point.x-d*sun.x)*42.66,128+(point.z-d*sun.z)*42.66);
  }
  function shadePose(sun,enabled){
    shadow.visible=enabled && root.visible;
    if(!shadow.visible)return;
    root.updateMatrixWorld(true);
    shadow.position.copy(root.position);shadow.position.y+=.022;
    ctx.clearRect(0,0,256,256);ctx.lineCap='round';ctx.strokeStyle='#121b24';
    function segment(obj,start,end,radius){
      project(a,obj,...start,sun);project(b,obj,...end,sun);
      ctx.lineWidth=radius*85.33;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    }
    segment(torso,[0,0,0],[0,.36,0],.205);
    segment(head,[0,0,0],[0,.16,0],.124);
    for(const l of limbs){
      segment(l.shoulder,[0,0,0],[0,-.295,0],.08);
      segment(l.elbow,[0,0,0],[0,-.366,0],.064);
      segment(l.thigh,[0,0,0],[0,-.438,0],.091);
      segment(l.knee,[0,0,0],[0,-.427,0],.072);
      segment(l.shoe,[0,-.041,.07],[0,-.041,-.145],.072);
    }
    shadowTex.needsUpdate=true;
  }
  let cycle=0,weight=0;
  function animate(distance,dt,run,heading) {
    const moving=distance>.0001;
    if(!moving && weight===0)return false;
    weight=moving?Math.min(1,weight+dt*9):Math.max(0,weight-dt*7);
    const diff=heading-root.rotation.y;
    if(moving)root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*15));
    cycle=(cycle+distance/(run?2.97:1.48))%1;
    const swing=Math.cos(2*pi*cycle)*weight;
    hips.position.y=.929-weight*(run?.083:.039)*(1+Math.cos(4*pi*cycle))*.5;
    torso.rotation.x=-(run?.23:.077)*weight;
    torso.rotation.y=swing*(run?.155:.09);
    head.rotation.y=-torso.rotation.y*.72;head.rotation.x=-torso.rotation.x*.83;
    for(let i=0;i<2;i++) {
      const {thigh,knee,shoe,shoulder,elbow}=limbs[i];
      const t=(cycle+i*.5)%1, support=run?.31:.54, u=Math.max(0,(t-support)/(1-support));
      const footZ=(run?.46:.4)*weight*(t<support?t/support-.5:.5-u*u*(3-2*u))*2;
      const lift=(run?.335:.117)*weight*Math.sin(pi*u)*(1+.49*Math.cos(pi*u));
      const height=hips.position.y-.092-lift;
      const reach=Math.min(.86495,Math.hypot(height,footZ));
      // Solve both leg segments against a planted foot instead of rotating a rigid leg.
      const hip=Math.acos((.438**2+reach**2-.427**2)/(2*.438*reach));
      const bend=Math.acos((reach**2-.438**2-.427**2)/(2*.438*.427));
      thigh.rotation.x=hip-Math.atan2(footZ,height);
      knee.rotation.x=-bend;
      shoe.rotation.x=bend-thigh.rotation.x-(run?.76:.33)*weight*Math.sin(2*pi*u);
      shoulder.rotation.x=(i?1:-1)*swing*(run?.83:.46)-.12;
      elbow.rotation.x=.22+weight*(run?1.07:.24);
    }
    return true;
  }
  animate(.001,.016,false,0);animate(0,.1,false,0);
  return {root,animate,shadePose};
}
