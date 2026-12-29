import stations from './stations.json';
import * as T from 'three';

const presets = {
  day:    {sky:0x3a74b6, horizon:0xdde9f2, light:0xfff3de, sun:[0.48,0.82,0.46], power:3.16, ambient:1.04, exposure:1.01, glow:0},
  sunset: {sky:0x4b63a3, horizon:0xffbe82, light:0xffa04a, sun:[-0.88,0.25,0.40], power:3.85, ambient:1.12, exposure:1.04, glow:0.54},
  night:  {sky:0x081028, horizon:0x1e2e4a, light:0x95b8f2, sun:[0.3,0.66,-0.83], power:0.68, ambient:0.58, exposure:1.04, glow:1.55},
};

export function lightCampus(scene, renderer, handles, meta) {
  const skyMat=new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{overcast:{value:0},sky:{value:new T.Color()}, horizon:{value:new T.Color()}, sun:{value:new T.Vector3()}},
    vertexShader:`
      varying vec3 v;
      void main() {
        v=position;
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec3 v;
      uniform vec3 sky,horizon,sun;
      uniform float overcast;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      float fbm(vec2 p) {
        float a=0., w=.52;
        mat2 rot=mat2(.8,-.6,.6,.8);
        for(int i=0;i<5;i++){
          a+=noise(p)*w;
          p=rot*p*2.04+vec2(17.3,9.2);
          w*=.5;
        }
        return a;
      }
      void main(){
        vec3 d=normalize(v);
        float y=max(.0,d.y);
        // Physically inspired Rayleigh + Mie sky gradient.
        float rayleigh=pow(1.-y,2.35);
        vec3 c=mix(sky,horizon,smoothstep(0.,1.,rayleigh*.88+.08));
        // Subtle atmospheric haze band right at the horizon.
        float haze=exp(-y*11.5);
        c=mix(c,horizon*vec3(1.03,1.02,.99),haze*.58);
        // Sun Mie halo and crisp solar disc.
        float s=max(dot(d,sun),0.);
        float mie=pow(s,8.)*.16+pow(s,48.)*.34+2.6*pow(s,1600.);
        vec3 sunTint=mix(vec3(1.,.96,.88),horizon*1.25,.35);
        c+=sunTint*mie*(1.-overcast);
        // Two-layer volumetric-shaded clouds with sunlit silver rims & cool undersides.
        vec2 p=d.xz/(y+.13)*vec2(1.25,1.85);
        float dens=fbm(p);
        float densSun=fbm(p+sun.xz*.18);
        float cloudMask=smoothstep(.47,.74,dens)*smoothstep(.02,.20,y);
        float lit=clamp((dens-densSun)*2.4+.62,0.,1.);
        vec3 cloudDark=mix(sky*.68,horizon*.82,.65);
        vec3 cloudBright=mix(horizon*1.12,vec3(1.06,1.04,1.0),.55)+sunTint*pow(s,12.)*.35;
        vec3 cloudCol=mix(cloudDark,cloudBright,lit);
        c=mix(c,cloudCol,cloudMask*.84);
        // High wispy cirrus streaks.
        float cirrus=smoothstep(.61,.84,fbm(d.xz/(y+.22)*vec2(3.6,1.1)))*smoothstep(.08,.35,y);
        c=mix(c,cloudBright*.98,cirrus*.28);
        vec3 grey=mix(horizon,vec3(dot(horizon,vec3(.3,.59,.11))),.58);
        c=mix(c,grey*(.45+.37*dens),overcast*.87);
        // Micro-dither eliminates 8-bit sky banding.
        c+=(hash(gl_FragCoord.xy)-.5)/255.;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky=new T.Mesh(new T.SphereGeometry(2550,36,20),skyMat);
  sky.frustumCulled=false;
  sky.renderOrder=5;
  const hemi=new T.HemisphereLight();
  const sun=new T.DirectionalLight();
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches||innerWidth<700?1024:1536);
  sun.shadow.radius=2.4;
  Object.assign(sun.shadow.camera,{near:5,far:2950});
  sun.shadow.bias=-0.00024;
  sun.shadow.normalBias=0.1;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.add(sky,hemi,sun,sun.target);
  // Night fixtures near the player. Re-use a finite set of lights for all stops.
  const glow=new T.PointLight(0xffcc88,0,22,2),fixture=new T.Vector3();
  scene.add(glow);
  const entrances=[[-264.33,4.3,-798.4],[-174,4.6,-751],[322,4.1,225],[4,4.3,31],[576,3.7,845.8],[380,3.2,574]].map(p=>new T.Vector3(...p));
  for(const [id,{door:[x,y,u,v]}] of Object.entries(meta.quarters)){
    if(id==='04056'||id==='04047')continue
    entrances.push(new T.Vector3(x+v*2.24,2.78,-y+u*2.24))
  }
  // Reuse the closest entrance light for the photographed porches.
  for(const id of ['pic201','pic216','pic225','pic226','pic227','pic222','pic234','pic239','pic231','pic221','pic115_0','pic115_1']){
    const {spawn,pin}=stations[id]
    const p=new T.Vector3(...pin).lerp(new T.Vector3(...spawn),.29)
    p.y=3.84;entrances.push(p)
  }
  const lobbyLight=new T.PointLight(0xffefd7,0,9,2);
  scene.add(lobbyLight);
  const hallLamps=Object.entries(meta.lobbies).map(([id,h])=>{
   const [x,y,u,v]=meta.quarters[id].door;
   return new T.Vector3(x-v*(h.gate-.73),h.threshold+h.ceiling-.84,-y-u*(h.gate-.73))
  })
  scene.fog=new T.FogExp2(0xd8e8f6,0.00071);
  const dir=skyMat.uniforms.sun.value;
  let span=0, last=new T.Vector3(), preset;
  function set(name) {
    preset=name;
    scene.environmentIntensity=name==='day'?.58:name==='sunset'?.34:.075;
    const v=presets[name];
    skyMat.uniforms.sky.value.setHex(v.sky);
    skyMat.uniforms.horizon.value.setHex(v.horizon);
    dir.set(...v.sun).normalize();
    sun.intensity=v.power; sun.color.setHex(v.light);
    hemi.intensity=v.ambient+(name==='night'?.12:name==='sunset'?.52:.86);
    hemi.color.setHex(name==='night'?0x9eb9ef:0xd4e7ff);
    hemi.groundColor.setHex(name==='day'?0xb1afa1:0x756174);
    scene.fog.color.setHex(v.horizon);
    renderer.toneMappingExposure=v.exposure;
    handles.facadeMats.forEach(m=>m.emissiveIntensity=v.glow);
    handles.lampGlowMats.forEach(m=>m.emissiveIntensity=0.18+3*v.glow);
    handles.fieldLight.value=v.glow*.72;
    handles.ceilingLightMats.forEach(m=>m.emissiveIntensity=0.55+v.glow);
    handles.glassMats.forEach(m=>{m.emissive.setHex(0xffbd74);m.emissiveIntensity=v.glow*0.42});
    span=0;
  }
  function overcast(amount){
    skyMat.uniforms.overcast.value=amount
    sun.intensity=presets[preset].power*(1-.63*amount)
  }
  function update(camera,focus,walking) {
    sky.position.copy(camera.position);
    glow.intensity=0;lobbyLight.intensity=0;
    if(walking){
      for(const p of hallLamps){
       const d=focus.distanceTo(p)
       if(d<11){lobbyLight.position.copy(p);lobbyLight.intensity=(preset==='day'?10.6:14.4)*(1-T.MathUtils.smoothstep(d,6,11));break}
      }
    }
    if(preset==='night'&&walking){
      let d=26;
      for(const p of entrances)if(p.distanceTo(focus)<d){d=p.distanceTo(focus);fixture.copy(p)}
      if(d<26){glow.position.copy(fixture);glow.intensity=61*(1-T.MathUtils.smoothstep(d,14,26))}
      // Match the lit vestibule under the floor slab without allocating additional lights.
      const u=.829038*focus.x-.559193*focus.z, v=-.559193*focus.x-.829038*focus.z
      if(v>31&&v<64&&u>-41&&u<21){
        const side=u< -10.5?-1:1
        const back=side===1?7.16:-28.13
        glow.position.set(.829038*back-.559193*47.75,3.86,-.559193*back-.829038*47.75)
        glow.color.setHex(0xfff2de)
        glow.intensity=112
        lobbyLight.position.set(-35.4,5.78,-33.66);lobbyLight.intensity=98
      }else glow.color.setHex(0xffcc88)
    }
    if(walking&&Math.abs(focus.x-344.65)<6&&Math.abs(focus.z-314.12)<4&&focus.y<3.39){
      lobbyLight.position.set(345.89,3.06,314.14);lobbyLight.intensity=22
    }
    scene.fog.density=(preset==='day'?0.00145:0.0022) * (1+skyMat.uniforms.overcast.value*1.85) * T.MathUtils.clamp(88/(camera.position.y+85),0.09,1.02);
    const range=camera.position.distanceTo(focus);
    const radius=walking?44:range<100?84:range<255?175:range<520?430:range<890?770:1250;
    if (span===radius && last.distanceTo(focus)<span*0.18) return;
    span=radius;last.copy(focus);
    sun.shadow.bias=radius<=112?-.000018:-.00012;
    sun.shadow.normalBias=radius<=112?.024:.1;
    const size=radius*2/sun.shadow.mapSize.width;
    sun.target.position.set(Math.round(focus.x/size)*size,0,Math.round(focus.z/size)*size);
    sun.position.copy(sun.target.position).addScaledVector(dir,1450);
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate=true;
  }
  return {set,update,overcast,dir,get sunColor(){return sun.color},get sunset(){return preset==='sunset'},get night(){return preset==='night'},get daylight(){return preset!=='night' && sun.castShadow},shadow(value) {
    renderer.shadowMap.enabled=sun.castShadow=value;
    renderer.shadowMap.needsUpdate=true;
  }};
}
