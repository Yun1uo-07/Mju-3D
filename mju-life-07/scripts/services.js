import * as T from 'three'
// A small atlas of public office interiors, seen through a continuous band
// of frosted film. Ground-floor units do not reuse any bedroom textures.
export function offices({shells,kits}){
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024
 const g=canvas.getContext('2d')
 const fill=(color,...box)=>{g.fillStyle=color;g.fillRect(...box)}
 for(let i=0;i<8;i++){
  g.save();g.translate((i%4)*512,Math.floor(i/4)*512)
  g.beginPath();g.rect(0,0,512,512);g.clip()
  const sky=g.createLinearGradient(0,0,0,512)
  sky.addColorStop(0,'#364650');sky.addColorStop(.33,'#7a9399');sky.addColorStop(1,'#3b5358')
  fill(sky,0,0,512,512)
  fill('#37515c',24,105,464,366)
  fill('#526a70',42,126,422,330)
  for(let k=0;k<3;k++){
   const t=34+173*k
   fill('#a9bfbd',t,82,105,6);fill('#c6d0c7',t+2,83,100,2)
  }
  g.save()
  if(i%2){g.translate(512,0);g.scale(-1,1)}
  // Low bookcase, binders, monitor, table and chair.
  fill('#334651',47,184,140,254);fill('#475b62',52,189,130,246)
  for(let k=0;k<3;k++){
   fill('#31434a',55,192+k*78,123,74)
   for(let j=0;j<8;j++){
    const x=60+j*14,y=205+k*78+Math.sin(j*7+i*43)*6
    fill(['#8f9c91','#537281','#5d7a89','#758d90'][(k*5+j+i)%4],x,y,12,264+k*78-y)
    fill('#adc0bd',x+1,y+5,9,8)
   }
  }
  fill('#2a383b',188,374,250,12);fill('#394446',194,386,239,60)
  fill('#283c47',228+i*4,260,117,81);fill('#566971',230+i*4,261,113,3)
  fill('#283c47',278+i*4,335,15,42)
  fill('#324449',323,308,87,114);fill('#374a50',329,310,76,70)
  if(i%3){
   fill('#9c846c',385,347,42,26)
   g.fillStyle='#354f41'
   for(let k=-3;k<=3;k++){
    g.beginPath();g.ellipse(404+k*10,336-Math.cos(k)*12,6,23,.45*k,0,Math.PI*2);g.fill()
   }
  }
  g.restore()
  fill('#8badc233',0,0,512,512)
  for(let k=0;k<4;k++){
   const yMax=[122,200,269,405,161,239,142,354][i]
   for(let y=49;y<yMax+9*Math.sin(i*k);y+=10){
    fill('#8e9e9d',128*k,y,126,7);fill('#b6c3bd',128*k,y,126,2)
   }
   fill('#c6d6d328',k*128,0,13,512)
  }
  // Etched glass, gasket, high transom, anodized sliding frame.
  for(const y of [348,359,434])fill('#bed4ce9c',0,y,512,y===359?67:4)
  for(const y of [11,120,489]){
   fill('#222f30',0,y-4,512,19);fill('#959e97',0,y,512,10);fill('#c6ccc4',0,y,512,2)
  }
  for(const x of [10,129,255,383,494]){
   fill('#192f32',x-4,0,17,512);fill('#939e9d',x,0,9,512);fill('#c5c8be',x,0,2,512)
  }
  for(const x of [246,269])fill('#c2c3b8',x,271,4,53)
  const grad=g.createLinearGradient(0,0,0,146)
  grad.addColorStop(0,'#0c1c27ac');grad.addColorStop(1,'#18263900');fill(grad,0,0,512,146)
  g.restore()
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const glass=new T.MeshStandardMaterial({map,roughness:.27,metalness:.11});glass.name='Service_Glass'
 const masonry=new T.MeshStandardMaterial({vertexColors:true,roughness:.81});masonry.name='Service_Stone'
 const scene=new T.Scene(),stations={}
 const palette=['#dfd4bf','#e3cfab','#d8d5cb','#e5d9c5','#dbdbd5','#decfb9','#dfc793']
 const styles=['lide','yuying','xinghe','bolan','qiushi','mingda','new']
 for(const [mid,walls]of Object.entries(shells)){
  const q=kits[mid],idx=styles.indexOf(q.typ),base=idx===6?1.77:.42
  const H=(q.h-base)/q.levels, [x,y,u,v]=q.door, n=Number(mid)
  const stats=stations[mid]={building:q.name,wings:walls.length,windows:0,skipped:0}
  const A=[],B=[],C=[],I=[],V=[],N=[],UV=[],J=[]
  for(const {a,b,bays,material} of walls){
   const w=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/w,uz=(b[1]-a[1])/w
   const point=(s,h,d)=>[a[0]+ux*s-uz*d,base+h,a[1]+uz*s+ux*d]
   const step=w/bays, narrow=material==='hall_window'&&bays===1
   const front=narrow?.153:.072
   const orient=(tx,ty,tz)=>[ux*tx-uz*tz,ty,uz*tx+ux*tz]
   const face=(tint,pts,normal)=>{
    const c=new T.Color(tint),k=A.length/3
    for(const p of pts){A.push(...point(...p));B.push(...orient(...normal));C.push(c.r,c.g,c.b)}
    I.push(k,k+1,k+2,k,k+2,k+3)
   }
   // One-sided returns have physical depth. No concealed rear faces.
   function bar(tint,l,r,bot,top,d,thick=0){
    const z=front+d
    face(tint,[[l,bot,z],[r,bot,z],[r,top,z],[l,top,z]],[0,0,1])
    if(!thick)return
    const t=z-thick
    face(tint,[[l,top,z],[r,top,z],[r,top,t],[l,top,t]],[0,1,0])
    face('#736d61',[[l,bot,t],[r,bot,t],[r,bot,z],[l,bot,z]],[0,-1,0])
    for(const [p,h]of [[l,-1],[r,1]]){
     const [z0,z1]=h>0?[z,t]:[t,z]
     face(tint,[[p,bot,z0],[p,bot,z1],[p,top,z1],[p,top,z0]],[h,0,0])
    }
   }
   const xdoor=(x-a[0])*ux+(-y-a[1])*uz
   const setback=(x-a[0])*(-uz)+(-y-a[1])*ux
   const parallel=Math.abs(ux*u-uz*v)>.93
   const door=parallel&&Math.abs(setback)<.86
   for(let j=0;j<bays;j++){
    let l=j*step+.143,r=(j+1)*step-.143
    if(door){
     const safe=idx===6?5.54:2.7
     if(l<xdoor&&r>xdoor){stats.skipped++;continue}
     if(r<=xdoor)r=Math.min(r,xdoor-safe)
     if(l>=xdoor)l=Math.max(l,xdoor+safe)
    }
    if(r-l<1.46){stats.skipped++;continue}
    const midX=(l+r)/2, half=Math.min(1.41,(r-l)*(.338+.022*(idx%3)))
    const h=.733+.045*(idx%3),top=H-.43
    const tone=palette[idx]
    const L=midX-half,R=midX+half
    bar('#9d978b',l,r,.036,.274,.058,.07)
    bar(tone,l,r,.274,h-.104,.023)
    bar('#948c7f',L-.09,R+.09,h-.11,h-.026,.158,.186)
    bar('#d2cdbd',L-.06,R+.06,h-.026,h,.146)
    bar('#5c6361',L-.034,R+.034,h,top,.027)
    bar('#e2dbcc',L-.097,R+.097,top,top+.078,.13,.139)
    for(const t of [L,R])bar('#c5c4b9',t-.032,t+.032,h,top,.089,.079)
    bar('#b2b4aa',midX-.024,midX+.024,h,top,.073)
    const key=(stats.windows*5+n)%8
    const col=key%4,row=1-Math.floor(key/4),k=V.length/3
    for(const [s,ty,i0,i1]of [[L,h,0,0],[R,h,1,0],[R,top,1,1],[L,top,0,1]]){
     V.push(...point(s,ty,front+.042));N.push(-uz,0,ux)
     UV.push((col+.009+i0*.982)/4,(row+.009+i1*.982)/2)
    }
    J.push(k,k+1,k+2,k,k+2,k+3);stats.windows++
   }
  }
  const group=new T.Group();group.name='D'+mid+'_Service';scene.add(group)
  for(const [pts,norms,tri,mat,attr,values,size]of [[A,B,I,masonry,'color',C,3],[V,N,J,glass,'uv',UV,2]]){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3))
   geo.setAttribute(attr,new T.Float32BufferAttribute(values,size))
   geo.setIndex(tri)
   const o=new T.Mesh(geo,mat);o.name=group.name+'_'+attr;group.add(o)
  }
 }
 return {scene,stations}
}
