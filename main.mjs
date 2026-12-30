import {registerUpload} from './upload.mjs'
import {loadPack} from './library.mjs'
import {connect} from './director.mjs'
import {empty} from './playback.mjs'

const id='kars-music-director',key='mix'
const mounts=new Map()
let app,opened=false,ready=false,request,folder,message='Loading music library…'
function paint(record){
 record.dispose?.()
 const body=record.box.lastElementChild
 body.replaceChildren()
 if(app)record.dispose=app.core.hud(body,app.session)
 else{
  const text=document.createElement('p')
  text.textContent=game.user.isGM?message:'Waiting for the GM to select a music library.'
  body.append(text)
 }
}
function prune(){
 for(const [host,r] of mounts)if(!r.box.isConnected){r.dispose?.();mounts.delete(host)}
}
export function mount(element){
 const list=element?.querySelector?.('.directory-list')
 if(!list)return
 const host=list.parentElement,old=mounts.get(host)
 if(old?.box.nextElementSibling===list)return
 old?.dispose?.();old?.box.remove()
 const box=document.createElement('details')
 box.className='kmd-folder';box.open=opened
 box.innerHTML='<summary class="folder-header"><i class="fa-solid fa-folder"></i><span>Music Director</span><i class="fa-solid fa-chevron-right"></i></summary><div class="kmd-body"></div>'
 box.ontoggle=()=>{opened=box.open}
 list.before(box)
 const record={box}
 mounts.set(host,record);paint(record)
}
function redraw(){prune();for(const r of mounts.values())paint(r)}
const follow=()=>{if(app?.audio.value.id&&!app.audio.enabled)void app.audio.enable().catch(()=>{})}
async function select(value,changed=false){
 if(!ready)return
 request?.abort()
 const job=request=new AbortController()
 folder=value

 app?.dispose();app=null
 message=value?'Opening music library…':'Upload a prepared music folder or select one already on the server in Configure Settings → Kars · Music Director.'
 redraw()
 try{
  // A pack change ends the old transport, including when returning to a previous folder.
  if(changed&&game.user.isActiveGM&&game.user.isGM&&game.socket.connected){
   const previous=game.settings.get(id,key)
   if(previous.id)await game.settings.set(id,key,{...empty,seq:previous.seq+1})
  }
  if(!value||job.signal.aborted)return
  const data=await loadPack(value,AbortSignal.any([job.signal,AbortSignal.timeout(30000)]))
  if(job.signal.aborted)return
  app=connect(game,data)
  redraw();void app.step();follow()
 }catch(e){
  if(job.signal.aborted)return
  app?.dispose();app=null
  message='Music library unavailable. '+(e.message?.startsWith('Invalid library')?e.message:'Select the folder containing library.json in Configure Settings.')
  if(game.user.isGM)ui.notifications?.warn(message)
  redraw()
 }
}
Hooks.once('init',()=>{
 registerUpload(id)
 game.settings.register(id,'library',{name:'Music Library',hint:'Choose a server folder containing library.json, or use Upload Music Folder to transfer and select a local library. Saving a different folder stops the current music for everyone.',scope:'world',config:true,type:String,default:'',filePicker:'folder',onChange:v=>select(v,true)})
 game.settings.register(id,'light',{scope:'client',config:true,name:'Reduce Music Director downloads',hint:'Use synchronized crossfades and skip separate instrument downloads.',type:Boolean,default:false})
 game.settings.register(id,key,{scope:'world',config:false,type:Object,default:{...empty},onChange:v=>app?.receive(v)})
 Hooks.on('renderPlaylistDirectory',(_,el)=>mount(el))
})
Hooks.once('ready',()=>{
 ready=true
 mount(ui.playlists?.element??document.querySelector('#playlists'))
 void select(game.settings.get(id,'library'))
 for(const name of ['pointerdown','keydown','touchend','click'])window.addEventListener(name,e=>{if(e.isTrusted)follow()},{capture:true,passive:true})
 game.socket.on('disconnect',()=>app?.disconnect())
 async function refresh(){
  if(!game.socket.connected)return
  let live=game.settings.get(id,'library')
  try{
   const docs=await game.settings.storage.get('world').documentClass.getDocuments({key:id+'.library'})
   const item=docs.find(d=>d.key===id+'.library')
   if(item&&typeof item.value==='string')live=item.value.startsWith('"')?JSON.parse(item.value):item.value
  }catch{}
  if(live!==folder||(!app&&live))await select(live)
  await app?.refresh()
 }
 game.socket.on('connect',async()=>{await refresh();void app?.step();follow()})
 setInterval(()=>{void app?.step()},300)
 setInterval(refresh,60000)
 setInterval(()=>{prune();follow()},2000)
})
