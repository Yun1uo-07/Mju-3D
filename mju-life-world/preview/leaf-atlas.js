import {surface,seededRandom} from './stone.js'
let atlas
// One shared cutout. Build tight overlapping clumps, with empty borders for
// mipmaps so the rectangle never becomes the silhouette of a distant tree.
export function sprayAtlas(){
  if(atlas)return atlas
  const rand=seededRandom(971)
  atlas=surface(256,256,c=>{
    const tau=Math.PI*2
    for(let i=0;i<91;i++){
      const a=i*2.39996,reach=Math.sqrt(rand())*(79+16*Math.sin(5*a)+10*Math.cos(7*a))
      const x=128+reach*Math.cos(a),y=126+reach*Math.sin(a)*.91+5*Math.sin(3*a)
      const light=142+rand()*70+(150-y)*.24
      for(let j=0;j<24;j++){
        const angle=j*2.4+a,r=Math.sqrt(rand())*21
        const f=Math.floor(light+rand()*36-14)
        c.fillStyle='rgb('+f+','+(f+8)+','+(f-9)+')'
        c.beginPath()
        c.ellipse(x+Math.cos(angle)*r,y+Math.sin(angle)*r,2.1+rand()*3,3.7+rand()*5,angle+.64,0,tau)
        c.fill()
      }
    }
  })
  atlas.anisotropy=1
  return atlas
}
