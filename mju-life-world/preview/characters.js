import {createMascot} from './mascot.js'
import {egg} from './egg.js'

// Stable bits preserve earned stamps when the roster or its order changes.
export const cast=[
 {id:'mascot',name:'奶娃',color:'#f5be40',site:'field',place:'致强田径场',line:'热身完了，试试我的节奏。看到我挥手就跳！',stamp:'飞跃印',bit:2},
 {id:'egg',name:'奶蛋',color:'#ffdc59',site:'furong',place:'芙蓉广场',line:'我踮着脚，还是够不到镜头。你也挥挥手，让我看见你吧！',stamp:'奶黄印',bit:1}
]
export const role=id=>cast.find(c=>c.id===id)
export const peerSkin=p=>p.skin==='egg'?'egg':'mascot'
export function avatar(scene,id,footOnly=false){
 return id==='egg'?egg(scene,footOnly):createMascot(scene)
}
