import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {surface,seededRandom} from './stone.js';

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

// A mottled interior behind the cutout sprays also provides a low-cost
// silhouette when the individual twigs are culled at distance.
function foliageTexture(){
  const random=seededRandom(610);
  return surface(384,384,c=>{
    // Leave cut-out gaps along the clustered foliage silhouette.
    for(let i=0;i<2020;i++){
      const x=random()*384,y=random()*384,shade=random();
      for(let j=0;j<10;j++){
        const t=Math.floor(50+shade*88+random()*64);
        c.fillStyle='rgb('+t+','+Math.round(t*1.11)+','+Math.round(t*.81)+')';
        c.beginPath();
        c.ellipse(x+random()*18-9,y+random()*18-9,1.8,2.9+random()*3.4,random()*pi,0,pi*2);
        c.fill();
      }
    }
  });
}

function canopy(rng,twigs,interior){
  const group=new T.Group(), inner=[],distant=[],sprays=[];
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
    const core=new T.IcosahedronGeometry(1,1).scale(size*.73,size*.63,size*.73);
    const p=core.attributes.position;
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j);
      v.multiplyScalar(1+.21*Math.sin(5*v.x+6*v.y+2*v.z));
      p.setXYZ(j,v.x,v.y,v.z);
    }
    const strength=.65+rng()*.4;
    const far=new T.IcosahedronGeometry(1,0).scale(size*.85,size*.52,size*.75)
    far.rotateZ(.35*Math.sin(i*8)).rotateY(-a)
    distant.push(tint(far.translate(x,y,z),strength))
    inner.push(tint(core.translate(x,y,z),strength));
    for(let j=0;j<46;j++){
      const h=(j+.5)*2/46-1,t=2.39996*j;
      v.set(Math.cos(t)*Math.sqrt(1-h*h),h,Math.sin(t)*Math.sqrt(1-h*h));
      const geo=new T.PlaneGeometry(2.46+rng()*.73,2.54+rng()*.79);
      geo.rotateZ(rng()*pi*2);
      geo.rotateX(-.46+1.53*rng());
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v));
      const f=size*(.74+rng()*.31);
      const length=Math.hypot(v.x,v.y+.63,v.z);
      for(let k=0;k<4;k++)geo.attributes.normal.setXYZ(k,v.x/length,(v.y+.63)/length,v.z/length);
      geo.translate(x+f*v.x,y+.88*f*h,z+f*v.z);
      sprays.push(tint(geo,strength*(.7+.51*rng())));
    }
  }
  const crown=new T.Mesh(mergeGeometries(inner),new T.MeshLambertMaterial({map:interior,color:0x92a37e,vertexColors:true,alphaTest:.46,alphaToCoverage:true}));
  const leaf=new T.Mesh(mergeGeometries(sprays),new T.MeshLambertMaterial({
    map:twigs,vertexColors:true,color:0x98af85,side:T.DoubleSide,alphaTest:.36,alphaToCoverage:true
  }));
  crown.castShadow=crown.receiveShadow=leaf.receiveShadow=true;
  crown.geometry.farCrown=mergeGeometries(distant)
  group.add(crown,leaf);
  return group;
}

