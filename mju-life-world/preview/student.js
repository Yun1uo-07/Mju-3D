import {wardrobe} from './wear.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {surface,seededRandom} from './stone.js';
import {createScooter} from './scooter.js';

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
const oval=(p,m,x,y,z,w,h,d)=>mesh(p,m,new T.SphereGeometry(1,15,10).scale(w,h,d),x,y,z);
const pad=(p,m,x,y,z,w,h,d,r)=>mesh(p,m,new RoundedBoxGeometry(w,h,d,2,r),x,y,z);
function seam(p,m,pts,r){
  const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
  mesh(p,m,new T.TubeGeometry(curve,14,r,7,false),0,0,0);
}
// Elliptical rings allow shoulder seams, waistband, cuffs and fabric folds to
// follow the limb, including at the articulations.
function cloth(p,m,rings) {
  const curve=new T.CatmullRomCurve3(rings.map(([y,r,d])=>new T.Vector3(r,y,d)));
  const profile=curve.getPoints(rings.length*4);
  const geo=new T.LatheGeometry(profile.map(pt=>new T.Vector2(pt.x,pt.y)),36);
  const v=geo.attributes.position;
  for(let i=0;i<v.count;i++) {
    const k=i%profile.length, t=k/4*(rings.length-1)/rings.length;
    const z=T.MathUtils.lerp(rings[Math.floor(t)][3]||0,rings[Math.ceil(t)][3]||0,t%1);
    const a=2*pi*Math.floor(i/profile.length)/36, {x:r,y}=profile[k];
    const gather=Math.sqrt(Math.max(0,Math.sin(k*pi/(profile.length-1))));
    const fold=.0038*gather*(Math.sin(6*a+8*y)+.6*Math.cos(9*a-6*y)+.65*Math.sin(64*y+2*Math.cos(3*a)));
    v.setXYZ(i,(r+fold)*Math.sin(a),y,(profile[k].z+fold)*Math.cos(a)+z);
  }
  geo.computeVertexNormals();
  return mesh(p,m,geo,0,0,0);
}

