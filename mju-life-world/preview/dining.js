import * as T from 'three'
// Two depth planes behind the canteen glazing, shared by all four halls.
// Texture only. No interior walkable space or light sources along the route.
let texture
export function refectory(){
 if(texture)return texture
 const c=document.createElement('canvas');c.width=2048;c.height=1024
 const g=c.getContext('2d',{willReadFrequently:true})
 const rect=(color,...box)=>{g.fillStyle=color;g.fillRect(...box)}
 const line=(color,x,y,x1,y1,w)=>{
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.stroke()
 }
 const grad=g.createLinearGradient(0,0,0,512)
 grad.addColorStop(0,'#554f48');grad.addColorStop(.22,'#736c61');grad.addColorStop(.7,'#a68b64');grad.addColorStop(1,'#363936')
 rect(grad,0,0,2048,512)
 for(let j=0;j<4;j++){
  const ox=j*512
  rect('#373a31',ox,159,512,217)
  rect(['#a45836','#77533f','#598078','#905542'][j],ox,160,512,46)
  for(let k=0;k<5;k++){
   const t=ox+30+98*k
   rect('#c69f61',t,172,64,3);rect('#c9b080',t+5,184,43,3)
   rect('#8c8779',t-20,226,97,100)
   rect('#b6ab93',t-16,232,89,83)
   rect('#635446',t-17,288,79,27)
   rect('#c7ba9d',t-20,310,86,8)
   for(let m=0;m<3;m++)rect('#77796e',t-10+m*16,288-m*4,11,15+m*4)
  }
  rect('#513627',ox,320,512,59);rect('#ae9270',ox,319,512,8)
  for(let j=0;j<25;j++)rect('#78543a',ox+5+20*j,329,5,47)
  rect('#47483d',ox,62,512,29)
  for(let m=0;m<2;m++){
   const t=ox+54+m*258
   rect('#ffe2a9',t,49,146,7)
   rect('#fff3cf',t+5,50,135,4)
  }
  rect('#9e9082',ox,84,18,305);rect('#5f645d',ox+18,84,8,305)
  for(let k=0;k<2;k++){
   const x=ox+120+k*252
   line('#28281f',x,512,x,663,2)
   g.beginPath();g.ellipse(x,673,25,6,0,0,Math.PI*2);g.fillStyle='#ffedc2';g.fill()
   g.beginPath();g.moveTo(x-26,671);g.lineTo(x-8,649);g.lineTo(x+8,649);g.lineTo(x+26,671);g.fillStyle='#463d31';g.fill()
   const y=905+k*13
   rect('#52372a',x-75,y,150,8)
   rect('#c2a073',x-75,y-5,150,6)
   for(const s of [-1,1]){
    const u=x+s*49
    rect('#4e4d43',u,y+8,6,91)
    rect('#372a25',u-19,y+19,42,8)
    for(const i of [-1,1])line('#292a27',u+i*15,y+23,u+i*21,y+87,4)
    rect('#845438',u-21,y-20,42,32)
    rect('#573d2c',u-21,y-23,42,5)
   }
  }
 }
 texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace
 texture.wrapS=T.RepeatWrapping;texture.anisotropy=2
 return texture
}
