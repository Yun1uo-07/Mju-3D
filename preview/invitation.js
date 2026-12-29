const $=id=>document.getElementById(id)

async function copyLink(field,button){
  try{
    if(!navigator.clipboard?.writeText)throw Error()
    await navigator.clipboard.writeText(field.value)
  }catch{
    field.focus();field.select();field.setSelectionRange(0,field.value.length)
    try{if(!document.execCommand('copy'))throw Error()}
    catch{button.textContent='长按链接复制';return}
  }
  button.textContent='已复制'
  setTimeout(()=>{button.textContent='复制邀请链接'},2000)
}

export async function invitePanel(room,panel,journal,close){
  const host=location.hostname==='127.0.0.1'
  const body=!room?
    '<div class="invite-steps"><p>当前是单机模式，先在电脑上开房。</p>'+
    '<ol><li>下载并解压 <a href="https://github.com/Yun1uo-07/Mju-3D/releases/latest/download/MJU-Life-World-LAN-win64.zip" target="_blank" rel="noopener noreferrer">Windows 联机包</a>，双击 <b>双击开房.cmd</b> 或 <b>Start-Room.cmd</b>。</li>'+
    '<li>保持黑色窗口打开。新开的游戏页面会自动显示二维码。</li>'+
    '<li>让好友连上能互访的同一网络，扫码进入。</li></ol>'+
    '<p>加入房间只要打开好友发来的链接。其他系统可按<a href="https://github.com/Yun1uo-07/Mju-3D/blob/main/docs/PLAY.md" target="_blank" rel="noopener noreferrer">教程</a>用源码开房。</p></div>':
    '<div id="lite-codes"><p role="status">正在准备二维码…</p></div>'
  panel('<section class="lite-invite"><small>'+(room?'局域网同游　/　最多 6 人':'单机模式')+'</small>'+
    '<h2>邀请好友</h2>'+body+
    '<div class="invite-footer"><button id="lite-back">返回足迹</button><button id="lite-play" class="go">'+(room?'进入校园':'继续单机')+'</button></div></section>')
  $('lite-back').onclick=journal
  $('lite-play').onclick=close
  $('lite-play').focus({preventScroll:true})
  if(!room)return
  const dest=$('lite-codes')
  try{
    const response=await fetch('invite',{cache:'no-store'})
    if(!response.ok)throw Error()
    const codes=await response.json()
    if(!dest.isConnected)return
    if(!codes.length){
      dest.innerHTML='<p>没有检测到局域网地址。请先连上 Wi-Fi 或开启热点，关闭开房窗口后重新开房。</p>'
      return
    }
    dest.innerHTML='<img alt="同游房间二维码"><div class="share-info"><strong>用手机扫码加入</strong>'+
      '<p>请连接同一局域网，用系统浏览器打开。'+(host?'开房窗口关闭后链接失效。':'')+'</p>'+
      '<select aria-label="选择电脑的网络地址"></select><input readonly aria-label="邀请链接" spellcheck="false">'+
      '<button id="lite-copy">复制邀请链接</button><span>校园网无法互访时，可改用自己的热点重新开房。</span></div>'
    const field=dest.querySelector('input'),choose=dest.querySelector('select'),img=dest.querySelector('img')
    codes.forEach((c,i)=>choose.add(new Option('地址 '+(i+1)+'  ·  '+new URL(c.url).hostname,i)))
    choose.hidden=codes.length<2
    const copy=$('lite-copy')
    choose.onchange=()=>{
      const c=codes[Number(choose.value)]
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(c.svg)
      field.value=c.url;copy.textContent='复制邀请链接'
    }
    choose.onchange()
    field.onclick=()=>field.select()
    copy.onclick=()=>copyLink(field,copy)
  }catch{
    dest.textContent=host?'请从开房窗口复制“邀请同学”一行的完整地址。':'请将浏览器地址栏中的完整房间链接分享给好友。'
  }
}
