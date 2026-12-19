import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const read = p => readFileSync(p,'utf8');
const meta=JSON.parse(read('output/campus_meta.json'));
const sources=[...readdirSync('output/scans').filter(s=>/\.(jpg|hdr)$/.test(s)).map(s=>'scans/'+s),'campus_meta.json',meta.exterior_glb,meta.walk_graph,
  ...Object.values(meta.indoor_buildings).map(b=>b.glb_file)].filter(Boolean);
const js = (await build({
  entryPoints:['preview/main.js'],alias:{icons:'lucide/dist/esm'},bundle:true,write:false,format:'iife',
  minify:true,legalComments:'inline',target:'es2022'
})).outputFiles[0].text;
let html=read('preview/index.html')
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,'')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('preview/style.css')+'</style>');
const pages=process.argv.includes('--pages');
const root=pages?'pages':'dist';
mkdirSync(root,{recursive:true});
const manifest={};
const embedded=sources.map(name=>{
  const data=gzipSync(readFileSync('output/'+name),{level:7});
  if(pages){
    const hash=createHash('sha256').update(data).digest('hex').slice(0,16);
    const file=hash+'.bin';
    manifest[name]=file;
    writeFileSync(root+'/'+file,data);
    return '<link rel="preload" href="'+file+'" as="fetch" crossorigin>';
  }
  return '<script type="application/octet-stream" id="asset-'+name+'">'+data.toString('base64')+'</script>';
}).join('\n');
const licenses=['three/LICENSE','lucide/LICENSE','three/examples/fonts/LICENSE']
  .map(path=>read('node_modules/'+path)).join('\n');
const client='<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';
if(pages){
  writeFileSync(root+'/.nojekyll','');
  html=html.replace('</head>',()=>embedded+'\n</head>');
}
const assets=pages?'<script type="application/json" id="campus-files">'+JSON.stringify(manifest)+'</script>'
  :'<meta id="embedded">'+embedded;
html=html.replace('<script type="module" src="./main.js"></script>',()=>[
  '<!-- '+licenses+' -->',assets,client
].join('\n'));
const file=root+(pages?'/index.html':'/漫游闽大.html');
writeFileSync(file,html);
console.log(file, (statSync(file).size/1048576).toFixed(1)+' MiB');
