import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {surface} from './stone.js';

export const schemes=[['象牙白',0xf2eddb,0],['青芝薄荷',0x75dfcb,12],['晚霞橘',0xff9058,18],['雾紫',0xb7acfb,24],['深海蓝',0x2668c4,30]]
export function repaint(root,id){
  root.userData.bikePaint=id
  const scooter=root.getObjectByName('校园电动车')
  if(!scooter||scooter.userData.paint===id)return
  scooter.userData.paint=id
  scooter.traverse(part=>{if(part.material?.name==='body-paint')part.material.color.setHex((schemes[id]||schemes[0])[1])})
}
// Local -Z is forward, the wheelbase is 1.18 m. Keep the steering pivot,
// axles and seat separate so roll and steering do not move the contact patch.
// A wardrobe preview, on-foot friend or unused avatar needs no wheels,
// dial canvas or spotlight. Remember paint even before the first ride.
export function createScooter(parent) {
  let model
  const base={
    get visible(){return !!model?.base.visible},
    set visible(value){
      if(value&&!model){
        model=buildScooter(parent)
        model.base.traverse(o=>o.layers.enable(4))
        repaint(parent,parent.userData.bikePaint||0)
      }
      if(model)model.base.visible=value
    }
  }
  const beam={
    get visible(){return !!model?.beam.visible},
    set visible(value){if(model)model.beam.visible=value}
  }
  return {base,beam,update(...args){model?.update(...args)}}
}
function buildScooter(parent) {
  const base=new T.Group(),fork=new T.Group();
  parent.add(base);base.visible=false;base.name='校园电动车';
  base.add(fork);fork.position.z=-.59;
  const finish=(color,roughness=.38,metalness=.18)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const paint=finish(0xf2eddb,.22,.31),ink=finish(0x14383c,.28,.31),rubber=finish(0x15191c,.9,0);
  paint.name='body-paint'
  const saddle=finish(0x4b3025,.72,.02),black=finish(0x242933,.48,.3),alloy=finish(0xa4adb0,.23,.77);
  const tail=finish(0xb0180e),led=finish(0xfff7dc),orange=finish(0xe99818);
  tail.emissive.setHex(0xff2010);led.emissive.setHex(0xffebbb);led.emissiveIntensity=1.55;
  function add(p,m,g,x,y,z){
    const o=new T.Mesh(g,m);p.add(o);o.position.set(x,y,z);o.receiveShadow=true;return o;
  }
  const box=(p,m,x,y,z,w,h,d,r=.015)=>add(p,m,new RoundedBoxGeometry(w,h,d,2,r),x,y,z);
  const pipe=(p,m,pts,r)=>add(p,m,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),16,r,7),0,0,0);
  const wheels=[];
  for(const [p,z] of [[base,.59],[fork,0]]){
    const axle=new T.Group();p.add(axle);axle.position.set(0,.237,z);wheels.push(axle);
    function ring(m,r,tube,arc=Math.PI*2){
      const tire=add(axle,m,new T.TorusGeometry(r,tube,12,44,arc),0,0,0);
      tire.rotation.y=Math.PI/2;
    }
    ring(rubber,.19,.047);ring(alloy,.145,.012);ring(black,.126,.018);
    for(let k=0;k<5;k++){
      const a=k*Math.PI/5;
      box(axle,alloy,0,0,0,.046,.28,.023).rotation.x=a;
    }
    add(axle,black,new T.CylinderGeometry(.086,.086,.133,28),0,0,0).rotation.z=Math.PI/2;
    for(const s of [-1,1]){
      const y=p===fork?.81:.53;
      pipe(p,black,[[s*.078,.227,z],[s*.082,.41,z+.038],[s*.055,y,z+.072]],.022);
      pipe(p,alloy,[[s*.079,.246,z],[s*.082,.4,z+.038]],.024);
    }
    const arc=[];
    for(let i=-6;i<=6;i++)arc.push([0,.237+.254*Math.cos(i*.17),z+.254*Math.sin(i*.17)]);
    const guard=pipe(p,p===fork?paint:rubber,arc,.022);
    guard.scale.x=3.23;
  }
  box(base,black,0,.193,-.105,.42,.094,.761,.048);
  box(base,paint,0,.255,-.106,.444,.091,.74,.044);
  box(base,rubber,0,.303,-.108,.412,.023,.67);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)box(base,black,s*(.07+.033*i),.318,-.116,.009,.007,.48);
    box(base,alloy,s*.214,.236,-.077,.02,.035,.56);
  }
  box(base,ink,0,.46,.342,.431,.414,.576,.131).rotation.x=.165;
  box(base,paint,0,.56,.458,.481,.263,.742,.118).rotation.x=-.103;
  box(base,ink,0,.632,.443,.468,.124,.735,.057);
  box(base,saddle,0,.717,.378,.431,.126,.748,.062).rotation.x=.052;
  box(base,saddle,0,.764,.56,.431,.095,.352,.047);
  pipe(base,alloy,[[-.188,.678,.478],[-.213,.742,.747],[-.166,.755,.862],[.166,.755,.862],[.213,.742,.747],[.188,.678,.478]],.016);
  box(base,black,0,.54,.821,.376,.13,.064,.03);
  box(base,tail,0,.548,.854,.314,.077,.034,.017);
  box(base,led,0,.553,.872,.224,.009,.007);
  box(base,black,0,.357,.872,.221,.297,.044,.018).rotation.x=.205;
  const plate=surface(256,108,c=>{
    c.fillStyle='#117462';c.fillRect(0,0,256,108);c.fillStyle=c.strokeStyle='#f8ffff';
    c.lineWidth=4;c.strokeRect(6,6,244,96);c.textAlign='center';c.font='bold 36px Microsoft YaHei';
    c.fillText('校园通行',128,42);c.font='bold 53px Arial';c.fillText('MJU  58',128,91);
  });
  add(base,new T.MeshStandardMaterial({map:plate}),new T.PlaneGeometry(.208,.088),0,.392,.906).rotation.x=.205;
  for(const s of [-1,1]){
    box(base,orange,s*.185,.53,.831,.055,.072,.041);
    box(base,black,s*.128,.408,.482,.079,.102,.457).rotation.x=.51;
  }
  // Leg shield, steering column, headlight, dashboard and mirrors.
  box(base,paint,0,.616,-.455,.462,.722,.147,.072).rotation.x=-.155;
  box(base,ink,0,.701,-.54,.273,.489,.136,.065).rotation.x=-.088;
  box(base,black,0,.79,-.385,.351,.313,.127,.056).rotation.x=-.158;
  box(fork,alloy,0,.992,.057,.098,.345,.095,.045);
  box(fork,ink,0,1.089,.06,.396,.235,.262,.114);
  box(fork,alloy,0,1.105,-.064,.267,.166,.074,.034);
  box(fork,led,0,1.105,-.083,.248,.139,.077,.038);
  const beam=new T.SpotLight(0xffefcf,54,18,.47,.57,1.44);
  fork.add(beam,beam.target);
  beam.position.set(0,1.12,-.15);beam.target.position.set(0,.03,-5.3);beam.visible=false;
  const lcd=surface(256,112,()=>{});
  const dial=lcd.image.getContext('2d');
  let reading;
  function display(kph){
    if(reading===kph)return;
    reading=kph;
    dial.fillStyle='#0a1e22';dial.fillRect(0,0,256,112);
    dial.fillStyle='#eaffff';dial.font='italic bold 84px Arial';dial.textAlign='right';
    dial.fillText(String(kph).padStart(2,'0'),151,85);
    dial.fillStyle='#96c8cc';dial.font='bold 21px Arial';dial.fillText('km/h',220,82);
    dial.fillStyle='#69f4bc';
    for(let i=0;i<5;i++)dial.fillRect(172+i*10,30,7,16);
    lcd.needsUpdate=true;
  }
  box(fork,black,0,1.202,.116,.18,.047,.108).rotation.x=.46;
  add(fork,new T.MeshBasicMaterial({map:lcd,toneMapped:false}),new T.PlaneGeometry(.149,.073),
    0,1.226,.128).rotation.x=.46-Math.PI/2;
  const mirror=finish(0xcfecff,.08,.92);mirror.envMapIntensity=2.4;
  for(const s of [-1,1]){
    pipe(fork,black,[[0,1.09,.074],[s*.2,1.11,.125],[s*.337,1.1,.168]],.022);
    box(fork,rubber,s*.295,1.1,.166,.162,.049,.049,.024).rotation.y=-s*.105;
    pipe(fork,alloy,[[s*.194,1.121,.127],[s*.235,1.26,.08],[s*.364,1.329,.064]],.009);
    box(fork,black,s*.367,1.34,.056,.139,.094,.055,.027).rotation.y=s*.36;
    box(fork,mirror,s*.373,1.34,.078,.119,.076,.024,.012).rotation.y=s*.36;
    box(fork,orange,s*.215,.75,.066,.041,.139,.033);
  }
  return {
    base,beam,
    update(meters,turn,braking,kph){
      display(kph);
      for(const axle of wheels)axle.rotation.x-=meters/.237;
      fork.rotation.y=turn*.27;
      tail.emissiveIntensity=braking?2.3:.42;
    }
  };
}
