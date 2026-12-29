import * as T from 'three'
import {weatherAt} from './outings-rules.js'
import {inShop} from './market.js'

// Shared automatic forecast, optional personal override. A single line batch
// in a wrapping camera-centred volume keeps the cost independent of map size.
export function forecast(scene,walker,camera,light,clock){
 const modes=['auto','sun','cloud','rain'],names={sun:'晴',cloud:'多云',rain:'小雨'}
 let index=0,intensity=0,rain,covered=false,check=0
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 function drizzle(){
   const count=matchMedia('(pointer:coarse)').matches?520:980
   const xyz=new Float32Array(count*6)
   for(let n=0;n<xyz.length;n+=6){
     xyz[n]=Math.random()*24;xyz[n+1]=Math.random()*12;xyz[n+2]=Math.random()*24
     xyz[n+3]=xyz[n];xyz[n+4]=xyz[n+1];xyz[n+5]=xyz[n+2]
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(xyz,3))
   const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{elapsed:{value:0},opacity:{value:0}},
    vertexShader:`uniform float elapsed;varying float fade;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        vec3 drop=mod(position+vec3(elapsed*1.5,-elapsed*10.,0.)-cameraPosition,vec3(24.,12.,24.))-vec3(12.,5.,12.);
        if(gl_VertexID%2==1)drop+=vec3(-.033,.21,0.);
        vec4 v=viewMatrix*vec4(cameraPosition+drop,1.);
        fade=smoothstep(.6,2.,-v.z)*(1.-smoothstep(7.,12.,length(drop)))*smoothstep(-4.7,-2.2,drop.y);
        gl_Position=projectionMatrix*v;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`uniform float opacity; varying float fade;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor=vec4(.79,.88,.95,opacity*fade);
      }`
   })
   const obj=new T.LineSegments(geo,mat)
   obj.frustumCulled=false;obj.name='校园阵雨';scene.add(obj)
   return obj
 }
 const kind=()=>index?modes[index]:weatherAt(clock)
 function tick(now,dt){
   const name=kind(),over=name==='rain'?1:name==='cloud'?.61:0
   intensity=T.MathUtils.damp(intensity,over,1.7,dt)
   if(Math.abs(over-intensity)<.001)intensity=over
   light.overcast(intensity)
   if(!walker.active||name!=='rain'||still.matches){
     if(rain)rain.visible=false
     return
   }
   if(now>=check){
     check=now+185
     covered=walker.sheltered()
   }
   const outside=!(covered||walker.room||inShop(walker.position)||walker.bus!=null&&walker.first)
   if(outside&&!rain)rain=drizzle()
   if(!rain)return
   rain.visible=outside
   rain.material.uniforms.elapsed.value=(now*.001)%480
   rain.material.uniforms.opacity.value=.47*intensity
 }
 return {tick,get current(){return kind()},get manual(){return index!==0},get label(){return (index?'':'自动 · ')+names[kind()]},get active(){return !!rain?.visible},
   next(){index=(index+1)%modes.length;check=0;return this.label}}
}
