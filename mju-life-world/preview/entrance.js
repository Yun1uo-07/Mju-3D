import * as T from 'three';
import {surface} from './stone.js';

const pi=Math.PI;
const paint=color=>new T.MeshStandardMaterial({color,roughness:.68});

// Walk footage 00:07–00:11 and 07:39–07:52. Distances use the local avenue
// frame, with the existing road edges and the name wall as fixed references.
export function gateApproach(m,{box,put,pole,flush}){
  const red=paint(0xba1821), frame=paint(0x474d50);
  const cx=-1;
  // A staggered group of square and round gate posts on the east lawn.
  box(m.turf,30.5,.065,416,11.6,.16,26);
  box(m.basalt,32.9,1.64,416,1,3.28,17.2);
  for(let i=0;i<6;i++){
    const z=406.4+3.44*i, x=26.8+.96*i;
    const h=10.2+i*.94;
    box(m.ash,x,.55,z,1.87,1.1,1.93);
    if(i<4){
      box(m.ash,x,h/2+.8,z,1.25,h,1.38);
      box(m.pearl,x-.63,h/2+.88,z,.026,h-.36,.96,false);
    }else pole(m.ash,x,.78,z,.74,.74,h,true);
    for(let j=2;j<h;j+=1.65){
      if(i<4)box(m.basalt,x,j,z,1.28,.021,1.392,false);
      else pole(m.basalt,x,j,z,.745,.745,.023);
    }
  }

  // Centre panels of the sliding gate are parked either side of a clear gap.
  for(const side of [-1,1]){
    const z=451.14;
    for(let i=0;i<12;i++){
      const u=cx+side*(6.65+i*.5);
      box(frame,u,1.065,z,.05,1.56,.069,true);
      put(frame,new T.CylinderGeometry(.111,.111,.09,8).rotateX(pi/2),u,.28,z,false);
      box(m.steel,u,1.85,z,.117,.056,.095,false);
      if(!i)continue;
      for(const s of [-1,1]){
        const bar=new T.BoxGeometry(.044,1.02,.04).rotateZ(s*Math.atan2(.50,.89));
        put(frame,bar,u-.25*side,1.064,z+s*.058,false);
      }
    }
    box(frame,cx+side*6.5,.99,z,.32,1.61,.45,true);
    box(red,cx+side*6.5,1.59,z+.235,.24,.12,.03,false);
    // Light granite spheres with segmented reflective tape and stepped feet.
    for(let j=0;j<6;j++){
      const x=cx+side*(1.25+j*2.22);
      pole(m.ash,x,.172,456.9,.39,.415,.078,true);
      pole(m.ash,x,.25,456.9,.267,.36,.125,true);
      put(m.ash,new T.SphereGeometry(.376,20,14),x,.681,456.9);
      pole(m.pearl,x,.637,456.9,.378,.378,.088);
      for(let k=0;k<8;k++){
        const tape=new T.CylinderGeometry(.38,.38,.081,4,1,true,k*pi/4,.57);
        put(red,tape,x,.681,456.9,false);
      }
    }
  }

  // Covered pedestrian lanes outside the vehicle paths.
  const awning=paint(0x245044);
  awning.side=T.DoubleSide;
  for(const x of [-27.6,26.55]){
    box(m.path,x,.056,450,3.68,.18,17);
    const roof=new T.CylinderGeometry(1.75,1.75,12,18,1,true,-pi/2,pi)
      .rotateX(-pi/2).scale(1,.39,1);
    put(awning,roof,x,2.89,450,false);
    for(const s of [-1,1]){
      const u=x+s*1.73;
      box(awning,u,2.725,450,.054,.35,12,false);
      for(let j=0;j<=5;j++){
        const z=444+2.4*j;
        pole(m.steel,u,.143,z,.042,.05,2.75,true);
        put(m.steel,new T.BoxGeometry(.056,.94,.056).rotateZ(.7*s),u-s*.3,2.53,z,false);
        if(s>0)box(m.steel,x,2.85,z,3.47,.064,.063,false);
      }
    }
    for(const dx of [-1.25,0,1.25]){
      box(m.steel,x+dx,.7,449,.28,1.12,1.44);
      box(m.black,x+dx,1.27,449,.29,.054,1.45,false);
      box(m.glass,x+dx,1.421,448.66,.24,.25,.097,false);
    }
  }

  // The east bridge approach has a blue direction sign and a speed disc.
  const blue=paint(0x195187);
  pole(m.pearl,25.32,.07,396,.068,.115,5.42,true);
  box(m.steel,24.22,5.29,396,2.3,.079,.087,false);
  const speed=surface(256,256,c=>{
    c.fillStyle='#fffdf6';c.fillRect(0,0,256,256);
    c.strokeStyle='#be181e';c.lineWidth=26;
    c.beginPath();c.arc(128,128,112,0,2*pi);c.stroke();
    c.fillStyle='#172326';c.font='bold 134px Arial';c.textAlign='center';c.fillText('20',128,174);
  });
  const disc=new T.CylinderGeometry(.44,.44,.074,36).rotateX(pi/2);
  put(m.steel,disc.clone(),23.2,5.28,396,false);
  put(new T.MeshStandardMaterial({map:speed}),new T.CircleGeometry(.44,36),23.2,5.28,396.042,false);
  put(blue,disc,24.17,5.28,396,false);
  box(m.pearl,24.17,5.22,396.04,.098,.4,.015,false);
  put(m.pearl,new T.ConeGeometry(.155,.23,3),24.17,5.49,396.04,false);
  flush();
}

// The LED screen stands on its own supports east of the flag platform.
// Its face is dark in both passes. No unverified slogans or video textures.
export function plazaDisplay(m,{box,pole,flush}){
  const x=20.1,z=77.2;
  const off=paint(0x202b33);
  box(m.ash,x,.26,z,8.7,.52,2.15);
  for(const dx of [-2.94,2.94]){
    pole(m.ash,x+dx,.51,z,.34,.44,3.62,true);
    pole(m.basalt,x+dx,.52,z,.53,.55,.41);
  }
  box(m.steel,x,6.1,z,11.8,6.86,.75);
  box(off,x,6.1,z+.383,11.38,6.43,.085,false);
  for(let i=-6;i<=6;i++)box(m.black,x+i*.86,6.1,z-.406,.065,6.36,.083,false);
  for(const y of [3.04,5.98,9.15])box(m.black,x,y,z-.46,11.46,.078,.139,false);
  flush();
}
