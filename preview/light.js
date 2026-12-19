import * as T from 'three';

const presets = {
  day:    {sky:0x559ee3, horizon:0xd6edfa, light:0xfff0d9, sun:[0.48,0.86,0.42], power:2.79, ambient:1.32, exposure:1.01, glow:0},
  sunset: {sky:0x798eca, horizon:0xffcea1, light:0xffab5f, sun:[-0.92,0.32,0.35], power:3.25, ambient:1.14, exposure:0.97, glow:0.42},
  night:  {sky:0x0a1330, horizon:0x263753, light:0x9bbfff, sun:[0.3,0.66,-0.83], power:0.45, ambient:0.4, exposure:0.85, glow:1.5},
};

export function lightCampus(scene, renderer, handles) {
  const skyMat=new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{sky:{value:new T.Color()}, horizon:{value:new T.Color()}, sun:{value:new T.Vector3()}},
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
      void main(){
        vec3 d=normalize(v);
        float y=max(.0,d.y);
        vec2 p=d.xz/(y+.06)*vec2(1.65,2.6);
        float clouds=noise(p)*.57+noise(p*2.25)*.26+noise(p*5.45)*.12+noise(p*12.)*.05;
        vec3 c=mix(horizon,sky,smoothstep(-.02,.55,y));
        c=mix(c,horizon*1.26,smoothstep(.49,.73,clouds)*smoothstep(.0,.16,y)*.84);
        float s=max(dot(d,sun),0.);
        c+=horizon*(.32*pow(s,24.)+2.3*pow(s,1700.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky=new T.Mesh(new T.SphereGeometry(2550,36,20),skyMat);
  sky.frustumCulled=false;
  sky.renderOrder=5;
  const hemi=new T.HemisphereLight();
  const sun=new T.DirectionalLight();
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(innerWidth<700?1536:2048);
  Object.assign(sun.shadow.camera,{near:5,far:2950});
  sun.shadow.bias=-0.00024;
  sun.shadow.normalBias=0.1;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.add(sky,hemi,sun,sun.target);
  scene.fog=new T.FogExp2(0xd8e8f6,0.00071);
  const dir=skyMat.uniforms.sun.value;
  let span=0, last=new T.Vector3(), preset;
  function set(name) {
    preset=name;
    scene.environmentIntensity=name==='day'?.31:name==='sunset'?.18:.025;
    const v=presets[name];
    skyMat.uniforms.sky.value.setHex(v.sky);
    skyMat.uniforms.horizon.value.setHex(v.horizon);
    dir.set(...v.sun).normalize();
    sun.intensity=v.power; sun.color.setHex(v.light);
    hemi.intensity=v.ambient;
    hemi.color.setHex(name==='night'?0x8ba8e2:0xd4e7ff);
    hemi.groundColor.setHex(name==='day'?0xb1afa1:0x756174);
    scene.fog.color.setHex(v.horizon);
    renderer.toneMappingExposure=v.exposure;
    handles.facadeMats.forEach(m=>m.emissiveIntensity=v.glow);
    handles.lampGlowMats.forEach(m=>m.emissiveIntensity=0.18+3*v.glow);
    handles.ceilingLightMats.forEach(m=>m.emissiveIntensity=0.55+v.glow);
    handles.glassMats.forEach(m=>{m.emissive.setHex(0xffbd74);m.emissiveIntensity=v.glow*0.42});
    span=0;
  }
  function update(camera,focus,walking) {
    sky.position.copy(camera.position);
    scene.fog.density=(preset==='day'?0.00071:0.00094) * T.MathUtils.clamp(740/(camera.position.y+490),0.13,1.07);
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
  return {set,update,dir,get daylight(){return preset!=='night' && sun.castShadow},shadow(value) {
    renderer.shadowMap.enabled=sun.castShadow=value;
    renderer.shadowMap.needsUpdate=true;
  }};
}
