import * as T from 'three'
import {readAsset} from './assets.js'
const night={value:0}
export function birds(root){
 const smooth=new T.MeshStandardMaterial({color:0xe6e5d8,roughness:1,side:T.DoubleSide,emissive:0x262a32}),black=new T.MeshStandardMaterial({color:0x293849,roughness:1,side:T.DoubleSide})
 function panel(points,m){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.setIndex([0,1,2,2,3,0]);g.computeVertexNormals();return new T.Mesh(g,m)
 }
 const flock=[]
 const routes=[[231,326,105,52,38],[516,207,78,44,24],[-79,-20,65,83,39],[-412,-345,74,68,38],[133,678,64,77,33]]
 for(let v=0;v<routes.length;v++)for(let n=0;n<4;n++){
  const obj=new T.Group(),parts=[]
  const body=new T.Mesh(new T.SphereGeometry(.125,8,6),smooth)
  body.scale.set(.88,.83,3.4);obj.add(body)
  const beak=new T.Mesh(new T.ConeGeometry(.044,.24,6),black);beak.rotation.x=Math.PI/2;beak.position.z=.482;obj.add(beak)
  for(const side of [-1,1]){
   const w=new T.Group();w.scale.x=side
   const fore=new T.Group()
   w.add(panel([[0,0,-.24],[.54,.105,-.19],[.54,.15,.19],[0,0,.16]],smooth),fore)
   fore.position.set(.54,.12,0);fore.add(panel([[0,-.015,-.19],[.46,.062,-.23],[.5,.03,.02],[0,.03,.19]],smooth))
   fore.add(panel([[.45,.06,-.24],[.69,0,-.28],[.64,-.008,-.15],[.48,.03,.02]],black))
   obj.add(w);parts.push([w,fore])
  }
  root.add(obj);flock.push({obj,parts,v,n})
 }
 return (t,camera)=>{
   for(const {obj,parts,v,n} of flock){
     const [x,z,w,d,h]=routes[v],a=Math.PI*2*t/48+v*2+n*.079
     obj.visible=(x-camera.position.x)**2+(z-camera.position.z)**2<(camera.position.y>90?820:215)**2
     if(!obj.visible)continue
     const r=w+n*3
     obj.position.set(x+Math.cos(a)*r,h+Math.cos(3*a)*2+n*1.44,z+Math.sin(a)*(d+n*1.87))
     obj.rotation.order='YXZ';obj.rotation.y=Math.atan2(-Math.sin(a)*r,Math.cos(a)*(d+n*1.87))
     obj.rotation.z=.24*Math.sin(a*2)+.16;obj.rotation.x=.07*Math.sin(a*3)
     const rate=t*Math.PI*2*117/48+n*2+v,amp=.35+.27*Math.cos(4*a)
     for(const [j,[w,f]] of parts.entries()){w.rotation.z=(j?1:-1)*(.07+Math.sin(rate)*amp);f.rotation.z=.068+Math.sin(rate-.94)*amp*.82}
     obj.scale.setScalar(Math.min(3.2,Math.max(.94,camera.position.distanceTo(obj.position)/345)))
     smooth.emissiveIntensity=.15+night.value*.9
   }
 }
}

