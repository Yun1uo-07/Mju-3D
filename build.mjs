import './scripts/pack-survey.mjs'
import {webAssets} from './scripts/pack-web.mjs'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {docks} from './preview/driver-road.js'
mkdirSync('check',{recursive:true})
writeFileSync('runtime/docks.json',JSON.stringify(docks))
const text=p=>readFileSync(p,'utf8')
const input=JSON.parse(text('lite-assets/manifest.json'))
for(const [name,file] of Object.entries(input)){
 if(name.endsWith('.hdr')){delete input[name];continue}
 if(!/^[0-9a-f]{24}\.bin$/.test(file))throw Error('Invalid asset name: '+name)
 const hash=createHash('sha256').update(readFileSync('lite-assets/'+file)).digest('hex')
 if(hash.slice(0,24)!==file.slice(0,24))throw Error('Asset checksum failed: '+name)
}
const js=(await build({entryPoints:['preview/main.js'],alias:{icons:'lucide/dist/esm'},bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2022'})).outputFiles[0].text
const licenses=['three/LICENSE','lucide/LICENSE','three/examples/fonts/LICENSE'].map(p=>text('node_modules/'+p)).join('\n')
const plans=gzipSync(readFileSync('survey/plans.json')).toString('base64')
const template=text('recovered-runtime/template.html').replace(/@media \(max-width:850px\) \{(\s+#fullscreen)/,'@media (pointer:coarse),(max-width:850px) {$1').replace('</head>','<style>'+text('preview/lite.css')+text('preview/team.css')+text('preview/world.css')+text('preview/driver.css')+text('preview/campus-life.css')+text('preview/daily.css')+text('preview/outings.css')+text('preview/commons.css')+text('preview/term.css')+text('preview/plan-board.css')+'</style><script id="teaching-plans" type="application/octet-stream">'+plans+'</script></head>').replace('__MJU_GAME_BUNDLE__',()=>js.replace(/<\/script/gi,'<\\/script'))+'\n<!--\n'+licenses.replaceAll('-->','-- >')+'\n-->'
mkdirSync('dist/web',{recursive:true})
const html=payload=>template.replace('<!-- MJU_EMBEDDED_ASSETS -->',()=>payload)
const {manifest,sizes,zones}=webAssets(input)
const layout='<script type="application/json" id="campus-layout">'+JSON.stringify({sizes,zones})+'</script>'
let size=0,mobile=0
const embedded=Object.entries(manifest).map(([name,file])=>{
 const path='dist/web/'+file
 if(!name.startsWith('props-')&&!name.startsWith('field-'))mobile+=sizes[name]
 if(!name.startsWith('props-'))size+=statSync(path).size
 return '<script type="application/octet-stream" id="asset-'+name+'">'+readFileSync(path).toString('base64')+'</script>'
}).join('\n')
const single='dist/MJU-Life-World.html'
writeFileSync(single,html(layout+embedded))
writeFileSync('dist/1B到二教.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<title>1B 到二教 · 实拍路线</title>
<a href="./MJU-Life-World.html#walk1B">进入 1B 到二教的实拍路线</a>
<script>location.replace(document.querySelector('a').href)</script></html>`)
writeFileSync('dist/一教洗手间.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<title>一教 · 洗手间与饮水点</title>
<a href="./MJU-Life-World.html#walk1W">查看一教洗手间与饮水点</a>
<script>location.replace(document.querySelector('a').href)</script></html>`)
const page=html(layout+'<script type="application/json" id="campus-files">'+JSON.stringify(manifest)+'</script>')
writeFileSync('dist/web/index.html',page)
const gz=gzipSync(page,{level:8})
writeFileSync('dist/web/index.html.gz',gz)
writeFileSync('dist/manifest.json',JSON.stringify(manifest,null,1))
console.log('HTML',statSync(single).size,'LAN first visit',size+gz.length,'Mobile core',mobile+gz.length)
