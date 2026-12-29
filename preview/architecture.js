import {wallTrim} from './wall-trim.js'
import {refectory} from './dining.js'
import * as T from 'three'
import {loadModel} from './assets.js'

// Local visual meshes are kept out of the walking/road raycast tree.
export async function finishArchitecture(scene,loader,exterior,indoor,handles) {
  const group=await loadModel(loader,'facades.glb')
  const trim=await loadModel(loader,'relief.glb')
  const services=await loadModel(loader,'services.glb')
  group.add(...trim.children,...services.children)
  scene.add(group)
  const detail=[],seen=new Set(),lit={value:0}
  group.children.forEach(o=>{
    const mid=o.name.slice(1,6)
    // Legacy 18m 04060 facade/relief overlays are fully superseded by the rebuilt 04060 complex in field.glb.
    if(mid==='04060'||o.name.includes('04060')){o.visible=false;return}
    const bounds=new T.Box3().setFromObject(o)
    detail.push({o,mid,bounds,range:o.name.endsWith('_Relief')?112:153})
    o.traverse(p=>{
      if(!p.isMesh)return
      const m=p.material
      p.castShadow=false;p.receiveShadow=true
      if(seen.has(m))return
      seen.add(m)
      if(m.name==='Service_Glass'){
        m.map.anisotropy=4
        m.envMapIntensity=.72
        finish(m,'service',lit)
      }else if(/HD_(deep|glass|sky)/.test(m.name)){
        m.roughness=.185;m.envMapIntensity=1.37
        finish(m,'glass',lit)
      }else if(m.name==='HD_optic'){
        m.emissive.setHex(0xffdeaa);handles.ceilingLightMats.push(m)
      }
    })
  })
  const gables=wallTrim(exterior)
  const shapes=addReveals(exterior)
  shapes.stats.endSpans=gables.count
  const rails=splitRelief(exterior)
  for(const model of [exterior,...indoor.map(b=>b.group)]){
    model.traverse(o=>{
      const m=o.material
      if(!o.isMesh||!m?.name||seen.has(m))return
      seen.add(m)
      const name=m.name
      if(name==='dining_glass')finish(m,'canteen',lit)
      else if(name==='int_wall')finish(m,'dado',lit)
      else if(name.startsWith('bldg_')&&m.map)finish(m,'building',lit)
      else if(/^(ext_wall|ext_wall_teach|ext_wall_library|ext_wall_concert|ashlar|champagne|clock_ochre|gym_brick|hotel_white|dining_cladding|brick_piers|pier_\w+|hall_(?:bolan|xinghe|staff|yuying|lide|new|mingda|qiushi)|sand_pillar|cream_stone|limestone|sandstone)$/.test(name))finish(m,'stone',lit)
      else if(/^(corridor_tile|granite_path|yzdm_plaza|podium_stone|road_asphalt|road_sidewalk)$/.test(name))finish(m,'floor',lit)
      else if(/^(glass_teal|stair_green|window_glass)$/.test(name))finish(m,'glass',lit)
    })
  }
  return {group,stats:shapes.stats,update(cam,active,quality,floor,selected,night){
    lit.value=night?1:0
    const pos=cam.position
    for(const {o,mid,bounds,range} of detail){
      const cut=mid===selected&&floor!=='all'
      o.visible=!cut&&bounds.distanceToPoint(pos)<(quality?range*1.8:range)
    }
    gables.update(pos,quality,selected,floor)
    shapes.show(pos,quality)
    for(const tile of rails)tile.visible=!active||tile.geometry.boundingBox.distanceToPoint(pos)<(quality?295:142)
  }}
}

