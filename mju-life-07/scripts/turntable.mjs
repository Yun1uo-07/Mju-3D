import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const js=(await build({entryPoints:['preview/turntable.js'],bundle:true,write:false,minify:true,legalComments:'inline'})).outputFiles[0].text
const filename='dist/小黄动作预览.html'
const poses={Idle:'待机',Walk:'走路',Run:'跑步',Wave:'挥手',Ride:'骑行'}
writeFileSync(filename,`<!doctype html><html lang="zh"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>小黄 · 闽大同游</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#183932;background:radial-gradient(ellipse at 50% 51%,#fffdf6,#f3f0e6);font-family:'Microsoft YaHei',sans-serif;height:100svh;display:grid;grid-template-rows:auto 1fr auto auto;overflow:hidden}
header,nav,section{display:flex;align-items:center;gap:6px}header{justify-content:space-between;padding:24px 4vw 0}
h1{font-size:24px;margin:0;letter-spacing:2px}small{font-size:12px;letter-spacing:1px;font-weight:500;display:block;color:#658176}
main{position:relative;min-height:0}canvas{position:absolute;width:100%;height:100%;touch-action:none;cursor:grab}
nav{justify-content:center;background:#fff9;box-shadow:0 4px 28px #25210c09;border-radius:26px;padding:5px;margin:auto}
button{border-radius:20px;background:none;border:0;cursor:pointer;font:inherit;font-size:15px;color:inherit;padding:10px 19px;white-space:nowrap}
button:hover{background:#18393210}button[aria-pressed=true]{background:#1a4a3d;color:white}
section button{font-size:14px;padding:8px 11px;background:#ffffff90}footer{text-align:center;padding:18px 0 27px;font-size:13px;letter-spacing:1px;color:#657067}
@media(max-width:590px){button{padding:9px 10px;font-size:13px}nav,section{gap:2px}section button{padding:8px 6px;font-size:12px}footer{font-size:11px}h1{font-size:21px}small{font-size:10px}}
</style><header><h1>小黄<small>闽大同游　/　06</small></h1><section><button data-view="0">正面</button><button data-view="1">侧面</button><button data-view="2">背面</button><button id="pause">暂停</button></section></header>
<main><canvas aria-label="拖动旋转三维角色"></canvas></main><nav>${Object.entries(poses).map(([k,v])=>'<button data-pose="'+k+'">'+v+'</button>').join('')}</nav>
<footer>拖动旋转　·　滚轮或双指缩放</footer>
<!-- ${readFileSync('../node_modules/three/LICENSE','utf8')} -->
<script id="model" type="application/octet-stream">${readFileSync('UE/MJU-Mascot.glb').toString('base64')}</script><script>${js.replace(/<\/script/gi,'<\\/script')}</script></html>`)
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({offline:true,viewport:{width:1100,height:830}})
 const log={errors:[],external:[],poses:[]}
 p.on('pageerror',e=>log.errors.push(e.message))
 p.on('request',req=>{if(/^http/.test(req.url()))log.external.push(req.url())})
 await p.goto(pathToFileURL(filename).href)
 await p.waitForSelector('main[data-pose="Idle"]')
 await p.waitForTimeout(470);await p.screenshot({path:'preview-pages/turntable.jpg',quality:95})
 for(const k of Object.keys(poses)){
  await p.click('button[data-pose="'+k+'"]')
  await p.waitForTimeout(320)
  log.poses.push(await p.locator('main').getAttribute('data-pose'))
 }
 await p.setViewportSize({width:375,height:774});await p.click('#pause')
 assert.equal(await p.locator('#pause').innerText(),'播放')
 await p.click('[data-view="1"]')
 await p.waitForTimeout(220)
 await p.screenshot({path:'preview-pages/turntable-mobile.jpg',quality:93})
 assert.equal(await p.evaluate(()=>document.body.scrollWidth),375)
 assert.deepEqual(log.poses,Object.keys(poses));assert.equal(log.errors.length+log.external.length,0)
 writeFileSync('check/turntable.json',JSON.stringify(log))
 console.log(log)
}finally{await b.close()}