let clothWeave;
// Batch rigid parts per joint. A hand still follows its elbow independently.
function batchJoints(root) {
  const joints=[]
  root.traverse(o=>{if(o.isGroup)joints.push(o)})
  for(const joint of joints) {
    const pieces=joint.children.filter(o=>o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent && !o.material.map && !o.children.length)
    if(pieces.length<2)continue
    const parts=pieces.map(p=>{
      p.updateMatrix()
      const g=p.geometry.index?p.geometry.toNonIndexed():p.geometry.clone()
      g.applyMatrix4(p.matrix);g.deleteAttribute('uv')
      if(!g.attributes.normal)g.computeVertexNormals()
      const array=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<array.length;i+=3)p.material.color.toArray(array,i)
      g.setAttribute('color',new T.BufferAttribute(array,3))
      return g
    })
    const united=mergeGeometries(parts)
    if(!united)continue
    for(const p of pieces)joint.remove(p)
    mesh(joint,new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide}),united,0,0,0)
  }
}
export function createStudent(scene,variant=0,pedestrian=false) {
  const root=joint(scene),hips=joint(root),torso=joint(hips),head=joint(torso,0,.57,-.026);
  root.name='学生';root.visible=false;
  const scooter=pedestrian?{base:{visible:false}}:createScooter(root);
  const rng=seededRandom(502);
  const weave=clothWeave??=surface(256,256,c=>{
    c.fillStyle='#ebebeb';c.fillRect(0,0,256,256);
    for(let i=0;i<28000;i++){
      c.fillStyle=rng()<.5?'#777a7e65':'#ffffffae';
      c.fillRect(rng()*256,rng()*256,1.3,2);
    }
  });
  function textile(color){
    return new T.MeshStandardMaterial({map:weave,color,roughness:.89});
  }
  const jacket=textile([0xb4bdbe,0xc8784c,0x507d9b,0x688971,0xe9cca0,0x974846,0x536176,0xab91a4,0x447b75,0xcd9247][variant%10]), rib=textile(0x858f92), stripe=fabric(0x223033);
  const pant=textile(0x353d48),jean=textile(0x272d35),skin=fabric([0xc78b63,0xe1ac80,0xc68b68,0xe4b696][variant%4]);
  const hair=fabric(0x291e1d),eyes=fabric(0x211811),white=fabric(0xfffbf1);
  const bag=textile([0x24363a,0x553b32,0x304364][variant%3]),binding=fabric(0x171d21),tab=fabric(0x966347);
  oval(hips,jean,0,-.009,0,.167,.111,.121);
  cloth(torso,jacket,[[-.072,.172,.122],[-.042,.199,.138],[-.022,.19,.135],[.008,.203,.136],
    [.061,.19,.136],[.083,.196,.14],[.16,.174,.126],[.33,.193,.142],[.411,.221,.129],
    [.459,.189,.109],[.497,.076,.074]]);
  cloth(torso,rib,[[-.092,.17,.119],[-.066,.177,.129],[-.049,.185,.131]]);
  seam(torso,rib,[[0,-.03,-.126],[0,.23,-.144],[0,.35,-.148],[0,.45,-.113]],.004);
  oval(torso,skin,0,.507,-.014,.068,.102,.069);
  // Pooled hood, folded opening and twin draw cords.
  cloth(torso,jacket,[[.355,.088,.039,.099],[.408,.16,.089,.092],
    [.472,.18,.099,.07],[.516,.151,.089,.053],[.528,.132,.08,.059],[.504,.114,.07,.062]]);
  for(const s of [-1,1]){
    seam(torso,jacket,[[s*.05,.472,-.068],[s*.137,.487,-.011],[s*.147,.479,.115],[0,.43,.18]],.021);
    seam(torso,rib,[[s*.06,.467,-.081],[s*.056,.405,-.133],[s*.059,.284,-.15]],.003);
  }
  head.scale.set(.89,.92,.94);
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
  // Tapered locks follow the skull and break up the edge at the nape.
  const hairline=joint(head),locks=joint(hairline);
  const strands=[],normals=[];
  for(let j=0;j<(pedestrian?77:160);j++){
    const a=rng()*2*pi, len=.105+.068*Math.cos(a)+rng()*.029;
    const strand=[];
    for(let k=0;k<=6;k++){
      const t=k/6,b=a-.43*(1-t),r=Math.sin(.36+1.49*t);
      const y=.233-len*t**1.52+.012*Math.sin(pi*t)+.005*Math.sin(8*a);
      for(let l=0;l<=5;l++){
        const c=l*pi*.4,w=(.013+.004*Math.sin(a*9))*(1-t**3);
        strand.push([.116*r*Math.sin(b)+w*Math.cos(c),y+w*.58*Math.sin(c),
          .13*r*Math.cos(b)+.006+w*Math.sin(c)]);
      }
    }
    for(let k=0;k<6;k++)for(let l=0;l<5;l++){
      const n=k*6+l;
      for(const q of [n,n+1,n+6,n+1,n+7,n+6]){
        const [x,y,z]=strand[q];strands.push(x,y,z);normals.push(x,y-.08,z);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(strands,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.normalizeNormals();
  mesh(locks,new T.MeshStandardMaterial({color:0x221a18,roughness:.64,side:T.DoubleSide}),g,0,0,0);
  const helmet=joint(head);
  const shell=new T.MeshStandardMaterial({color:0xeee8d6,roughness:.26,metalness:.22});
  oval(helmet,shell,0,.109,.008,.146,.163,.167);
  oval(helmet,stripe,0,.052,.01,.142,.029,.155);
  oval(helmet,shell,0,.139,-.119,.133,.017,.108);
  pad(helmet,tab,0,.102,.175,.078,.018,.008,.004);
  for(const s of [-1,1]){
    oval(helmet,stripe,s*.105,.038,-.004,.038,.065,.071);
    seam(helmet,binding,[[s*.12,.041,-.032],[s*.076,-.066,-.029],[0,-.088,-.052]],.009);
  }

  // Canvas daypack, zip pulls, side pockets, leather trim and embroidered tab.
  pad(torso,binding,0,.222,.164,.337,.445,.178,.081);
  pad(torso,bag,0,.226,.193,.333,.436,.181,.077);
  pad(torso,binding,0,.128,.271,.293,.182,.101,.042);
  pad(torso,bag,0,.12,.281,.281,.16,.095,.035);
  pad(torso,binding,0,.03,.218,.303,.054,.176,.024);
  pad(torso,tab,-.09,.199,.332,.014,.05,.009,.004);
  for(const s of [-1,1]){
    seam(torso,binding,[[s*.153,.094,.23],[s*.158,.34,.23],[s*.119,.428,.229],[0,.45,.227]],.005);
    seam(torso,rib,[[s*.12,.068,.328],[s*.124,.134,.326],[s*.102,.182,.319]],.0022);
    pad(torso,binding,s*.096,.014,.306,.025,.093,.008,.004).rotation.x=-.25;
  }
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
    cloth(shoulder,jacket,[[-.337,.052,.062],[-.292,.068,.074],[-.269,.061,.07],[-.232,.073,.078],
      [-.186,.07,.078],[-.092,.078,.086],[.005,.076,.085],[.044,.061,.071],[.069,.008,.013]]);
    oval(elbow,jacket,0,0,0,.064,.058,.069);
    cloth(elbow,jacket,[[-.245,.051,.049],[-.226,.066,.058],[-.206,.061,.053],[-.189,.065,.062],
      [-.16,.061,.06],[-.095,.067,.071],[-.046,.066,.067],[-.035,.071,.073],[.011,.06,.066]]);
    cloth(elbow,rib,[[-.278,.047,.045],[-.237,.054,.057]]);
    oval(elbow,skin,0,-.318,0,.029,.058,.044);
    for(let i=0;i<4;i++)oval(elbow,skin,0,-.368+.009*Math.abs(i-1),-.028+i*.018,.014,.041,.011);
    oval(elbow,skin,-.014*sign,-.324,-.033,.026,.044,.025);
    const thigh=joint(hips,.091*sign,0,0),knee=joint(thigh,0,-.438,0),shoe=joint(knee,0,-.427,0);
    cloth(thigh,pant,[[-.451,.076,.079],[-.416,.074,.079],[-.392,.081,.086],[-.368,.077,.08],
      [-.32,.082,.091],[-.205,.095,.097],[-.1,.1,.116],[.026,.09,.106]]);
    oval(knee,pant,0,0,0,.081,.077,.083);
    cloth(knee,pant,[[-.429,.058,.064],[-.399,.062,.072],[-.386,.067,.075],[-.37,.06,.069],
      [-.345,.066,.072],[-.316,.059,.063],[-.19,.068,.082,.013],[-.096,.074,.077,.01],[-.046,.079,.081],[-.006,.075,.078]]);
    pad(shoe,white,0,-.044,-.043,.138,.103,.262,.046);
    pad(shoe,jean,0,-.076,-.052,.144,.035,.274,.016);
    pad(shoe,rib,0,-.062,-.052,.146,.027,.276,.013);
    pad(shoe,stripe,0,-.02,.077,.094,.057,.016,.007);
    for(let i=0;i<3;i++)pad(shoe,rib,0,.007-i*.006,-.066-i*.026,.079,.009,.013,.004);
    limbs.push({thigh,knee,shoe,shoulder,elbow});
  }
  if(variant%3===1){
    oval(locks,hair,0,.044,.127,.071,.076,.082);
    oval(locks,hair,0,-.032,.17,.058,.125,.05).rotation.x=-.32
  }
  if(pedestrian)root.scale.setScalar([.95,1.01,.98,.93][variant%4])
  batchJoints(hips)
  const change=wardrobe(hairline,torso,[jacket,rib,pant,jean,bag])
  const dress=id=>{locks.visible=!id;change(id)}
  return bindHuman(scene,{root,hips,torso,head,limbs,scooter,helmet,hairline,dress})
}

// Shared student locomotion for pedestrians and runners.
function bindHuman(scene,{root,hips,torso,head,limbs,scooter,helmet,hairline,dress}){
  const shade=surface(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#0f130ffe');g.addColorStop(.54,'#1618198d');g.addColorStop(1,'#17191a00');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const contact=mesh(root,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,opacity:.73}),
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
    if(scooter.base.visible){
      segment(root,[0,.25,.65],[0,.28,-.61],.16);
      segment(root,[0,.69,.62],[0,.39,.08],.226);
      segment(root,[0,.29,-.44],[0,1.14,-.49],.15);
      segment(root,[-.34,1.1,-.42],[.34,1.1,-.42],.043);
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
  let cycle=0,weight=0,lastAir=0;
  function mount(value){
    scooter.base.visible=value
    if(helmet)helmet.visible=value
    if(hairline)hairline.visible=!value
    greeting=0
    for(const l of limbs)l.elbow.rotation.z=0
    hips.position.z=value?.202:0;
    root.rotation.z=0;
    head.rotation.z=0;
    if(!value){
      for(const [i,l] of limbs.entries()){
        l.shoulder.rotation.z=(i?1:-1)*.097;l.thigh.rotation.z=0;
      }
      weight=.001;animate(0,.1,false,root.rotation.y);
    }
  }
  function ride(distance,heading,steer,lean,braking,kph=0){
    scooter.update(distance,steer,braking,kph);
    root.rotation.y=heading;root.rotation.z=lean;
    hips.position.y=.855;
    torso.rotation.set(.243+(braking?.04:0),steer*.09,0);
    head.rotation.set(-.219,steer*.18,-lean*.61);
    for(let i=0;i<2;i++){
      const {thigh,knee,shoe,shoulder,elbow}=limbs[i],s=i?1:-1;
      thigh.rotation.set(1.513,0,s*.034);
      knee.rotation.x=-1.682;shoe.rotation.x=.169;
      // Two link arm, target the rotating handlebar grips.
      const a=steer*.27;
      const dz=.202-.406*Math.sin(torso.rotation.x)+.59-.166*Math.cos(a)+s*.29*Math.sin(a);
      const dy=.855+.406*Math.cos(torso.rotation.x)-1.1;
      const dx=.29*Math.cos(a)+s*.166*Math.sin(a)-Math.abs(shoulder.position.x);
      const reach=Math.min(.621,Math.hypot(dx,dy,dz));
      const bend=Math.acos((reach*reach-.295**2-.33**2)/(2*.295*.33));
      shoulder.rotation.x=Math.atan2(dz,dy)-Math.atan2(.33*Math.sin(bend),.295+.33*Math.cos(bend))-torso.rotation.x;
      shoulder.rotation.z=s*Math.asin(dx/reach);
      elbow.rotation.x=bend;
    }
  }
  function animate(distance,dt,run,heading,air=0) {
    const moving=distance>.0001;
    if(!moving && weight===0 && !air && !lastAir)return false;
    lastAir=air;contact.material.opacity=.73-air*.47;
    weight=moving?Math.min(1,weight+dt*9):Math.max(0,weight-dt*7);
    const diff=heading-root.rotation.y;
    if(moving)root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*15));
    cycle=(cycle+distance/(run?2.97:1.48))%1;
    const swing=Math.cos(2*pi*cycle)*weight;
    hips.position.y=.929-weight*(run?.083:.039)*(1+Math.cos(4*pi*cycle))*.5;
    torso.rotation.x=.045+(run?.22:.067)*weight;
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
      shoulder.rotation.x=(i?1:-1)*swing*(run?.83:.46)-.195;
      elbow.rotation.x=.31+weight*(run?1.01:.24);
    }
    if(air>0){
      const lift=T.MathUtils.smoothstep(air,0,.6)
      hips.position.y+=air
      torso.rotation.x-=.11*lift
      for(const [i,l] of limbs.entries()){
        l.thigh.rotation.x+=(i?.86:.38)*lift
        l.knee.rotation.x-=.91*lift
        l.shoe.rotation.x+=.31*lift
        l.shoulder.rotation.x+=(i?-.5:1.07)*lift
        l.elbow.rotation.x+=.41*lift
      }
    }
    return true;
  }
  let greeting=0
  function wave(dt,t,active) {
    if(!active && !greeting)return
    greeting=T.MathUtils.damp(greeting,active?1:0,11,dt)
    if(greeting<.004)greeting=0
    const {shoulder,elbow}=limbs[0]
    shoulder.rotation.z=-.105-greeting*1.85
    elbow.rotation.z=greeting*(-.91+Math.sin(t*11)*.36)
    if(greeting)head.rotation.z=-greeting*.05
    else head.rotation.z=0
  }
  mount(false)
  root.traverse(o=>o.layers.enable(4));shadow.layers.enable(4)
  return {dress,root,animate,shadePose,mount,ride,wave,headlight:scooter.beam,showRider(value){hips.visible=value}};
}
