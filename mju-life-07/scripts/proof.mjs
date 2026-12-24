import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const labels={mingda:'明达 5 号楼',dormCourt:'明达内院','04047':'菊园餐厅',song:'松园餐厅',huang:'篁园餐厅',mei:'梅园餐厅',river:'钟楼南路看栈道',gallery:'教学楼连廊',gate:'南门'}
const report=n=>JSON.parse(readFileSync('check/'+n+'.json'))
const a=report('before'),b=report('final')
const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>闽大同游 · 生活区</title>
<style>body{max-width:1080px;padding:18px;margin:auto;background:#f5f5ef;color:#1b3830;font:16px system-ui}a{color:inherit}b{color:#137564}h1{font-size:30px}h2{margin:34px 0 8px;font-size:19px}p{color:#476055;line-height:1.65}section{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}img{display:block;width:100%;border-radius:8px}div{min-width:0}span{display:block;font-size:14px;margin-bottom:6px}small{margin:0 8px;color:#567268} @media(max-width:660px){section{grid-template-columns:1fr}}</style>
<b>闽大同游　/　0.4</b>
<h1>从食堂到青芝河</h1>
<p><a href="../dist/MJU-Life.html">进入游戏</a>　·　<a href="../dist/补拍路线.html">实地补拍地图</a></p>
<section>${[['home-04044','第一食堂 · 松园'],['home-04045','第二食堂 · 篁园'],['home-04046','第三食堂 · 梅园'],['home-04047','第四食堂 · 菊园'],['home-04014','立德 1 号楼'],['home-04039','明达 4 号楼'],['home-04034','求实 3 号楼'],['home-04056','明达 5 号楼'],['walk-boardwalk','群芳栈道西端'],['walk-riverEast','栈道东段'],['night-east','夜间扶手灯'],['night-mei','梅园夜景']].map(([id,name])=>'<div><span>'+name+'</span><a href="'+id+'.jpg"><img src="'+id+'.jpg"></a></div>').join('')}</section>
<h2>固定机位对照</h2>
<p>Edge 断网打开，1320 × 760 像素，AMD Radeon 集成显卡。每处预热 1.8 秒后测约 4.2 秒。室外光照、物体遮挡与显卡负载都会影响帧率。</p>
${Object.keys(labels).map(id=>'<h2>'+labels[id]+'</h2><section>'+[a,b].map((d,i)=>{const v=d.spots.find(o=>o.id===id);return '<div><span>0.'+(i+3)+'　'+v.fps+' 帧/秒 <small>'+Math.round(v.faces/1000)+' 千三角面</small></span><a href="'+d.version+'-'+id+'.jpg"><img loading="lazy" src="'+d.version+'-'+id+'.jpg"></a></div>'}).join('')+'</section>').join('')}</html>`
writeFileSync('preview-pages/index.html',html)
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({offline:true,viewport:{width:393,height:852}})
 await page.goto(pathToFileURL('dist/补拍路线.html').href)
 assert.equal(await page.locator('input').count(),37)
 for(let i=0;i<5;i++){
  await page.locator('button').nth(i).click()
  const el=page.locator('section:visible')
  await el.locator('label').first().click()
  assert.ok(await el.locator('input').first().isChecked())
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 }
 await page.reload()
 assert.equal(await page.locator('input:checked').count(),5)
 await page.screenshot({path:'preview-pages/guide.jpg',quality:91})
 await page.goto(pathToFileURL('preview-pages/index.html').href)
 const pics=await page.evaluate(async()=>{for(const im of document.images){im.loading='eager';await im.decode()}return document.images.length})
 assert.equal(pics,30)
 console.log('37 stops / 5 views / 30 screenshots verified.')
}finally{await browser.close()}
