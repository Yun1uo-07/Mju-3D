import {readFileSync,writeFileSync} from 'node:fs'
const shots=[
 ['entry','明达 5 号楼 · 从门外朝里看','门厅左侧服务窗的位置依据全景推定，等待现场核对。'],
 ['pass','通过闸机','站在通道中时，玻璃翼保持开启。'],
 ['street-04056','明达 5 号楼 · 入口台阶','从门外走上台阶，沿中央通道进楼。'],
 ['service','生管室 · 服务窗','公告架、台面和电脑为示意。'],
 ['inside-04014','立德 1 号楼','普通公寓按现有楼栋开间设计。'],
 ['inside-04015','立德 2 号楼','服务窗在另一侧，方向和设备数量待实拍确认。'],
 ['hall-night','明达 5 号楼 · 夜间','木格栅、条形灯、灰色铺装与玻璃门。']
]
const index=`<!DOCTYPE html><html lang="zh-CN"><meta name="viewport" content="width=device-width, initial-scale=1"><meta charset="utf-8"><title>闽大同游 · 回到公寓</title>
<style>body{margin:0;background:#f5f6f1;color:#1b3c38;font-family:system-ui,sans-serif}main{max-width:1110px;margin:auto;padding:22px}h1{margin:.25em 0;font-size:clamp(30px,5vw,50px);font-weight:650}p{color:#50625b;line-height:1.65;font-size:15px}b,a{font-size:14px;text-decoration:none;color:#11665d}header{display:flex;justify-content:space-between;gap:20px;margin:12px 0}section{display:grid;grid-template-columns:1fr 1fr;gap:18px}article:first-child{grid-column:1/-1}button{width:100%;display:block;border:0;padding:0;background:none;cursor:zoom-in}img{width:100%;display:block;border-radius:9px}h2{font-size:18px;margin:10px 0 0}article p{margin:4px 0 16px;font-size:14px}dialog{padding:0;border:none;max-width:98vw;background:none;cursor:zoom-out}dialog::backdrop{background:#061613e6}dialog img{max-height:93vh;object-fit:contain}@media(max-width:665px){section{grid-template-columns:1fr}main{padding:16px}}</style>
<main><header><b>闽大同游　/　0.6</b><a href="门厅补拍.html">打开补拍清单 ↗</a></header><h1>回到公寓</h1><p>游戏内实拍　·　按 J 选择「进明达5大厅」，按住 W 靠近闸机，按 V 切换视角。模拟通行无需摄像头。</p><section>${shots.map(([id,title,desc])=>'<article><button><img alt="'+title+'" src="data:image/jpeg;base64,'+readFileSync('preview-pages/'+id+'.jpg').toString('base64')+'"></button><h2>'+title+'</h2><p>'+desc+'</p></article>').join('')}</section>
<p>场景根据明达 5 号楼全景和用户描述制作，部分空间与材质为估算。</p></main>
<dialog><img alt="原图"></dialog><script>const d=document.querySelector("dialog");document.querySelectorAll("button").forEach(b=>b.onclick=()=>{d.firstChild.src=b.firstChild.src;d.showModal()});d.onclick=()=>d.close()</script></html>`
writeFileSync('dist/门厅实机预览.html',index)
