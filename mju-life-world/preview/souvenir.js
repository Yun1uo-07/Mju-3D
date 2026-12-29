import * as T from 'three'
import {avatar} from './characters.js'
import {surface} from './stone.js'

// Illustrated scene behind the same meshes seen in the world. Draw type after
// the 3D pass so it stays legible even when adaptive resolution is low.
function campus(c,w,h){
 const sky=c.createLinearGradient(0,0,0,h*.76)
 sky.addColorStop(0,'#80ccc9');sky.addColorStop(.65,'#fff0bf');sky.addColorStop(1,'#ffd3a0')
 c.fillStyle=sky;c.fillRect(0,0,w,h)
 const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 disk(600,373,204,'#fff3cc')
 for(let i=0;i<3;i++){
   c.fillStyle=['#a7caba','#75aba3','#438781'][i]
   c.beginPath();c.moveTo(0,h)
   for(let x=0;x<=w;x+=3)c.lineTo(x,330+i*68-100*Math.cos(x/191)+27*Math.sin(x/38+i)+21*Math.cos(x/79-2*i))
   c.lineTo(w,h);c.fill()
 }
 // Teaching wings and open clock pavilion.
 for(const x of [-45,891]){
   c.fillStyle='#f9dda3';c.fillRect(x,431,351,142)
   for(let j=0;j<3;j++)for(let k=0;k<12;k++){
     c.fillStyle='#456d68';c.fillRect(x+9+29*k,440+j*41,20,29)
   }
   c.fillStyle='#b66343';c.beginPath();c.moveTo(x-14,431);c.lineTo(x+24,396)
   c.lineTo(x+320,396);c.lineTo(x+364,431);c.fill()
 }
 c.fillStyle='#f8d397';c.fillRect(124,303,74,242)
 for(let i=0;i<5;i++){
   c.fillStyle='#fff2d4';c.fillRect(119,300+54*i,84,7)
   c.fillRect(126+16*i,261,6,40)
 }
 c.fillRect(116,257,90,8)
 disk(161,331,19,'#465d54');disk(161,331,16,'#fff1cd')
 c.fillStyle='#385f58';c.fillRect(160,318,3,15);c.fillRect(161,330,10,3)
 for(let i=0;i<48;i++){
   const x=(i*397)%1270-35,y=521+37*Math.sin(i*1.5)
   disk(x,y,45+19*Math.sin(i*23),i%3?'#266361':'#327871')
 }
 c.fillStyle='#17534d';c.fillRect(0,533,w,45)
 c.fillStyle='#a5ccb1';c.fillRect(0,577,w,h)
 for(let i=0;i<2;i++){
   c.fillStyle='#36695530';c.beginPath();c.ellipse(451+298*i,621,138,18,0,0,Math.PI*2);c.fill()
 }
}
export function groupPhoto(scene){
 const paper=new T.Mesh(new T.PlaneGeometry(5.31,3.54),new T.MeshBasicMaterial({
   map:surface(1200,800,campus),toneMapped:false
 }))
 paper.position.set(0,.978,-1);scene.add(paper)
 const group=[]
 for(const [i,id] of ['mascot','egg'].entries()){
   const actor=avatar(scene,id,true)
   group.push(actor);actor.root.visible=true
   actor.root.position.set((i-.5)*1.32,0,0)
   actor.root.rotation.y=Math.PI+(.5-i)*.42
   if(i===1)actor.root.scale.setScalar(1.34)
   actor.wave(.6,1.29,true)
   actor.animate(0,0,false,0)
 }
 const rim=new T.DirectionalLight(0xffe7b2,1.1)
 rim.position.set(-2,4,-3);scene.add(rim)
 return id=>group.forEach(actor=>actor.dress(id))
}
// A phone's dynamic screen resolution can be under 400 pixels wide.
 // Resolve a single snapshot in tiles, keeping the temporary GPU target small.
export function printCard(renderer,canvas,scene,camera){
 const {width,height}=canvas,w=width/2,h=height/2
 const target=new T.WebGLRenderTarget(w,h,{samples:Math.min(4,renderer.capabilities.maxSamples),colorSpace:T.SRGBColorSpace})
 const original=renderer.getRenderTarget()
 const pixels=new Uint8Array(w*h*4),out=new ImageData(width,height)
 try{
   for(let y=0;y<height;y+=h)for(let x=0;x<width;x+=w){
     camera.setViewOffset(width,height,x,y,w,h)
     renderer.setRenderTarget(target)
     renderer.render(scene,camera)
     renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
     for(let j=0;j<h;j++){
       const offset=4*w*(h-1-j)
       out.data.set(pixels.subarray(offset,offset+4*w),4*((y+j)*width+x))
     }
   }
 }finally{
   camera.clearViewOffset();renderer.setRenderTarget(original);target.dispose()
 }
 const c=canvas.getContext('2d')
 c.putImageData(out,0,0)
 c.textAlign='center'
 const label=(text,x,y,font,color)=>{c.font=font;c.fillStyle=color;c.fillText(text,x,y)}
 label('M I N J I A N G    /    C A M P U S    C L U B',600,67,'bold 21px Arial','#1b4944')
 label('闽 大 同 游',600,147,'bold 68px "Microsoft YaHei", sans-serif','#113e3b')
 c.fillStyle='#fff6dc';c.fillRect(0,672,1200,128)
 for(const [i,name] of ['致强田径场','芙蓉广场','新图书馆'].entries()){
   const x=225+375*i
   label(['01   /   飞跃印','02   /   奶黄印','03   /   博学印'][i],x,726,'bold 23px "Microsoft YaHei",sans-serif','#a45634')
   label(name,x,768,'bold 30px "Microsoft YaHei",sans-serif','#154e48')
 }
 c.strokeStyle='#fff6dc';c.lineWidth=22;c.strokeRect(0,0,1200,800)
}