export function plantAvenue(root,m,{box,pole,put,flush},rng){
  const bark=m.bark;
  const lime=new T.MeshStandardMaterial({color:0xc1bfb3,normalMap:bark.normalMap,
    normalScale:new T.Vector2(.26,.26),roughness:.94});
  const twigs=leaves(rng);
  const interior=foliageTexture();
  const templates=Array.from({length:4},()=>canopy(rng,twigs,interior));
  const ao=surface(128,128,ctx=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#102505bb');g.addColorStop(.52,'#10250555');g.addColorStop(1,'#10250500');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  });
  const shade=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false});
  const bush=new T.MeshLambertMaterial({color:0x486431});
  const shrubs=new T.MeshLambertMaterial({map:twigs,color:0x7c9954,side:T.DoubleSide,alphaTest:.45});
  const stem=(x,y,z,dx,h,dz,rad,mat=bark)=>{
    const dir=new T.Vector3(dx,h,dz);
    const g=new T.CylinderGeometry((h<0?.1:.49)*rad,rad,dir.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    put(mat,g,x+dx*.5,y+h*.5,z+dz*.5,false);
  };
  let count=0;
  function tree(x,z,k=1){
    const tree=templates[count++%templates.length].clone();
    tree.position.set(x,0,z);tree.scale.setScalar(k);tree.rotation.y=rng()*pi*2;
    tree.name='行道树';root.add(tree);
    const white=1.18+.075*Math.sin(z*2+x), r=.41*k-white*(.41-.175)/6.4;
    pole(lime,x,0,z,r,.41*k,white,true);
    pole(bark,x,white,z,.175*k,r,6.4*k-white,true);
    for(let j=0;j<5;j++){
      const a=rng()*.9+j*1.257, u=Math.cos(a)*k, v=Math.sin(a)*k;
      const start=(2.47+j*.38)*k, reach=1.25+rng()*.89, rise=(1.15+rng()*.92)*k;
      const x1=x+u*reach,z1=z+v*reach;
      stem(x,start,z,u*reach,rise,v*reach,.236*k);
      stem(x1,start+rise,z1,2.13*u+.57*v,2.82*k,2.13*v-.57*u,.135*k);
      stem(x1,start+rise,z1,1.63*u-1.07*v,1.99*k,1.63*v+1.07*u,.093*k);
      const length=.69+.51*rng();
      stem(x,.39,z,length*u,-.56,length*v,.19*k,lime);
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
    // Keep tall gate posts and the covered pedestrian entrances clear.
    for(const z of [400,411,422,433,444,455,466]){
      const flank=side===1 && z<430?36.2:31.5;
      tree(-1+side*(flank+rng()),z,.96+.28*rng());
    }
    for(let j=0;j<(side>0?5:7);j++)tree(side*(18+5.5*rng()),30+j*9,1.1+.29*rng());
    for(let j=0;j<4;j++)tree(side*(28+4*rng()),11+j*14,1.07+.32*rng());
    // Two rows flanking each carriageway. Leave both channels, bridge
    // approaches and the hotel forecourt open at their surveyed positions.
    for(let j=0;j<25;j++){
      const z=131+j*9.78;
      if(z>241 && z<273)continue;
      tree(-.52+(13.31+rng()*.48)*side,z,.94+.22*rng());
      if(side===-1 && z>322 && z<352)continue;
      tree(-.29+side*(27.2+rng()*.54),z+1.25,1.03+.22*rng());
    }
    for(const [a,b] of [[128,238],[278,319],[354,368]]){
      hedge(-.3+side*28.75,(a+b)/2,b-a,false,.83);
    }
    hedge(-1+side*12.31,411,10);
    hedge(-1+side*9.35,415.6,1.16,true,.69);
    hedge(side*14.5,54,27);
    hedge(side*18.7,86,8.3,true);
    for(let j=1;j<5;j++) { // Keep the stepped pool and rear path unobstructed.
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
      const start=a===130?140.87:a;
      box(m.paving,-.6+side*6.64,.12,(start+b)/2,5.22,.12,b-start);
      box(m.basalt,-.6+side*8.98,.186,(start+b)/2,.13,.025,b-start,false);
    }
  }
  box(m.ash,-.95,.21,367.11,15.43,.36,.3);
  // Connect the southern ramp to the gate paving through the grass strip.
  box(m.paving,-.58,.116,401.08,19.9,.12,12.05);
  for(const side of [-1,1]){
    box(m.basalt,-.58+side*9.67,.184,401.08,.15,.025,12.05,false);
  }
  // Hotel front garden (07:33), with a view through to the portico.
  // The s,d origin in hotel.py corresponds to (-86.87,338.36) here.
  for(const side of [-1,1]){
    const z=338.36+side*14.3;
    tree(-57.6,z+side*2.8,.84);
    hedge(-57.6,z,8,true,.87);
    hedge(-39,z,6.2,true,1.05);
    for(const [x,r] of [[-57.6,2.73],[-37.6,1.67]]){
      for(let n=0;n<3;n++){
        const radius=r*(1-n*.21);
        for(let k=0;k<5;k++){
          const a=k*2.4+n,r=k?radius*.5:0
          put(bush,new T.IcosahedronGeometry(1,0).scale(radius*.58,.52,radius*.48),x+r*Math.cos(a),.82+n*.638+Math.sin(a)*.12,z+r*Math.sin(a),false,a)
        }
        for(let j=0;j<26;j++){
          const a=2*pi*j/26;
          put(shrubs,new T.PlaneGeometry(1.88,1.45).rotateX(.28+rng()*.41),
            x+Math.sin(a)*radius,.86+n*.68,z+.87*Math.cos(a)*radius,false,a);
        }
      }
    }
  }
  // Buttress roots and irregular pale lower trunks in the two new views.
  const figs=seededRandom(8876)
  function buttress(x,z,k){
    for(let j=0;j<8;j++){
      const a=tauLocal*j/8+figs()*.48,u=Math.cos(a),v=Math.sin(a)
      const foot=.68+.49*figs(),h=1.09+.39*figs()
      const base=VRoot(x+.34*k*u,h,z+.34*k*v)
      const joint=VRoot(x+.46*k*u,.36,z+.46*k*v)
      const tip=VRoot(x+foot*k*u,.043,z+foot*k*v)
      const root=new T.TubeGeometry(new T.CatmullRomCurve3([base,joint,tip]),5,.066+.054*figs(),5)
      put(lime,root,0,0,0,false)
      stem(x+.34*k*u,h,z+.34*k*v,-.09*u,1.41+figs(),-.09*v,.075*k,bark)
    }
  }
  const VRoot=(...a)=>new T.Vector3(...a),tauLocal=2*pi
  // A deeper canopy around the fork, keeping the traffic lane and directory clear.
  for(const [x,z,h] of [[-30.5,98.8,1.12],[-36,112.13,1.38],[-30.6,113.56,1.34],[-41.4,110.5,1.56],[-48.5,106,1.17],[-38.2,118.4,1.34],[-46.3,116.35,1.32],[-36.8,89,1.26],[-41,92,1.19],[-35.3,95.2,1.22],[-34,122.1,1.23]])tree(x,z,h);
  for(const [x,z,length] of [[-38,114.5,10],[-44,110.1,5.5],[-49,107.2,5.7],[-32.2,116.2,4],[-31,96.9,5.4],[-38.3,93.8,6.1]]){
    hedge(x,z,length,true,1.06+.61*rng());
  }
  for(const t of root.children)if(t.name==='行道树'&&t.position.z>89&&t.position.z<153)buttress(t.position.x,t.position.z,t.scale.x)
  for(let j=0;j<9;j++){
   const x=-30.4-j*4.21,z=118-(j>2?j*1.93:0)
   tree(x-5.3,z+6.8,1.03+.24*figs())
   tree(x-1.72,z+12.51,.96+.25*figs())
  }
  boulevardLights(m,{box,pole,put});
  fountain(m,{box,pole,put},rng);
  flush();
  return count;
}

function boulevardLights(m,{box,pole,put}){
  const blue=new T.MeshStandardMaterial({color:0x2e4c6b,roughness:.5});
  // Distant writing is illegible. Keep the two red pennants and wave motif.
  const map=surface(128,256,c=>{
    c.fillStyle='#bc1831';c.fillRect(0,0,128,256);
    for(let i=0;i<8;i++){
      c.strokeStyle=i<3?'#ef6d50':'#edb783';c.lineWidth=2+i*.45;
      c.beginPath();c.moveTo(0,183+i*6);c.bezierCurveTo(52,142+i*7,72,227+i*4,128,157+i*9);
      c.stroke();
    }
    c.strokeStyle='#f3d2ac';c.lineWidth=3;
    c.beginPath();c.arc(64,64,22,0,2*pi);c.stroke();
    c.fillStyle='#f1ca9b';c.fillRect(29,106,70,3);c.fillRect(43,116,42,2);
  });
  const fabric=new T.MeshLambertMaterial({map,side:T.DoubleSide});
  for(const side of [-1,1]){
    for(const z of [129,158,187,216,240,275,304,322,359,370]){
      const x=side===1?26.23-.0036*(z-130):-25.9-.0015*(z-130);
      pole(m.black,x,.05,z,.16,.22,.72,true);
      pole(blue,x,.77,z,.061,.118,7.3,true);
      for(const y of [3.81,5.47])box(m.steel,x,y,z,1.98,.037,.045,false);
      for(const s of [-1,1])put(fabric,new T.PlaneGeometry(.8,1.62),x+.535*s,4.64,z,false);
      const bent=new T.QuadraticBezierCurve3(new T.Vector3(x,7.58,z),
        new T.Vector3(x-.49*side,8.34,z),new T.Vector3(x-2.36*side,8.15,z));
      put(m.steel,new T.TubeGeometry(bent,8,.054,6,false),0,0,0,false);
      box(m.black,x-2.49*side,8.15,z,.84,.119,.35,false);
      box(m.lamp,x-2.49*side,8.076,z,.72,.052,.31,false);
    }
  }
}

// Elevated bowl visible above the name wall, with water falling onto the
// stepped plinth. The base stays within the mapped pool at station 360.
function fountain(m,{box,pole,put},rng){
  const metal=new T.MeshStandardMaterial({color:0x8a7156,metalness:.57,roughness:.36});
  const water=new T.MeshStandardMaterial({color:0xc8e6ed,roughness:.23,transparent:true,opacity:.53,depthWrite:false});
  const x=-.97,z=360;
  pole(water,-86.87+17.4,.218,338.36+1.90,.024,.158,.91,false);
  for(let i=0;i<6;i++)box(i%2?m.basalt:m.ash,x,.22+i*.32,z,10.5-.87*i,.33,10.5-.87*i);
  for(let i=0;i<4;i++){
    const a=pi*(.25+i*.5),u=Math.cos(a),v=Math.sin(a);
    const dir=new T.Vector3(-u*.99,6.9,-v*.99);
    const leg=new T.CylinderGeometry(.315,.48,dir.length(),12);
    leg.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    put(metal,leg,x+1.86*u,5.38,z+1.86*v);
  }
  const profile=[[.02,8.64],[1.64,8.64],[2.44,8.91],[3.27,9.37],[3.92,9.92],
    [3.92,10.02],[3.74,10.02],[3.4,9.76],[.02,9.76]];
  put(metal,new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(u,v)),56),x,0,z);
  pole(water,x,9.76,z,3.72,3.72,.245);
  for(let i=0;i<60;i++){
    const a=2*pi*i/60, r=3.24+rng()*.57;
    const points=Array.from({length:10},(_,j)=>{
      const t=j/9,d=1.73+(r-1.73)*t;
      return new T.Vector3(x+d*Math.cos(a),8.69-7.66*t*t,z+d*Math.sin(a));
    });
    put(water,new T.TubeGeometry(new T.CatmullRomCurve3(points),10,.037+rng()*.056,5),0,0,0,false);
  }
}
