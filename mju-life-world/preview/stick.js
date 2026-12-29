// Keep the movement pointer independent of camera gestures on the canvas.
export function movementStick(surface,wake){
  const base=surface.querySelector('#stick-base'),knob=surface.querySelector('#stick-knob')
  const axis={right:0,forward:0,reset}
  let pointer=null,x=0,y=0,radius=0
  function reset(){
    if(pointer===null)return
    const id=pointer
    pointer=null
    if(surface.hasPointerCapture(id))surface.releasePointerCapture(id)
    axis.forward=axis.right=0
    surface.classList.remove('dragging','fast')
    knob.style.transform=''
    wake()
  }
  function move(e){
    if(e.pointerId!==pointer)return
    const dx=e.clientX-x,dy=e.clientY-y,length=Math.hypot(dx,dy)
    const t=Math.min(1,length/radius),scale=t*radius/(length||1)
    const force=Math.max(0,(t-.115)/.885)/(length||1)
    axis.right=dx*force;axis.forward=-dy*force
    knob.style.transform='translate3d('+dx*scale+'px,'+dy*scale+'px,0)'
    surface.classList.toggle('fast',t>.85)
    wake()
  }
  surface.addEventListener('pointerdown',e=>{
    if(pointer!==null||e.button!==0)return
    e.preventDefault()
    const rect=base.getBoundingClientRect()
    x=rect.left+rect.width/2;y=rect.top+rect.height/2;radius=rect.width*.394
    pointer=e.pointerId
    surface.setPointerCapture(pointer)
    surface.classList.add('dragging')
    move(e)
  })
  surface.addEventListener('pointermove',move)
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    surface.addEventListener(event,e=>{if(e.pointerId===pointer)reset()})
  }
  surface.oncontextmenu=e=>e.preventDefault()
  for(const event of ['resize','blur','pagehide'])window.addEventListener(event,reset)
  document.addEventListener('visibilitychange',reset)
  return axis
}
