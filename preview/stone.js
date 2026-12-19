import * as T from 'three';

export function seededRandom(seed) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
export function surface(w,h,paint) {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  return tex;
}

// Tileable aggregate, with multiple grain scales and individual dark mica grains.
function aggregate(rgb,contrast,slabs=false) {
  return surface(512,512,(ctx,w,h)=>{
    const rng=seededRandom(1961);
    const img=ctx.createImageData(w,h), pixels=img.data;
    const field=new Float32Array(w*h);
    for(const [n,strength] of [[4,9],[16,7],[64,9],[128,15],[256,25]]){
      const v=Float32Array.from({length:n*n},()=>rng()*2-1);
      for(let y=0;y<h;y++) {
        const fy=y*n/h, iy=Math.floor(fy), dy=fy-iy;
        const a=iy*n,b=(iy+1)%n*n;
        for(let x=0;x<w;x++){
          const fx=x*n/w, i=Math.floor(fx), j=(i+1)%n, dx=fx-i;
          field[y*w+x]+=strength*((1-dy)*(v[a+i]*(1-dx)+v[a+j]*dx)+dy*(v[b+i]*(1-dx)+v[b+j]*dx));
        }
      }
    }
    for(let i=0;i<w*h;i++){
      const f=contrast*(field[i]+(rng()-0.53)*55-(rng()<0.08?64:0));
      for(let k=0;k<3;k++)pixels[i*4+k]=rgb[k]+f+(rng()-0.5)*8;
      pixels[4*i+3]=255;
    }
    ctx.putImageData(img,0,0);
    if(slabs)for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=256){
      ctx.fillStyle='rgba(42,32,24,'+(rng()*0.09)+')';ctx.fillRect(x,y,256,128);
      ctx.strokeStyle='#392e245d';ctx.strokeRect(x+.5,y+.5,256,128);
      ctx.strokeStyle='#ffffff57';ctx.strokeRect(x+1.5,y+1.5,254,126);
    }
  });
}

export function palette() {
  const granite=(color,strength,period,slabs=false)=>{
    const map=aggregate(color,strength,slabs);
    const m=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.042,roughness:.84});
    m.userData.meters=period;
    return m;
  };
  return {
    ash:granite([192,186,176],.58,1.4),
    pearl:granite([220,216,209],.43,1.35),
    boulder:granite([177,152,126],1.32,1.6),
    basalt:granite([80,81,80],.66,1.6),
    umber:granite([124,76,60],.7,1.55),
    paving:granite([187,180,168],.46,2.4,true),
    path:granite([149,140,128],.58,2.1,true),
    rose:granite([154,76,61],.51,2,true),
    turf:granite([122,152,65],.87,3.4),
    steel:new T.MeshStandardMaterial({color:0x9fa6a7,metalness:.32,roughness:.34}),
    black:new T.MeshStandardMaterial({color:0x374248,metalness:.28,roughness:.57}),
    glass:new T.MeshStandardMaterial({color:0x365768,roughness:.19,metalness:.24}),
    lamp:new T.MeshStandardMaterial({color:0xfff4cd,emissive:0xffc175,emissiveIntensity:.12}),
  };
}

// Project each stone face independently in metres to keep the grain scale constant.
export function stoneUV(geo,period) {
  const {position:p,normal:n,uv}=geo.attributes;
  for(let i=0;i<p.count;i++){
    const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),d=Math.abs(n.getZ(i));
    uv.setXY(i,(a>d && a>b?p.getZ(i):p.getX(i))/period,
      (b>Math.max(a,d)?p.getZ(i):p.getY(i))/period);
  }
}

// Painted grooves. Each glyph receives a dark upper lip and a pale lower bevel.
export function inscription(lines,width,height,color='#a71211',font='STXingkai, STFangsong, KaiTi, serif') {
  const map=surface(width,height,ctx=>{
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const [text,x,y,px,spacing] of lines) {
      ctx.font=px+'px '+font;
      for(let i=0;i<text.length;i++){
        const u=x+(i-(text.length-1)/2)*spacing;
        const r=Math.max(1,px/95);
        ctx.lineJoin='round';ctx.lineWidth=px*.027;
        for(const [dx,dy,paint] of [[r,r,'#ffe5ba'],[-r,-r,'#541e18'],[0,0,color]]){
          ctx.fillStyle=ctx.strokeStyle=paint;
          ctx.strokeText(text[i],u+dx,y+dy);ctx.fillText(text[i],u+dx,y+dy);
        }
      }
    }
  });
  return new T.MeshStandardMaterial({map,roughness:.7,alphaTest:.31,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.08});
}