export function finish(m,type,lit) {
  const previous=m.onBeforeCompile.bind(m),oldKey=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>oldKey+'-facade-'+type
  m.onBeforeCompile=(s,r)=>{
    previous(s,r)
    s.uniforms.campusNight=lit
    if(type==='canteen')s.uniforms.diningAtlas={value:refectory()}
    s.vertexShader='varying vec3 archWorld;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n archWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
    const head=`
      varying vec3 archWorld;
      uniform float campusNight;
      ${type==='canteen'?'uniform sampler2D diningAtlas;':''}
      float hashBay(vec2 uv){
        vec3 v=fract(uv.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
      }
      float joints(vec2 p,float scale){
        vec2 aa=max(fwidth(p),vec2(.0002));
        vec2 d=abs(fract(p-.5)-.5);
        vec2 k=(1.-smoothstep(vec2(0.),aa+scale,d))*(1.-smoothstep(vec2(.015),vec2(.13),aa));
        return max(k.x,k.y);
      }
    `
    const code={
      canteen:`
       vec3 cn=inverseTransformDirection(normalize(vNormal),viewMatrix);
       vec3 cv=normalize(cameraPosition-archWorld);
       vec3 ct=vec3(cn.z,0.,-cn.x);
       float projection=max(.43,abs(dot(cv,cn)));
       float run=dot(archWorld,ct);
       float shift=dot(cv,ct)/projection;
       float ch=mod(archWorld.y-.25,3.91)/3.28;
       float cc=clamp(ch-cv.y*.25/projection,.014,.985);
       vec4 back=texture2D(diningAtlas,vec2((run-2.54*shift)/14.,.5+.5*cc));
       vec4 front=texture2D(diningAtlas,vec2((run-.68*shift)/15.,.5*clamp(ch-cv.y*.135/projection,.014,.985)));
       vec3 room=mix(back.rgb,front.rgb,front.a);
       float blend=clamp(.85-.46*(1.-projection),.32,.86);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.054,.102,.118)+room*.45,blend);
       diffuseColor.rgb+=vec3(.069,.094,.11)*smoothstep(.45,.89,ch)*(1.-campusNight);
      `,
      service:`
       vec3 dir=normalize(cameraPosition-archWorld);
       float pane=hashBay(floor(vMapUv*vec2(4.,2.)));
       float viewSky=smoothstep(-.22,.37,-dir.y);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.398,.45),.095+.24*viewSky);
       diffuseColor.rgb*=.94+pane*.1;
      `,
      dado:`
       float base=mod(archWorld.y-.235,3.30);
       float dado=1.-smoothstep(.99,1.02,base);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.79,.83,.81),dado);
       diffuseColor.rgb*=1.-.21*(1.-smoothstep(.014,.03,abs(base-.99)));
       diffuseColor.rgb*=.92+.08*smoothstep(.0,.53,base);
       diffuseColor.rgb*=mix(.52,1.,smoothstep(.072,.083,base));
      `,
      stone:`
       vec3 n=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
       vec2 uv=n.y>.7?archWorld.xz:vec2(n.z>.65?archWorld.x:archWorld.z,archWorld.y);
       vec2 panel=uv/vec2(1.23,.615);
       float grain=hashBay(floor(panel));
       // Render joints and the darker splash course in the surface itself.
       float vertical=1.-smoothstep(.05,.35,n.y);
       float below=1.-smoothstep(.48,.53,archWorld.y);
       vec2 moduleUV=uv/vec2(3.69,3.075);
       float seam=joints(moduleUV,.004);
       float runoff=hashBay(vec2(floor(uv.x*12.),floor(uv.y/3.075)));
       float streak=smoothstep(.84,1.,runoff)*smoothstep(.59,.98,fract(moduleUV.y));
       float wash=.018*sin(.54*uv.x+.39*uv.y)+.014*cos(2.7*uv.y-.53*uv.x);
       diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.+wash),vec3(.66,.7,.71),below)*(1.-.18*seam-.065*streak),vertical);
       // Analytical contact AO at ground plinth + subtle storey drip-edge weathering.
       float groundAO=mix(.68,1.,smoothstep(.06,1.65,archWorld.y));
       float slabFrac=fract((archWorld.y-.24)/3.3);
       float eaveAO=.91+.09*smoothstep(0.,.22,slabFrac)*(1.-.10*smoothstep(.88,1.,slabFrac));
       float macro=sin(archWorld.x*.09+archWorld.z*.07)*cos(archWorld.x*.05-archWorld.z*.11);
       diffuseColor.rgb*=groundAO*eaveAO*(.955+.052*grain+.02*macro)*(1.-.21*joints(panel,.005));
      `,
      floor:`
       vec2 pav=archWorld.xz*.025;
       float wear=sin(dot(pav,vec2(7.8,4.)))+cos(dot(pav,vec2(4.1,-15.)));
       float micro=sin(archWorld.x*.43+archWorld.z*.31)*cos(archWorld.x*.29-archWorld.z*.53);
       float patchVar=.945+.022*wear+.016*micro;
       diffuseColor.rgb*=vec3(.975,.97,.958)*patchVar;
       // A few metres of falloff from the wall into the covered promenade.
       vec2 local=vec2(dot(archWorld.xz,vec2(.829038,-.559193)),dot(archWorld.xz,vec2(-.559193,-.829038)));
       float lib=smoothstep(10.,17.,local.y)*(1.-smoothstep(85.,90.,local.y))*(1.-smoothstep(74.,79.,abs(local.x+10.5)));
       float gallery=(1.-smoothstep(2.2,6.6,abs(archWorld.x-333.6)))*smoothstep(199.,207.,archWorld.z)*(1.-smoothstep(246.,252.,archWorld.z));
       diffuseColor.rgb*=1.-.22*max(lib,gallery)*(1.-smoothstep(.35,2.,archWorld.y));
      `,
      foyer:`
       float run=archWorld.x*.79+archWorld.z*.68;
       float bay=hashBay(floor(vec2(run*.36,archWorld.y/3.89)));
       float treeline=smoothstep(1.4,3.9,archWorld.y+sin(run*.92)*.28+sin(run*2.46)*.11);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.315,.38),treeline*.56);
       diffuseColor.rgb*=.86+.21*bay;
      `,
      glass:`
       vec3 gn=inverseTransformDirection(normalize(vNormal),viewMatrix);
       vec3 viewDir=normalize(cameraPosition-archWorld);
       // Subtle architectural glass ripple normal perturbation (real tempered glass isn't laser-flat).
       float ripple=sin(archWorld.x*1.7+archWorld.z*1.3)*.022+cos(archWorld.y*2.3)*.015;
       vec3 refl=reflect(-viewDir,normalize(gn+vec3(ripple,ripple*.6,-ripple)));
       float fresnel=pow(1.-clamp(abs(dot(viewDir,gn)),0.,1.),3.2);
       float bay=hashBay(floor(vec2(archWorld.x*.36+archWorld.z*.38,archWorld.y/3.31)));
       float skyT=smoothstep(-.18,.52,refl.y);
       float cloud=smoothstep(.42,.75,sin(refl.x*5.2+refl.z*3.8)*.35+cos(refl.x*2.1-refl.z*6.4)*.35+.5);
       vec3 skyRefl=mix(vec3(.20,.30,.36),mix(vec3(.44,.64,.82),vec3(.88,.91,.94),cloud*.45),skyT);
       // Parallax interior depth behind glazing (ceiling bands & blinds).
       float roomH=fract((archWorld.y-.24+viewDir.y*.55)/3.30);
       float roomLit=smoothstep(.58,.78,bay);
       vec3 interior=mix(vec3(.07,.10,.12),vec3(.22,.24,.23),smoothstep(.65,.92,roomH))
         +vec3(.16,.13,.09)*smoothstep(.76,.93,roomH)*(.35+roomLit*.65);
       diffuseColor.rgb=mix(interior,skyRefl,clamp(.34+.56*fresnel,.28,.90));
       diffuseColor.rgb*=.88+.16*bay;
       diffuseColor.rgb+=campusNight*vec3(.92,.56,.26)*smoothstep(.52,.72,bay);
      `,
      building:`
       vec3 bn=inverseTransformDirection(normalize(vNormal),viewMatrix);
       vec3 bView=normalize(cameraPosition-archWorld);
       vec2 win=fract(vMapUv);
       float bay=hashBay(floor(vMapUv)+floor(archWorld.xz*.011));
       float glass=smoothstep(.04,.16,diffuseColor.b-diffuseColor.r+.055);
       // Real Fresnel sky/cloud reflection + parallax interior room depth for all facade windows.
       float fresnel=pow(1.-clamp(abs(dot(bView,bn)),0.,1.),2.8);
       float wRipple=sin(archWorld.x*2.1+archWorld.y*1.7)*.024;
       vec3 bRefl=reflect(-bView,normalize(bn+vec3(wRipple,wRipple*.5,-wRipple)));
       float bSky=smoothstep(-.16,.48,bRefl.y);
       float bCloud=smoothstep(.35,.78,sin(bRefl.x*4.7+bRefl.z*3.3)*.4+cos(bRefl.x*1.9-bRefl.z*5.8)*.35+.5);
       vec3 winRefl=mix(vec3(.14,.21,.27),mix(vec3(.42,.62,.80),vec3(.86,.90,.94),bCloud*.42),bSky);
       float parY=clamp(win.y-bView.y*.16,0.,1.);
       float blindCut=step(parY,.32+.46*bay)*step(.45,bay);
       float ceilGlow=smoothstep(.72,.92,parY)*(.25+.75*step(.58,bay));
       vec3 roomCol=mix(vec3(.06,.09,.12),vec3(.24,.26,.24),blindCut*.65)+vec3(.18,.15,.11)*ceilGlow*(1.-campusNight);
       vec3 realGlass=mix(roomCol,winRefl,clamp(.30+.58*fresnel,.26,.88))*(.84+.24*bay);
       diffuseColor.rgb=mix(diffuseColor.rgb,realGlass,glass);
       // Subtle facade panel joints, sill rain streaks & grounded contact AO.
       float sillAO=1.-(1.-glass)*.12*(1.-smoothstep(0.,.14,abs(win.y-.22)));
       float rainStreak=1.-(1.-glass)*.055*smoothstep(.55,.95,hashBay(vec2(floor(vMapUv.x*3.),1.)))*(1.-win.y);
       diffuseColor.rgb*=sillAO*rainStreak*(1.-.13*joints(vec2(archWorld.x+archWorld.z,archWorld.y)/vec2(1.57,.74),.003));
       diffuseColor.rgb*=mix(.69,1.,smoothstep(.10,2.25,archWorld.y));
       float plinth=1.-smoothstep(.46,.49,archWorld.y);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.725,.71),plinth*(1.-glass));
       diffuseColor.rgb*=1.-(1.-glass)*.26*(1.-smoothstep(.017,.058,abs(archWorld.y-.48)));
      `
    }
    s.fragmentShader=head+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+code[type])
    if(type==='canteen')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n totalEmissiveRadiance+=room*vec3(1.,.78,.5)*blend*(.23+campusNight*.83);`)
    if(type==='service')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.72,1.15,.61)*campusNight*(.08+smoothstep(.4,.7,pane));
    `)
    if(type==='foyer')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float viewY=normalize(cameraPosition-archWorld).y;
      float row=fract((archWorld.y-.21-viewY*.87)/3.92);
      float strip=1.-smoothstep(.007,.032,abs(row-.63));
      float litPane=(1.-smoothstep(.63,.79,bay))*.53+.12;
      totalEmissiveRadiance+=vec3(.032,.065,.073)*(.54+treeline*.56)*(1.-campusNight);
      totalEmissiveRadiance+=vec3(1.,.68,.34)*(.026+campusNight*litPane)*(.57+.32*row+.78*strip);
    `)
    if(type==='building')s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= (.07+.89*smoothstep(.38,.56,bay));')
  }
}

// Derive jambs and ledges from the same per-storey UVs used on the source
// meshes. Split at existing corners, skip curved slivers and service hatches.
function addReveals(exterior){
  const buckets=new Map(),stats={walls:0,windows:0,materials:{}}
  const up=new T.Vector3(0,1,0),origin=new T.Vector3(),u=new T.Vector3(),normal=new T.Vector3()
  const next=new T.Vector3(),top=new T.Vector3(),mat=new T.Matrix4(),p=new T.Vector3()
  const elements=[]
  exterior.traverse(o=>{if(o.isMesh&&/^bldg_/.test(o.material?.name))elements.push(o)})
  for(const o of elements){
    const g=o.geometry,{position,uv}=g.attributes,name=o.material.name
    if(!uv||!o.material.map)continue
    const margin=/lab|sport|concert$/.test(name)?.034:/canteen|teach/.test(name)?.027:.11
    const ix=i=>g.index?g.index.getX(i):i
    for(let i=0;i+5<(g.index?.count??position.count);i+=6){
      const a=ix(i),b=ix(i+1),c=ix(i+2)
      origin.fromBufferAttribute(position,a);next.fromBufferAttribute(position,b);top.fromBufferAttribute(position,c)
      const len=origin.distanceTo(next),height=top.y-origin.y
      const low=uv.getX(a),high=uv.getX(b),floors=Math.round(uv.getY(c)-uv.getY(a))
      if(high-low<.58||len<1.77||floors<1||floors>22||height/floors<2.23||height/floors>6.1||Math.abs(next.y-origin.y)>.01)continue
      normal.fromBufferAttribute(g.attributes.normal,a)
      if(Math.abs(normal.y)>.05)continue
      stats.walls++
      u.subVectors(next,origin).normalize()
      const bay=len/(high-low),floor=height/floors
      const left=Math.ceil(low-margin+.01),right=Math.floor(high+margin-.01)
      for(let k=left;k<right;k++){
        const x=(k+.5-low)*bay,width=bay*(1-2*margin)
        if(x-width/2<.02||x+width/2>len-.02)continue
        for(let j=0;j<floors;j++){
          const h=j*floor+floor*(margin===.034?.092:.242)
          const wh=floor*(margin===.034?.803:.586)
          const wx=origin.x+u.x*x, wz=origin.z+u.z*x, wy=origin.y+h
          // Skip auto-generated window reveals on the rebuilt 04060 complex (handled in field.glb).
          if(wx>75&&wx<204&&wz>17&&wz<83)continue
          const key=Math.floor(wx/55)+'/'+Math.floor(wz/55)
          if(!buckets.has(key))buckets.set(key,[])
          const rows=buckets.get(key)
          function block(t,y,d,w,r,z){
            p.copy(origin).addScaledVector(u,t).addScaledVector(normal,d);p.y+=y
            mat.makeBasis(u,up,normal)
            if(mat.determinant()<0){mat.elements[8]*=-1;mat.elements[10]*=-1}
            mat.scale(new T.Vector3(w,r,z));mat.setPosition(p)
            rows.push(...mat.elements)
          }
          block(x,h-.035,.075,width+.15,.092,.19)
          block(x,h+wh+.038,.053,width+.105,.086,.133)
          for(const side of [-1,1])block(x+side*(width/2+.016),h+wh/2,.032,.064,wh,.087)
          stats.windows++;stats.materials[name]=(stats.materials[name]||0)+1
        }
      }
    }
  }
  const mesh=new T.BoxGeometry(1,1,1),material=new T.MeshLambertMaterial({color:0xd5d0c2})
  const cells=[]
  for(const data of buckets.values()){
    const cell=new T.InstancedMesh(mesh,material,data.length/16)
    cell.instanceMatrix.array.set(data);cell.computeBoundingBox();cell.computeBoundingSphere()
    cell.name='近景窗套';cell.castShadow=false;cell.receiveShadow=true
    exterior.add(cell);cells.push(cell)
  }
  return {stats,show(pos,quality){for(const c of cells)c.visible=c.boundingBox.distanceToPoint(pos)<(quality?142:86)}}
}

// Each railing used to submit all dorms even when the camera faced a distant
// courtyard. Keep the collision source intact, tile the display geometry only.
function splitRelief(exterior){
  const sources=[],cells=[]
  exterior.updateWorldMatrix(true,true)
  exterior.traverse(o=>{if(o.isMesh&&o.material.name==='dorm_rail'&&o.geometry.attributes.position.count>10000)sources.push(o)})
  for(const src of sources){
    const geom=src.geometry,pos=geom.attributes.position,buckets=new Map()
    for(let t=0;t<(geom.index?.count??pos.count);t+=3){
      const a=geom.index?geom.index.getX(t):t
      const b=geom.index?geom.index.getX(t+1):t+1
      const c=geom.index?geom.index.getX(t+2):t+2
      const key=Math.floor(pos.getX(a)/80)+','+Math.floor(pos.getZ(a)/80)
      if(!buckets.has(key))buckets.set(key,[])
      buckets.get(key).push(a,b,c)
    }
    for(const list of buckets.values()){
      const sub=new T.BufferGeometry()
      for(const [name,attr] of Object.entries(geom.attributes)){
        const data=new attr.array.constructor(list.length*attr.itemSize)
        let at=0
        for(const i of list)for(let j=0;j<attr.itemSize;j++)data[at++]=attr.array[i*attr.itemSize+j]
        sub.setAttribute(name,new T.BufferAttribute(data,attr.itemSize,attr.normalized))
      }
      sub.computeBoundingBox();sub.computeBoundingSphere()
      const tile=new T.Mesh(sub,src.material)
      tile.name='阳台栏杆';tile.castShadow=src.castShadow;tile.receiveShadow=true
      src.parent.add(tile);cells.push(tile)
    }
    src.visible=false;src.userData.hiddenSource=true
  }
  return cells
}
