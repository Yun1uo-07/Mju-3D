import {build} from 'esbuild'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const {outputFiles}=await build({entryPoints:['preview/plan-board.js'],globalName:'Campus',bundle:true,format:'iife',write:false,minify:true,target:'es2022'})
mkdirSync('dist',{recursive:true})
const plans=JSON.parse(readFileSync('survey/plans.json','utf8'))
function page(plan){
const data=JSON.stringify(plan).replaceAll('<','\\u003c')
return '<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>教学楼校对 · 闽大同游</title><style>body{height:100vh;height:100dvh;margin:0}'+readFileSync('preview/plan-board.css','utf8')+'</style><body><main id="pb-root"></main><script>'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'\nCampus.makeBoard(document.getElementById("pb-root"),'+data+')</script></body></html>'
}
writeFileSync('dist/教学楼校对.html',page(plans))
// The annotated handover stays local. Never include the field export in the public game.
const source=process.env.MJU_SURVEY_NOTES
if(plans.revision==='0.17'&&source&&existsSync(source)){
 const seed=JSON.parse(readFileSync(source,'utf8'))
 if(seed.meta!==plans.previousMeta||seed.items.length!==110)throw Error('反馈底图或条数不匹配')
 // Original notes cover typical floors. The first-floor B connectors have their own pins.
 seed.items.forEach((r,index)=>{
   const i=index+1
   if([1,2,22,23,36,37,79,80,81,72,73,74,75,76,77,78].includes(i))r.scope='one'
   else if([27,30,57,63,64,65,66,67,68,69,109].includes(i))r.scope='from'
   else r.scope='all'
 })
 writeFileSync('survey/教学楼继续标注-0.17.html',page({...plans,localSeed:seed}))
}
