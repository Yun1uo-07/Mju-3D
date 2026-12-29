// Record input times in room milliseconds, not arrival times of network packets.
export function createHeat(room,id,start,dir,laneDelta){
  const jumps=[]
  let startAt=0,submitted=false
  function elapsed(){
    const a=room.state?.activity
    if(!startAt&&a?.id===id&&a.start)startAt=a.start
    return startAt?room.now()-startAt:-Infinity
  }
  function height(ms){
    for(let i=jumps.length-1;i>=0;i--){
      const t=(ms-jumps[i])/1000
      if(t>=0)return Math.max(0,3.92*t-5.3*t*t)
    }
    return 0
  }
  return {id,start,dir,laneDelta,last:0,elapsed,height,
    jump(){
      const ms=Math.round(elapsed())
      if(ms<0||ms>=50000/5.4||ms-(jumps.at(-1)??-Infinity)<740)return
      jumps.push(ms)
    },
    sample(){
      const ms=elapsed()
      return {distance:Math.min(50,Math.max(0,ms*.0054)),lift:height(ms)}
    },
    submit(){
      if(!submitted&&elapsed()>50000/5.4+180)submitted=room.act('finish',{id,jumps:[...jumps]})
    }
  }
}