export async function createLandscape(scene) {
  const [grid,mask,portico]=await Promise.all(['heights.bin','contact.bin','portico.bin'].map(n=>readAsset(n)))
  const elevations=new Int16Array(grid)
  const terrain=new T.PlaneGeometry(17100,17100,200,200).rotateX(-Math.PI/2)
  const vertices=terrain.attributes.position, colors=new Float32Array(3*vertices.count)
  const shade=new T.Color(),valley=new T.Color(0x456343),ridge=new T.Color(0x5b7261)
  let rnd=19
  for(let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i),z=vertices.getZ(i)
    let h=elevations[Math.floor(i/201)*802+(i%201)*2]*.1
    // Accentuate distant Qishan mountain ridges beyond campus perimeter (~1.3km-6km) matching aerial drone views.
    const dist=Math.hypot(x,z)
    if(dist>1250){
      const t=T.MathUtils.smoothstep(dist,1250,3400)
      const ang=Math.atan2(z,x)
      // Stronger ridge silhouette behind South Gate axis (-Z) and west flank (-X) like real Qishan peaks.
      const dirWeight=.65+.55*Math.max(0,-Math.sin(ang))+0.35*Math.max(0,-Math.cos(ang))
      const ridgeWave=Math.sin(x*.0019+z*.0013)*.5+.5
      const ridgeDetail=Math.cos(x*.0048-z*.0037)*.35+.5
      h+=t*dirWeight*(95+145*ridgeWave*ridgeDetail)
    }
    vertices.setY(i,h-.5)
    const patch=.18*Math.sin(.007*x+.001*z)*Math.cos(z*.012)+.05*Math.cos(x*.06-z*.03)
    shade.copy(valley).lerp(ridge,T.MathUtils.clamp(.22+patch+h/420,0,1))
    rnd=(Math.imul(1664525,rnd)+1013904223)>>>0
    shade.multiplyScalar(.88+.22*rnd/4294967296).toArray(colors,3*i)
  }
  terrain.setAttribute('color',new T.BufferAttribute(colors,3));terrain.computeVertexNormals()
  const terrainMat=new T.MeshLambertMaterial({vertexColors:true,fog:false})
  const moodUniform={value:0} // 0=day, 1=sunset, 2=night
  terrainMat.customProgramCacheKey=()=>'qishan-aerial-v1'
  terrainMat.onBeforeCompile=s=>{
    s.uniforms.terrainMood=moodUniform
    s.vertexShader='varying vec3 vHillPos;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvHillPos=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader='varying vec3 vHillPos;uniform float terrainMood;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float dCam=length(vHillPos.xz-cameraPosition.xz);
      float haze=smoothstep(950.,4600.,dCam)*clamp(1.15-vHillPos.y/680.,.25,1.);
      vec3 dayHaze=vec3(.56,.69,.79);
      vec3 sunsetHaze=vec3(.86,.64,.56);
      vec3 nightHaze=vec3(.07,.11,.19);
      vec3 targetHaze=terrainMood<1.5?mix(dayHaze,sunsetHaze,clamp(terrainMood,0.,1.)):mix(sunsetHaze,nightHaze,clamp(terrainMood-1.,0.,1.));
      outgoingLight=mix(outgoingLight,targetHaze,haze*.78);
      #include <opaque_fragment>
    `)
  }
  const mesh=new T.Mesh(terrain,terrainMat)
  mesh.name='福州盆地 · 校外高程';scene.add(mesh)
  const ao=new T.DataTexture(new Uint8Array(mask),3072,3072,T.RedFormat)
  ao.generateMipmaps=true;ao.minFilter=T.LinearMipMapLinearFilter;ao.magFilter=T.LinearFilter;ao.needsUpdate=true
  const underAO=new T.DataTexture(new Uint8Array(portico),3200,3200,T.RedFormat)
  underAO.generateMipmaps=true;underAO.minFilter=T.LinearMipMapLinearFilter;underAO.magFilter=T.LinearFilter;underAO.needsUpdate=true
  const seen=new Set()
  function finish(group) {
    group.traverse(o=>{
      const m=o.material
      if(!o.isMesh || !m?.name || seen.has(m))return
      const ground=/^(green_lawn|corridor_tile|floor_slab|granite_path|cream_stone|red_pavers|ground_base|road_asphalt|road_sidewalk|park_path|parking_pad|yzdm_plaza|podium_stone)$/.test(m.name)
      const facade=/^ext_wall|^dorm_wall/.test(m.name)
      if(!ground&&!facade)return
      seen.add(m)
      const compile=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>key+(ground?'_contact':'_facade')
      m.onBeforeCompile=(s,r)=>{
        compile(s,r);s.uniforms.lifeAO={value:ao};s.uniforms.underAO={value:underAO}
        s.vertexShader='varying vec3 lifePoint;\n'+s.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nlifePoint=(modelMatrix*vec4(transformed,1.)).xyz;')
        s.fragmentShader='uniform sampler2D lifeAO,underAO;varying vec3 lifePoint;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+(ground?
          `vec2 localP=(lifePoint.xz+vec2(163.,172.))/640.;
            float foot=texture2D(lifeAO,lifePoint.xz/2048.+.5).r;
            float occ=texture2D(underAO,localP).r;
            float border=min(min(localP.x,localP.y),min(1.-localP.x,1.-localP.y));
            float ao=mix(foot,occ*mix(1.,foot,.23),smoothstep(.0,.015,border));
            diffuseColor.rgb*=mix(1.,ao,1.-smoothstep(.63,1.77,lifePoint.y));`:
          'diffuseColor.rgb*=.74+.26*smoothstep(.12,3.8,lifePoint.y);'))
      }
    })
  }
  const fly=birds(scene)
  return {finish,update(t,camera,n,sunset=false){night.value=n?1:0;moodUniform.value=n?2:sunset?1:0;fly(t,camera)}}
}
