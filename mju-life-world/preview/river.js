import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';

// One reflected view serves every coplanar water polygon. Reproject the last
// frame during camera moves and only refresh it near a visible stretch of river.
export function createRiver(renderer, scene, model, meta, handles) {
  const water = handles.waterMats[0];
  if(!water || !renderer.extensions.has('EXT_color_buffer_float'))return ()=>{};
  const mirror=new Reflector(new T.PlaneGeometry(),{
    multisample:0,textureWidth:320,textureHeight:200,clipBias:0.002
  });
  mirror.rotation.x=-Math.PI/2;
  mirror.position.y=0.055;
  mirror.updateMatrixWorld();
  const sources=meta.plan.water.map(ring=>new T.Box3().setFromPoints(ring.map(([x,z])=>new T.Vector3(x,0,z))));
  const layer = model.getObjectByName('Campus_Water');
  const frame=new T.Frustum(), projection=new T.Matrix4();
  const uniforms=mirror.material.uniforms;
  const mix={value:0}, time={value:0}, sunDir={value:new T.Vector3(0.48,0.84,0.44)}, sunCol={value:new T.Color(0xfff2dc)};
  water.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      riverImage:uniforms.tDiffuse,riverMatrix:uniforms.textureMatrix,
      riverStrength:mix,rippleTime:time,riverSunDir:sunDir,riverSunCol:sunCol,
    });
    shader.vertexShader='varying vec3 bankPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n bankPosition = position;');
    shader.fragmentShader=`
      varying vec3 bankPosition;
      uniform sampler2D riverImage;
      uniform mat4 riverMatrix;
      uniform float riverStrength,rippleTime;
      uniform vec3 riverSunDir,riverSunCol;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p = bankPosition.xz;
      float sw = sin(dot(p,vec2(.43,.68)) + rippleTime*.85) + .4*sin(dot(p,vec2(1.6,-1.2)) + rippleTime*1.15);
      float wave = sin(p.y*4.72+sw+rippleTime*.35) + .55*cos(p.y*8.7+p.x*1.52-rippleTime*1.32);
      vec3 viewW = normalize(cameraPosition - bankPosition);
      vec3 wNorm = normalize(vec3(sw*.028, 1.0, wave*.024));
      float fresnel = pow(1.-clamp(dot(viewW, wNorm),0.,1.), 2.8);
      // Real Qingzhi River is a deep olive-jade mirror with crisp sky/building reflection & golden sun glint.
      vec3 jadeBase = vec3(.10,.22,.19);
      outgoingLight = mix(jadeBase, outgoingLight * vec3(.72,.85,.78), .58) * (.97 + .026*sw + .018*wave);
      vec3 treeline=mix(vec3(.033,.087,.052),vec3(.31,.49,.64),smoothstep(.12,.3,abs(viewW.y)+.025*sw+.02*wave));
      outgoingLight=mix(outgoingLight,treeline,.18+.42*fresnel);
      if (riverStrength>0.) {
        vec4 projected=riverMatrix*vec4(p.x,-p.y,0.,1.);
        vec2 uv=projected.xy/projected.w+vec2(.0024*sw,.0055*wave);
        float bounds=smoothstep(.0,.07,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        vec3 ref=texture2D(riverImage,uv).rgb;
        vec3 refTint=mix(vec3(.76,.88,.84), vec3(.98,.86,.74), clamp(1.-riverSunDir.y*2.2, 0., 1.));
        outgoingLight=mix(outgoingLight,ref*refTint,bounds*riverStrength*(.34+.54*fresnel));
      }
      vec3 hVec = normalize(viewW + normalize(riverSunDir));
      float glint = pow(max(dot(wNorm, hVec), 0.), 140.) * (.9 + .6*wave);
      float warmGlow = pow(max(dot(wNorm, hVec), 0.), 18.) * clamp(1.-riverSunDir.y*2.2, 0., 1.);
      outgoingLight += riverSunCol * (glint * (.62 + .48*fresnel) + warmGlow * .16);
      #include <opaque_fragment>
    `);
  };
  let last=-Infinity, previousLight=null;
  const oldPosition=new T.Vector3(Infinity,0,0),oldRotation=new T.Quaternion()
  return (camera,now,light,quality)=>{
    time.value=now*0.001;
    if(light?.dir) sunDir.value.copy(light.dir);
    if(light?.sunColor) sunCol.value.copy(light.sunColor);
    mix.value=0;
    if(!quality||!model.visible||camera.position.y>220)return;
    camera.updateMatrixWorld();
    frame.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!sources.some(box=>box.distanceToPoint(camera.position)<120 && frame.intersectsBox(box))) return;
    const changed=oldPosition.distanceToSquared(camera.position)>.04 || oldRotation.angleTo(camera.quaternion)>.02
    if((now-last>530&&changed) || now-last>2800 || previousLight!==scene.fog.color.getHex()) {
      previousLight=scene.fog.color.getHex();
      last=now;oldPosition.copy(camera.position);oldRotation.copy(camera.quaternion);
      layer.visible=false;
      try {mirror.onBeforeRender(renderer,scene,camera)} finally {layer.visible=true}
    }
    mix.value=T.MathUtils.clamp((380-camera.position.y)/130,0,1);
  };
}
