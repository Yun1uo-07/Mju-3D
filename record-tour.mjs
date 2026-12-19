import {chromium} from 'playwright-core';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {build} from 'esbuild';
mkdirSync('_build',{recursive:true});
mkdirSync('dist',{recursive:true});
const source=readFileSync('preview/main.js','utf8');
const arcades=process.argv.includes('--arcades');
const campus=process.argv.includes('--campus');
const movie=campus?'dist/漫游闽大·校园巡游.mp4':arcades?'dist/风雨连廊与博学广场.mp4':'dist/南门至芙蓉广场.mp4';
// Duration in frames, optional starting distance along the third-person path.
const scenes=campus?[
  ['overview',84],['gate',72],['furong',72],['04051',84],['04043',96],
  ['chime',90],['gallery',84,8],['04011',84],['libraryCourt',96],
  ['boxue',72],['residence',84],['river',90]
]:arcades?[
  ['gallery',64],['gallery',87,11],['gallery23',46],['road1b',92,26],
  ['boxue',74],['libRoad',98,23],['boxue',88,0],['libraryLobby',78,40],
  ['04013',82]
]:[['gate',48],['walk',67],['fountain',52],['avenue',49],['arrive',109],['tablet',42]];
const exe=process.env.FFMPEG_PATH||execFileSync('python',['-X','utf8','-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8'}).trim();
const encoder=spawn(exe,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-vcodec','libx264','-pix_fmt','yuv420p','-crf','17','-preset','veryfast','-movflags','+faststart',movie],{windowsHide:true,stdio:['pipe','ignore','inherit']});
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(m.type()==='error') console.error(m.text())});
  // Drive the actual tour and renderer on a fixed timestep for a consistent framerate.
  const code=source.replace("requestAnimationFrame(tick);","")
      .replace('if(dirty)adapt((now-lastDraw)/1000);','')
      .replace('tick(performance.now());',`
      let stamp=5000;
      window.frame=(part,i,walkFrom)=>{
        if(${campus} && walkFrom==null){
          if(i===0)jump(part,true);
          const id=part, {eye,look}=views[id];
          const count=${JSON.stringify(Object.fromEntries(scenes))}[part];
          const t=i/(count-1), s=t-.5;
          const arc=['boxue','gate','furong'].includes(id)?.083:
                    id==='04051'?.21:id==='libraryCourt'?.18:.30;
          const rel=vec(...eye).sub(vec(...look));
          rel.applyAxisAngle(vec(0,1,0),arc*s*(id==='chime'||id==='04043'?-1:1));
          camera.position.copy(rel.multiplyScalar(1-.16*s)).add(orbit.target);
          if(id==='river' && i===0)document.querySelector('[data-time="sunset"]').click();
          wake();stamp+=1000/24;tick(stamp);
          return canvas.toDataURL('image/jpeg',.955).split(',')[1];
        }
        if(${arcades||campus}){
          if(i===0){
            jump(part,true);
            if(walkFrom!=null){
              walker.enter(part);
              for(const code of ['KeyW','ShiftLeft'])document.body.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
              for(let j=0;j<Math.round(walkFrom/(4.95*.06));j++)walker.step(.06);
            }
          }
          if(walkFrom==null)camera.position.lerp(orbit.target,.00118);
          wake();stamp+=1000/24;tick(stamp);
          return canvas.toDataURL('image/jpeg',.955).split(',')[1];
        }
        if(i===0){
          if(part==='gate')jump('gate',true);
          if(part==='walk'){jump('gate',true);walker.enter('gate')}
          if(part==='fountain'||part==='avenue'||part==='arrive'){
            if(walker.active)walker.leave();
            jump('gate',true);walker.enter('gate');$('guide').click();
            const count=part==='fountain'?216:part==='avenue'?466:1033;
            for(let j=0;j<count;j++)walker.step(.062);
          }
          if(part==='tablet'){jump('tablet',true)}
        }
        if(part==='gate'||part==='tablet')camera.position.lerp(orbit.target,part==='gate'?.0008:.0017);
        if(part==='walk' && i===9)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));
        if(part==='arrive' && i===72)document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',bubbles:true}));
        if(part==='arrive' && i===98)document.body.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}));
        wake();stamp+=1000/24;tick(stamp);
        return canvas.toDataURL('image/jpeg',.955).split(',')[1];
      };
      tick(stamp);`);
  const bundle=(await build({bundle:true,write:false,format:'iife',target:'es2022',
    alias:{icons:'lucide/dist/esm'},
    stdin:{resolveDir:process.cwd()+'/preview',contents:code}
  })).outputFiles[0].text;
  await p.route('**/*',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/preview/')return route.fulfill({contentType:'text/html',body:readFileSync('preview/index.html','utf8')
      .replace(/<script type="importmap">[\s\S]*?<\/script>/,'')
      .replace('<script type="module" src="./main.js"></script>','')});
    if(path==='/preview/style.css'||/^\/output\/(?:[\w-]+\.(?:json|glb)|scans\/[\w-]+\.(?:jpg|hdr))$/.test(path))return route.fulfill({path:'.'+path});
    return route.abort();
  });
  await p.goto('http://localhost/preview/');
  await p.addScriptTag({content:bundle});
  await p.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000});
  for(const [part,len,walkFrom] of scenes){
    for(let i=0;i<len;i++){
      const bytes=Buffer.from(await p.evaluate(([key,index,start])=>window.frame(key,index,start),[part,i,walkFrom]),'base64');
      if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain');
      if(i===Math.floor(len/2))writeFileSync('_build/film-'+part+(walkFrom==null?'':'-walk')+'.jpg',bytes);
    }
    console.log('Rendered',part);
  }
}finally{await browser.close();encoder.stdin.end();console.log('Encoding status',await once(encoder,'exit'))}
