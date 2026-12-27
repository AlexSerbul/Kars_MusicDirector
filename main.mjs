import {selectThemes,selectedThemes} from './composer.mjs'
import {prepareSamples} from './instruments.mjs'
import {channel, command, empty, maxBytes, valid, validFile} from './channel.mjs'
import {director} from './score.mjs'
import {isPublic} from './library.mjs'
import {mountPlaylist} from './hud.mjs'

const id = 'kars-music-director'
const key = 'timeline'
let session

async function read(file, signal) {
  if (!validFile(file)) throw Error()
  const url = isPublic(file) ? new URL('./audio/'+file,import.meta.url) : foundry.utils.getRoute('music/' + file)
  const response = await fetch(url, {signal, mode:'same-origin', redirect:'error'})
  if (!response.ok || Number(response.headers.get('content-length')) > maxBytes) throw Error()
  return response.arrayBuffer()
}

export function connect(g, readAudio=read) {
  void prepareSamples()
  const clock = () => g.time.serverTime
  const connected = () => g.socket?.connected === true
  const canControl = () => g.user?.isActiveGM===true && g.user.isGM!==false && connected()
  const player = channel({clock, read:readAudio, volume:g.settings.get(id,'volume'), muted:g.settings.get(id,'muted')})
  let uncertain = false, pending = Promise.resolve()
  function enqueue(task) {
    const result=pending.then(task)
    pending=result.catch(()=>{})
    return result
  }
  // A blocked AudioContext needs a trusted gesture on this browser. Gestures
  // unlock sound only, never request a table command or change the anchor.
  function follow() {
    if(typeof AudioContext==='undefined')return
    const p=player.status()
    if(!p.enabled && !p.state.paused)void player.enable().catch(()=>{})
  }
  function receive(value) {
    if (!valid(value)) { uncertain = true; return }
    if(player.accept(value))follow()
  }
  receive(g.settings.get(id,key))
  async function refresh() {
    if (!connected()) return
    // settings.get is a local cache. Re-read only this public document after
    // missed updates. Do not rely on a peer claiming to speak for the GM.
    try {
      const docs = await g.settings.storage.get('world').documentClass.getDocuments({key:id+'.'+key})
      const entry = docs.find(d => d.key === id+'.'+key)
      const stored = entry?.value
      const value = entry ? (typeof stored === 'string' ? JSON.parse(stored) : stored) : empty
      if (!valid(value)) throw Error()
      receive(value)
      uncertain = false
    } catch {
      receive(g.settings.get(id,key))
      uncertain = true
    }
    player.tick()
  }
  async function send(next) {
    if (!canControl()) throw Error()
    const before = player.status().state
    const local = g.settings.get(id,key)
    if (!valid(local) || local.seq > before.seq) { receive(local); throw Error() }
    if (!valid(next) || next.seq!==before.seq+1) throw Error()
    await g.settings.set(id,key,next)
    receive(g.settings.get(id,key))
    if (player.status().state.seq !== next.seq) throw Error()
  }
  const state=()=>player.status().state
  const conductor=director({game:g,clock,canControl,state,send:(plan,rebuild)=>enqueue(()=>{
    // Rebase cue changes on a selection or Quiet that completed in flight.
    const before=state()
    if(before.seq+1===plan.seq)return send(plan)
    if(before.paused || !conductor.check().active)return
    return send(rebuild(before))
  })})
  function choose(axis,value){
    return enqueue(()=>{
      if(!canControl() || !['location','mood'].includes(axis))throw Error()
      const s=state(), [,place,mood]=selectedThemes(s)
      return send(selectThemes(s,axis==='location'?value:place,axis==='mood'?value:mood,clock()))
    })
  }
  function rearm(){
    if(canControl() && [2,3].includes(state().v) && !state().paused && !conductor.check().active)
      void conductor.start(true).catch(()=>{})
  }
  rearm()
  async function publish(action,value) {
    if (!canControl()) throw Error()
    if (!['silence','restore','quiet'].includes(action)) conductor.manual()
    await enqueue(()=>send(command(state(),action,value,clock())))
  }
  const save = (gain, muted) => {
    if(!canControl())throw Error()
    void g.settings.set(id,'volume',gain)
    void g.settings.set(id,'muted',muted)
  }
  const connection = () => !connected() ? 'Offline · local playback' :
    uncertain ? 'Snapshot unverified' : 'Table clock'
  return {clock,follow,rearm,choose,player, receive, canControl, refresh, publish, save, connection,conductor}
}

if (typeof Hooks !== 'undefined') Hooks.once('init', () => {
  game.settings.register(id,key,{scope:'world', config:false, type:Object, default:{...empty},
    onChange:value => session?.receive(value)})
  game.settings.register(id,'volume',{scope:'client', config:false, type:Number, default:0.7})
  game.settings.register(id,'muted',{scope:'client', config:false, type:Boolean, default:false})
  Hooks.on('renderPlaylistDirectory', (_app,element)=>mountPlaylist(element,session))
})

if (typeof Hooks !== 'undefined') Hooks.once('ready', () => {
  session = connect(game)
  mountPlaylist(ui.playlists?.element ?? document.querySelector('#playlists'),session)
  const volume=()=>session.player.setGlobal(game.audio.globalMute ? 0 : game.settings.get('core','globalPlaylistVolume'))
  volume()
  const wake = () => { session.player.tick(); void session.refresh() }
  game.socket?.on('connect', async () => {
    await session.refresh()
    session.player.retry(false)
    session.rearm()
  })
  for(const name of ['pointerdown','keydown','touchend','click']){
    window.addEventListener(name,event=>{if(event.isTrusted)session.follow()},{capture:true,passive:true})
  }
  window.addEventListener('pageshow', wake)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })
  game.socket?.on('disconnect', session.conductor.manual)
  setInterval(()=>{ volume(); session.conductor.check(); session.player.tick() }, 1000)
  setInterval(session.refresh, 60000)
  session.follow()
})
