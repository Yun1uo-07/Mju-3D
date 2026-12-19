import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {surface} from './stone.js';

const pi=Math.PI;
export function leaves(rng){
  // Leaf clusters on a branching twig. Alpha test keeps these opaque in shadows.
  return surface(256,256,c=>{
    c.lineCap='round';
    function stem(x,y,a,length,width){
      const u=x+length*Math.sin(a),v=y-length*Math.cos(a);
      c.strokeStyle='#49552d';c.lineWidth=width;
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
      for(let j=1;j<8;j++){
        const t=.07+j*.117, side=j%2?-1:1;
        const px=x+(u-x)*t,py=y+(v-y)*t;
        const b=a+side*(.65+rng()*.63), size=11+7*rng();
        c.fillStyle=['#bad082','#d5db87','#91b763','#c1ca71','#8fab57'][Math.floor(rng()*5)];
        c.beginPath();c.ellipse(px+size*.71*Math.sin(b),py-size*.71*Math.cos(b),size*.46,size,b,0,pi*2);c.fill();
      }
    }
    for(let i=0;i<7;i++)stem(126,243-14*i,(i%2?-1:1)*(.51+rng()*.64),97+rng()*26,2.8);
    for(let i=0;i<4;i++)stem(125,167,(i-1.5)*.43,120+rng()*24,2.1);
    stem(126,255,.025,211,3.5);
  });
}

function canopy(rng,twigs){
  const group=new T.Group(), inner=[],sprays=[];
  const v=new T.Vector3(),up=new T.Vector3(0,1,0);
  function tint(geo,f) {
    const p=geo.attributes.position,col=[];
    for(let i=0;i<p.count;i++) {
      const light=Math.min(1,f*(.36+.081*p.getY(i)));
      col.push(light*.87,light,light*.75);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    return geo;
  }
  for(let i=0;i<12;i++){
    const a=2.4*i, r=i<3?1.14:3.34+rng()*.88;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,y=9.55-.59*r+1.85*rng();
    const size=2.2+rng()*.85;
    const core=new T.IcosahedronGeometry(1,1).scale(size*.93,size*.85,size*.93);
    const p=core.attributes.position;
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j);
      v.multiplyScalar(1+.11*Math.sin(5*v.x+6*v.y+2*v.z));
      p.setXYZ(j,v.x,v.y,v.z);
    }
    const strength=.65+rng()*.4;
    inner.push(tint(core.translate(x,y,z),strength));
    for(let j=0;j<46;j++){
      const h=rng()*2-1,t=2.39996*j;
      v.set(Math.cos(t)*Math.sqrt(1-h*h),h,Math.sin(t)*Math.sqrt(1-h*h));
      const geo=new T.PlaneGeometry(2.2+rng()*.83,2.32+rng()*.76);
      geo.rotateY(rng()*pi*2);
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v));
      const f=size*(.91+rng()*.19);
      geo.translate(x+f*v.x,y+.88*f*h,z+f*v.z);
      sprays.push(tint(geo,strength*(.7+.51*rng())));
    }
  }
  const crown=new T.Mesh(mergeGeometries(inner),new T.MeshLambertMaterial({color:0x426834,vertexColors:true}));
  const leaf=new T.Mesh(mergeGeometries(sprays),new T.MeshLambertMaterial({
    map:twigs,vertexColors:true,color:0x91bd6e,side:T.DoubleSide,alphaTest:.41
  }));
  crown.castShadow=crown.receiveShadow=leaf.receiveShadow=true;
  group.add(crown,leaf);
  return group;
}

