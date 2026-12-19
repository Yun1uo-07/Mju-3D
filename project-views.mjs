// Reproject the six public cube faces into standard 2:1 equirectangular
// JPEGs. The original viewer tiles are retained in _build/vr.
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const src='_build/vr',out='_build/spheres';
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
try {
 const p=await b.newPage({offline:true});
 for(const id of fs.readdirSync(src).filter(n=>/^\d+$/.test(n))){
  if(fs.existsSync(out+'/'+id+'.jpg') && fs.existsSync(out+'/'+id+'-sm.jpg'))continue;
  const tiles=fs.readdirSync(src+'/'+id).filter(f=>/^[frblud]_/.test(f));
  const n=Math.sqrt(tiles.length/6);
  if(!Number.isInteger(n)||n<2)continue;
  const files=tiles.map(f=>[f,fs.readFileSync(src+'/'+id+'/'+f,'base64')]);
  const [large,small,size]=await p.evaluate(async files=>{
   const pieces=await Promise.all(files.map(async ([name,data])=>{
     const [face,row,col]=name.split('.')[0].split('_'),image=new Image();
     image.src='data:image/jpeg;base64,'+data; await image.decode();
     return {face,x:(col-1)*512,y:(row-1)*512,image}
   }));
   const size=Math.max(...pieces.map(a=>a.x+a.image.width)),cube={};
   const c=document.createElement('canvas');c.width=c.height=size;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   for(const face of 'frblud'){
     ctx.clearRect(0,0,size,size);
     for(const t of pieces)if(t.face===face)ctx.drawImage(t.image,t.x,t.y);
     const data=ctx.getImageData(0,0,size,size).data;
     for(let k=3;k<data.length;k+=4)if(data[k]!==255)throw Error('Incomplete face '+face);
     cube[face]=data;
   }
   const W=size*4,H=size*2;
   c.width=W;c.height=H;
   const pixels=ctx.createImageData(W,H),dst=pixels.data;
   const sin=[],cos=[];
   for(let x=0;x<W;x++){
     const a=2*Math.PI*((x+.5)/W-.5);sin.push(Math.sin(a));cos.push(Math.cos(a));
   }
   let i=0;
   for(let y=0;y<H;y++){
     const v=Math.tan(Math.PI*(.5-(y+.5)/H));
     for(let x=0;x<W;x++){
       const X=sin[x],Z=cos[x],m=Math.max(Math.abs(X),Math.abs(Z),Math.abs(v));
       let u,h,f;
       if(m===Math.abs(v)){f=v>0?'u':'d';u=X;h=v>0?Z:-Z}
       else if(m===Math.abs(Z)){f=Z>0?'f':'b';u=Z>0?X:-X;h=-v}
       else{f=X>0?'r':'l';u=X>0?-Z:Z;h=-v}
       const a=Math.min(size-1,Math.max(0,(u/m+1)*size*.5-.5)),d=Math.min(size-1,Math.max(0,(h/m+1)*size*.5-.5));
       const ix=a|0,iy=d|0,j=(iy*size+ix)*4,k=ix<size-1?4:0,l=iy<size-1?size*4:0,s=a-ix,t=d-iy,r=cube[f];
       for(let q=0;q<3;q++)dst[i++]=(r[j+q]*(1-s)+r[j+k+q]*s)*(1-t)+(r[j+l+q]*(1-s)+r[j+l+k+q]*s)*t;
       dst[i++]=255;
     }
   }
   ctx.putImageData(pixels,0,0);
   const sm=document.createElement('canvas');sm.width=840;sm.height=420;
   const g=sm.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,840,420);
   return [c.toDataURL('image/jpeg',.93),sm.toDataURL('image/jpeg',.87),size];
  },files);
  for(const [suffix,content] of [['',large],['-sm',small]])fs.writeFileSync(out+'/'+id+suffix+'.jpg',Buffer.from(content.split(',')[1],'base64'));
  console.log(id,size);
 }
} finally{await b.close()}
