// Standard glTF scene with embedded procedural textures, for DCC tools. All
// inputs are local. A browser supplies the same Canvas2D rasterizer as the tour.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {mkdirSync,readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';

const {outputFiles}=await build({
  bundle:true,write:false,format:'iife',target:'es2022',
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three';
    import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
    import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
    import {buildCampusMaterialLibrary} from './preview/pbr_materials.js';
    import {plantGarden,addSigns} from './preview/garden.js';
    import {prepareSouth} from './preview/axis.js';
    import {addSouth} from './preview/south.js';
    import {readAsset} from './preview/assets.js';

    window.exportCampus=async()=>{
      const meta=await readAsset('campus_meta.json',true);
      const library=await buildCampusMaterialLibrary({capabilities:{getMaxAnisotropy:()=>1}});
      const scene=new T.Scene(), loader=new GLTFLoader();
      scene.name='闽江大学 · 校本部';
      for (const file of [meta.exterior_glb,...Object.values(meta.indoor_buildings).map(x=>x.glb_file)]) {
        const {scene:group}=await loader.parseAsync(await readAsset(file),'');
        if(file===meta.exterior_glb)prepareSouth(meta,group);
        group.name=file.slice(0,-4);
        if(meta.planting.length)group.getObjectByName('Campus_Trees')?.removeFromParent();
        library.applyToObject(group);
        scene.add(group);
      }
      // Avoid the optional GPU instancing extension on desktop model editors.
      // The tree meshes share geometry and per-species materials.
      const garden=plantGarden(new T.Scene(),meta.planting,[],[],library.bark).group;
      for(const batch of garden.children) {
        if(!batch.visible || batch.material.transparent || batch.count===0)continue;
        const group=new T.Group(), materials=new Map();
        group.name='校园植被';
        const color=new T.Color();
        for(let i=0;i<batch.count;i++) {
          if(batch.instanceColor)batch.getColorAt(i,color);
          else color.copy(batch.material.color);
          if(!materials.has(color.getHex()))materials.set(color.getHex(),new T.MeshStandardMaterial({
            color:color.clone(),vertexColors:batch.material.vertexColors,map:batch.material.map,roughness:0.95,
            normalMap:batch.material.normalMap||null,alphaTest:batch.material.alphaTest,side:batch.material.side
          }));
          const tree=new T.Mesh(batch.geometry,materials.get(color.getHex()));
          batch.getMatrixAt(i,tree.matrix);
          tree.matrix.decompose(tree.position,tree.quaternion,tree.scale);
          group.add(tree);
        }
        scene.add(group);
      }
      addSouth(scene);
      const signs=addSigns(scene,meta);
      signs.children.forEach(s=>s.material=new T.MeshStandardMaterial({map:s.material.map,alphaTest:0.35}));
      // Supply tangent frames for external engines instead of relying on
      // per-viewer derivatives. Instances reuse the same geometry.
      const n=new T.Vector3(), tangent=new T.Vector3(), fallback=new T.Vector3();
      scene.traverse(node=>{
        if(!node.isMesh || !node.material.normalMap)return;
        const geo=node.geometry;
        if(geo.attributes.tangent)return;
        geo.computeTangents();
        const {normal,tangent:attr}=geo.attributes;
        for(let i=0;i<normal.count;i++){
          tangent.fromBufferAttribute(attr,i);
          if(Math.abs(tangent.lengthSq()-1)<.00001)continue;
          // A collapsed UV triangle has no preferred surface direction.
          n.fromBufferAttribute(normal,i).normalize();
          fallback.set(1,0,0);
          if(Math.abs(n.x)>.95)fallback.set(0,0,1);
          tangent.crossVectors(n,fallback).normalize();
          attr.setXYZW(i,tangent.x,tangent.y,tangent.z,1);
        }
      });
      const data=await new GLTFExporter().parseAsync(scene,{binary:true,trs:true});
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));
      link.download='MJU-Campus.glb'; link.click();
    };
  `}
});
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
try {
  const page=await browser.newPage();
  await page.route('**/*',route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/preview/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'});
    if(/^\/output\/(?:[\w-]+\.(?:json|glb)|scans\/[\w-]+\.(?:jpg|hdr))$/.test(pathname))return route.fulfill({path:'.'+pathname});
    return route.abort();
  });
  await page.goto('http://localhost/preview/');
  await page.addScriptTag({content:outputFiles[0].text});
  const download=page.waitForEvent('download',{timeout:120000});
  await page.evaluate(()=>window.exportCampus());
  mkdirSync('dist',{recursive:true});
  const out='dist/MJU-Campus.glb';
  await (await download).saveAs(out);
  const bytes=readFileSync(out);
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),statSync(out).size);
  const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const meta=JSON.parse(readFileSync('output/campus_meta.json'));
  for(const id of Object.keys(meta.indoor_buildings)) assert(doc.nodes.some(n=>n.name==='B'+id+'_Roof'));
  assert(doc.nodes.some(n=>n.name==='南门 · 校名墙与门卫室'));
  assert(doc.nodes.some(n=>n.name==='芙蓉广场 · 办学理念石与旗台'));
  assert(doc.nodes.some(n=>n.name==='芙蓉广场 · 临水立碑与水岸台阶'));
  assert(!doc.nodes.some(n=>n.name==='SouthGate_Proxy'));
  for(const mesh of doc.meshes)for(const p of mesh.primitives){
    if(doc.materials[p.material]?.normalTexture)assert.ok(p.attributes.TANGENT!=null);
  }
  assert(doc.images.length>0 && doc.images.every(i=>i.bufferView!==undefined));
  console.log(out, (bytes.length/1048576).toFixed(1)+' MiB',doc.nodes.length,'nodes',doc.images.length,'embedded textures');
} finally {await browser.close()}
