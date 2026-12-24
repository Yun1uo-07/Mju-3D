import * as T from 'three';

// Two storeys x four rooms. Painted recesses are on the inner wall;
// the projecting concrete galleries, dividers and rails are geometry.
export function housingMaterial(name,aniso) {
  const corridor=name==='hall_doors', balcony=name==='hall_glass';
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function grad(x,y,w,h,top,bottom){
    const g=c.createLinearGradient(x,y,x,y+h);
    g.addColorStop(0,top);g.addColorStop(1,bottom);rect(g,x,y,w,h);
  }
  for(let i=0;i<8;i++){
    c.save();c.translate(i%4*256,Math.floor(i/4)*256);
    grad(0,0,256,256,corridor?'#988c72':balcony?'#817c70':'#c7b894',corridor?'#e6daba':'#dfd3b4');
    for(let y=0;y<256;y+=6)rect('#2d24210c',0,y,256,1);
    for(let y=0;y<256;y+=48)rect('#30251120',0,y,256,1);
    if(corridor){
      rect('#433d31',55,47,84,206);rect(i%3?'#9d9482':'#807e74',59,51,76,197);
      rect('#464f50',63,55,68,33);rect('#575748',96,54,3,33);
      rect('#3a595e',147,55,39,30);rect('#323937',19,60,21,19);
      rect('#304959',149,112,27,12);rect('#f1ecd4',154,117,15,2);
      rect('#dfd5bc',120,154,13,5);rect('#4d4d3d',55,151,5,16);
      rect('#4b4b414f',0,225,256,31);
      rect('#57452777',0,13,256,5);rect('#d1af65',0,12,256,3);
    } else {
      const x0=balcony?37:54, n=balcony?4:3;
      for(let j=0;j<n;j++){
        const x=x0+j*45,y=41,h=balcony&&j<2?200:142;
        rect('#565346',x-4,y-6,52,h+12);
        rect('#d1d5cb',x-2,y-3,48,h+6);
        grad(x,y,42,h,i%3?'#204052':'#2b4450',i%2?'#85999a':'#63808a');
        rect('#d6d4c7',x,y+32,42,3);
        if((i*3+j*2)%7<3){
          const w=11+((i+j)%3)*12;
          rect(i%3?'#b1beb9bb':'#92a7acb8',x,y+36,w,h-36);
          for(let k=2;k<w;k+=5)rect('#193a4625',x+k,y+36,2,h-36);
        }
        rect('#050c2145',x,y,5,h);rect('#050c212d',x,y,42,8);
      }
      if(balcony){
        rect('#36464b',164,179,66,46);rect('#b0b3a9',164,177,64,38);
        c.fillStyle='#545c5b';c.beginPath();c.arc(184,196,14,0,7);c.fill();
        for(let j=0;j<9;j++)rect('#b6b8b4',170,183+3*j,30,1);
      }else{
        rect('#eee9d5',43,189,159,5);rect('#594f4250',43,194,159,6);
      }
    }
    grad(0,0,256,43,'#211e1e65','#211e1e00');
    rect('#25160715',0,0,9,256);c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=aniso;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({name,map,roughness:corridor?.84:.58});
}