export function plantAvenue(root,m,{box,pole,put,flush},rng){
  const bark=new T.MeshLambertMaterial({color:0x6b5947});
  const twigs=leaves(rng);
  const templates=Array.from({length:4},()=>canopy(rng,twigs));
  const ao=surface(128,128,ctx=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#102505bb');g.addColorStop(.52,'#10250555');g.addColorStop(1,'#10250500');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  });
  const shade=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false});
  const bush=new T.MeshLambertMaterial({color:0x588433});
  const shrubs=new T.MeshLambertMaterial({map:twigs,color:0x90b951,side:T.DoubleSide,alphaTest:.45});
  const stem=(x,y,z,dx,h,dz,rad)=>{
    const dir=new T.Vector3(dx,h,dz);
    const g=new T.CylinderGeometry(.36*rad,rad,dir.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    put(bark,g,x+dx*.5,y+h*.5,z+dz*.5,false);
  };
  let count=0;
  function tree(x,z,k=1){
    const tree=templates[count++%templates.length].clone();
    tree.position.set(x,0,z);tree.scale.setScalar(k);tree.rotation.y=rng()*pi*2;
    tree.name='行道树';root.add(tree);
    pole(bark,x,0,z,.175*k,.41*k,6.4*k,true);
    for(let j=0;j<5;j++){
      const a=rng()*.9+j*1.257;
      stem(x,(2.55+j*.41)*k,z,3.95*k*Math.cos(a),4.21*k,3.95*k*Math.sin(a),.235*k);
      stem(x,.44,z,1.1*k*Math.cos(a),-.47,1.1*k*Math.sin(a),.21*k);
    }
    put(shade,new T.PlaneGeometry(13*k,13*k).rotateX(-pi/2),x,.184,z,false);
  }
  function hedge(x,z,l,sideways=false,height=.68) {
    const w=sideways?l:1.14,d=sideways?1.14:l;
    box(bush,x,.19+height*.35,z,w,height*.7,d,false);
    for(let i=0;i<l*4;i++){
      const t=i*.25-l*.5, h=height*(.7+.26*rng());
      const u=x+(sideways?t:rng()-.5),v=z+(sideways?rng()-.5:t);
      put(bush,new T.IcosahedronGeometry(1,0).scale(.47,h*.64,.51),u,.17+.37*h,v,false);
      for(let j=0;j<3;j++){
        put(shrubs,new T.PlaneGeometry(1.24,1.18*h).rotateX(rng()*1.8-.9),u,.22+.68*h,v,false,pi*rng());
      }
    }
  }
  // South avenue: stone coping,
  // shaded pedestrian paths, benches and low pools of lamplight.
  for(const side of [-1,1]){
    for(let j=0;j<3;j++)tree(-1+side*(11.1+1.8*rng()),400+6.2*j,.97+.12*rng());
    for(let j=0;j<8;j++)tree(-1+side*(27+rng()*2),400+11*j,.96+.28*rng());
    for(let j=0;j<7;j++)tree(side*(18+5.5*rng()),30+j*9,1.1+.29*rng());
    for(let j=0;j<4;j++)tree(side*(28+4*rng()),11+j*14,1.07+.32*rng());
    for(let j=0;j<18;j++){
      const z=133+j*13.9;
      if((z>245 && z<269) || z>372)continue;
      tree(-.52+12.97*side,z,.89+.22*rng());
    }
    hedge(-1+side*12.31,411,10);
    hedge(-1+side*9.35,415.6,1.16,true,.69);
    hedge(side*14.5,54,27);
    hedge(side*18.7,86,8.3,true);
    for(let j=0;j<5;j++) {
      const z=133+51*j,x=8.46*side-.5;
      for(const dz of [-.72,.72])box(m.black,x,.38,z+dz,.52,.52,.09,false);
      for(let l=0;l<4;l++)box(m.umber,x+(l-1.5)*.15,.65,z,.134,.085,2.26,false);
      pole(m.black,x,.14,z+5,.055,.109,4.24);
      pole(m.lamp,x,4.38,z+5,.19,.14,.43);
      pole(m.black,x,4.81,z+5,.29,.31,.08);
    }
    for(const [a,b,x,r] of [[134.6,240,-.36,3.68],[277,353,-.79,3.68],[353.3,367,-.95,7.66]]){
      box(m.ash,x+side*r,.21,(a+b)/2,.35,.36,b-a);
    }
    box(m.paving,-.95+side*9.17,.12,360.1,2.79,.12,14.2);
    box(m.paving,-.5+side*6.64,.12,370.7,5.22,.12,7);
    box(m.ash,-.95+side*5.6,.21,353.19,4.05,.36,.34);
    for(const [a,b] of [[130,249],[267,353]]){
      box(m.paving,-.6+side*6.64,.12,(a+b)/2,5.22,.12,b-a);
      box(m.basalt,-.6+side*8.98,.186,(a+b)/2,.13,.025,b-a,false);
    }
  }
  box(m.ash,-.95,.21,367.11,15.43,.36,.3);
  // Connect the southern ramp to the gate paving through the grass strip.
  box(m.paving,-.58,.116,401.08,19.9,.12,12.05);
  for(const side of [-1,1]){
    box(m.basalt,-.58+side*9.67,.184,401.08,.15,.025,12.05,false);
  }
  // Fine arcing water jets at the broad end of the mapped fountain pool.
  const jet=new T.MeshStandardMaterial({color:0xbfe7ef,roughness:.26,transparent:true,opacity:.62});
  for(let i=0;i<21;i++){
    const a=i*2*pi/21;
    const arc=Array.from({length:15},(_,j)=>{
      const t=j/14,r=.72+4.9*t;
      return new T.Vector3(-.97+r*Math.cos(a),.06+(i%3?7.4:12)*t*(1-t),360+r*Math.sin(a));
    });
    put(jet,new T.TubeGeometry(new T.CatmullRomCurve3(arc),16,.04,5),0,0,0,false);
  }
  pole(m.ash,-.97,.05,360,.81,1.34,.84);
  pole(jet,-.97,.89,360,.05,.19,3.49);
  flush();
  return count;
}
