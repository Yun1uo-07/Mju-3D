import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';

// One reflected view serves every coplanar water polygon. Reproject the last
// frame during camera moves and only refresh it near a visible stretch of river.
export function createRiver(renderer, scene, model, meta, handles) {
  const water = handles.waterMats[0];
  if(!water || !renderer.extensions.has('EXT_color_buffer_float'))return ()=>{};
  const mirror=new Reflector(new T.PlaneGeometry(),{
    multisample:0,textureWidth:640,textureHeight:400,clipBias:0.002
  });
  mirror.rotation.x=-Math.PI/2;
  mirror.position.y=0.055;
  mirror.updateMatrixWorld();
  const sources=meta.plan.water.map(ring=>new T.Box3().setFromPoints(ring.map(([x,z])=>new T.Vector3(x,0,z))));
  const layer = model.getObjectByName('Campus_Water');
  const frame=new T.Frustum(), projection=new T.Matrix4();
  const uniforms=mirror.material.uniforms;
  const mix={value:0}, time={value:0};
  water.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      riverImage:uniforms.tDiffuse,riverMatrix:uniforms.textureMatrix,
      riverStrength:mix,rippleTime:time,
    });
    shader.vertexShader='varying vec3 bankPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n bankPosition = position;');
    shader.fragmentShader=`
      varying vec3 bankPosition;
      uniform sampler2D riverImage;
      uniform mat4 riverMatrix;
      uniform float riverStrength,rippleTime;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p = bankPosition.xz;
      float sw = sin(dot(p,vec2(.43,.68)) + rippleTime) + .4*sin(dot(p,vec2(1.6,-1.2)) + rippleTime*1.3);
      float wave = sin(p.y*4.72+sw+rippleTime*.35) + .55*cos(p.y*8.7+p.x*1.52-rippleTime*1.43);
      outgoingLight *= .98 + .03*sw + .021*wave;
      if (riverStrength>0.) {
        vec4 projected=riverMatrix*vec4(p.x,-p.y,0.,1.);
        vec2 uv=projected.xy/projected.w+vec2(.003*sw,.007*wave);
        float bounds=smoothstep(.0,.07,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        vec3 ref=texture2D(riverImage,uv).rgb;
        float fresnel = pow(1.-clamp(normalize(cameraPosition-bankPosition).y,0.,1.),2.);
        outgoingLight=mix(outgoingLight,ref*vec3(.74,.93,.98),bounds*riverStrength*(.30+.55*fresnel));
      }
      #include <opaque_fragment>
    `);
  };
  let last=-Infinity, previousLight=null;
  const oldPosition=new T.Vector3(Infinity,0,0),oldRotation=new T.Quaternion()
  return (camera,now)=>{
    time.value=now*0.001;
    mix.value=0;
    if(!model.visible||camera.position.y>235)return;
    camera.updateMatrixWorld();
    frame.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!sources.some(box=>box.distanceToPoint(camera.position)<265 && frame.intersectsBox(box))) return;
    const changed=oldPosition.distanceToSquared(camera.position)>.04 || oldRotation.angleTo(camera.quaternion)>.02
    if((now-last>310&&changed) || now-last>2800 || previousLight!==scene.fog.color.getHex()) {
      previousLight=scene.fog.color.getHex();
      last=now;oldPosition.copy(camera.position);oldRotation.copy(camera.quaternion);
      layer.visible=false;
      try {mirror.onBeforeRender(renderer,scene,camera)} finally {layer.visible=true}
    }
    mix.value=T.MathUtils.clamp((235-camera.position.y)/85,0,1);
  };
}
