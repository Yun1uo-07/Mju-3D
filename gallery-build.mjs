import fs from 'node:fs';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const {src,scenes}=JSON.parse(fs.readFileSync('_build/vr/views.json'));
assert.equal(new Set(scenes.map(s=>s.id)).size,scenes.length);
const dir='dist/全景照片';
fs.mkdirSync(dir,{recursive:true});
const entries=scenes.map(({campus,group,title,id},index)=>{
  const label=[String(index+1).padStart(2,'0'),campus,title].join('_').replace(/[<>:"/\\|?*]/g,'');
  const file=label+'.jpg';
  const tiles=fs.readdirSync('_build/vr/'+id).filter(n=>/^[frblud]_/.test(n));
  assert.ok([24,54].includes(tiles.length));
  const width=tiles.length===54?4608:2560;
  fs.copyFileSync('_build/spheres/'+id+'.jpg',dir+'/'+file);
  return {campus,group:group||'航拍',title,id,width,height:width/2,file};
});
fs.writeFileSync(dir+'/全景目录.json',JSON.stringify({source:src,projection:'equirectangular',entries},null,2));
const js=(await build({entryPoints:['preview/gallery.js'],write:false,bundle:true,format:'iife',minify:true,target:'es2022'})).outputFiles[0].text;
const out='dist/校园全景图库.html';
const html=fs.readFileSync('preview/gallery.html','utf8');
fs.writeFileSync(out,html+'<!-- '+fs.readFileSync('node_modules/three/LICENSE','utf8')+' -->');
// These optional stills come from the offline model, never from the panorama.
const comparisons={'92287307':'南门','92287306':'芙蓉广场','77843751':'晨磬广场',
  '77843754':'图书馆前庭','77843755':'新华都商学院','1780386153':'综合体育馆',
  '78164771':'新华都商学院','78073053':'博学广场','78073054':'致强田径场'};
for(const name of new Set(Object.values(comparisons))){
  const path='dist/'+name+'.jpg';
  if(fs.existsSync(path))fs.appendFileSync(out,'<script type="application/octet-stream" id="model-'+name+'">'+fs.readFileSync(path,'base64')+'</script>\n');
}
for(const entry of entries){
  const {id,file}=entry;
  entry.still=comparisons[id];
  fs.appendFileSync(out,'<script type="application/octet-stream" id="ph'+id+'">'+fs.readFileSync(dir+'/'+file,'base64')+'</script>\n');
}
fs.appendFileSync(out,'<script>window.photos='+JSON.stringify(entries).replaceAll('<','\\u003c')+';'+js.replace(/<\\?\/script/gi,'<\\/script')+'</script></body></html>');
console.log(entries.length,'scenes',fs.statSync(out).size,'bytes');
