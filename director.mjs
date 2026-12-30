import {createCore,recognize} from './core.mjs'
import {createMusic} from './music.mjs'
import {empty,createPlayback} from './playback.mjs'
const id='kars-music-director',key='mix'
const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
export function connect(g,{pack,base,stamp}){
 const {places}=pack,core=createCore(places),music=createMusic(pack,base)
 const {track,rank,next,plan}=music
 const {playback,snapshot,valid}=createPlayback(music,pack.tracks.length)
 let disposed=false
 const clock=()=>g.time.serverTime, canControl=()=>!disposed&&g.socket.connected===true&&g.user.isActiveGM===true&&g.user.isGM===true
 const audio=playback(clock,()=>g.audio?.globalMute?0:g.settings.get('core','globalPlaylistVolume')??1,()=>!pack.analysis||g.settings.get(id,'light')===true)
 let s={v:3,seed:0,paused:true,stopAt:0,quiet:false,themes:[[0,0,0]],marks:[[0,0,0,0]],vectors:[[0,0,0,0,0,0,0,0,0]]}
 let history=[],pending=Promise.resolve(),lastScene,unsub,hold='',wait=0,busy=false,wasGM=false,problem=''
 const field=()=>core.moodState(s,clock())
 const guard=()=>{if(!canControl())throw Error('Active GM required')}
 const signature=()=>[s.localPlace,s.themes.at(-1),s.vectors.at(-1),s.marks.at(-1)[1],s.marks.at(-1)[3],s.quiet].join('/')
 function receive(v){
  if(disposed||!v)return
  if(v.stamp!==stamp){if(!audio.value.id)audio.receive({...empty,seq:v.seq});return}
  audio.receive(v)
  if(!canControl())s={...s,paused:!audio.value.id,quiet:audio.value.quiet}
 }
 function send(fn){
  guard()
  const job=pending.then(async()=>{
   guard()
   const raw=g.settings.get(id,key)
   const before=raw.stamp===stamp?raw:{...empty,seq:raw.seq}
   if(!valid(before)||before.seq<audio.value.seq)throw Error('Stale state')
   const value={...fn(before),stamp,seq:before.seq+1}
   if(!valid(value))throw Error('Invalid mix')
   await g.settings.set(id,key,value)
   receive(value)
  })
  pending=job.catch(()=>{})
  return job
 }
 const conductor=core.director({game:g,clock,canControl,state:()=>s,send:async next=>{
  guard()
  const a=next.swells?.at(-1)
  const fresh=a&&a!==s.swells?.at(-1)
  s=next;wait=clock()+450
  if(fresh&&!field().off&&audio.value.id){
   const pulse=[clock()+300,a[1],a[2]]
   await send(v=>v.id?{...v,pulse}:v)
  }
 }})
 function scene(){
  const api=canControl()?core.provider(g)?.music:null
  if(api===lastScene)return
  unsub?.();unsub=null;lastScene=api
  const update=value=>{if(canControl()&&lastScene===api){s={...s,localPlace:recognize(value,places)};wait=clock()+350}}
  s={...s,localPlace:0}
  if(api?.version===1&&typeof api.scene==='function'&&typeof api.onScene==='function'){
   unsub=api.onScene(update);update(api.scene())
  }
 }
 async function tick(){
  audio.tick();scene()
  if(!canControl()){wasGM=false;conductor.manual();return}
  if(busy)return
  if(!wasGM){
   wasGM=true
   if(audio.value.id){s={...s,paused:false,quiet:audio.value.quiet};await conductor.start(true)}
  }
  if(s.paused||clock()<wait)return
  const prev=audio.value,x=snapshot(prev,clock())
  if(x.p)return
  const f=field(),lift=s.marks.at(-1)[3],list=rank(f,s.quiet,lift)
  let candidate=list[0]
  const current=list.find(t=>t.id===x.id)
  const left=x.id?track(x.id).last-x.position:0
  const rotate=x.id&&(left<=38||clock()-x.at>=180000)
  if(rotate)candidate=next(list,x,history,x.position+8)
  else if(current&&(candidate.id===x.id||signature()===hold||candidate.score-current.score<5))return
  if(current&&!rotate&&s.swells?.length&&clock()-s.swells.at(-1)[0]<8500){
   const stable=rank(core.moodState({...s,swells:[]},clock()),s.quiet,lift)
   if(stable[0].score-stable.find(t=>t.id===x.id).score<5)return
  }
  const target=candidate.id
  const p=x.id&&left>12?plan(x.id,target,x.position+Math.min(rotate?12:6,Math.max(1,left-18))):null
  busy=true
  try{
   await send(before=>{
    if(prev.seq!==before.seq||s.paused)throw Error('Superseded')
    return p?{id:x.id,at:x.at,offset:x.offset,p,quiet:s.quiet}:
     {id:target,at:clock()+1300,offset:track(target).first,p:null,quiet:s.quiet}
   })
   if(x.id)history=[x.id,...history].slice(0,6)
   hold=rotate?signature():''
   problem=''
  }finally{busy=false}
 }
 const session={clock,canControl,conductor,player:{enable:audio.enable,retry(){},status:()=>({state:s,enabled:audio.enabled})},
  async choose(k,v){guard();s=core.changeChoice(s,k,v,clock());wait=clock()+450;hold=''},
  async publish(k){
   guard()
   if(k==='stop'){
    conductor.manual();s={...s,paused:true,quiet:false};hold='';history=[]
    try{await send(()=>empty)}catch(e){wasGM=false;throw e}
   }else if(k==='quiet'){
    await send(v=>({...v,quiet:!v.quiet}));s={...s,quiet:audio.value.quiet};hold=''
   }
  },
  hint:()=>problem||(!canControl()?'Following the active GM':field().off?'Scene and event cues disabled':s.themes[0][1]?'Manual location':places[s.localPlace-14]?.[0]||'No recognized public location'),
  paint(put,q){
   const x=snapshot(audio.value,clock()),t=x.id?track(x.id):null,f=field(),p=x.p
   const pos=Math.max(0,x.position),label=core.locations[s.themes[0][1]||(!f.off&&s.localPlace)||0]
   put('track',t?.title||pack.title);put('state',audio.status)
   put('tone',t?.tags.join(' · ')||'');put('mood',canControl()?core.moodTitle(f.live):'')
   q('phrase').hidden=!p;put('phrase',p?'Next · '+track(p.to).title:'')
   put('clock',t?fmt(pos)+' / '+fmt(t.duration):'Ready')
   put('next',audio.value.quiet?'Quiet':p?'Transition':canControl()&&f.cue===2?'Combat · '+({3:'Trivial',6:'Low',10:'Moderate',15:'Severe',19:'Extreme'}[s.marks.at(-1)[3]]??'Unrated'):'')
   q('bar').style.width=(t?Math.min(100,pos/t.duration*100):0)+'%'
   const context=q('track').closest('.md-card').querySelector('header strong')
   context.textContent=canControl()&&label!=='Auto'?label:pack.title
   put('scene',canControl()?label:'Shared playback');put('lead',t?.title||'—')
   put('rhythm',t?.tags.join(' · ')||'—');put('input',canControl()&&conductor.check().active?'PF2ePlus':'Table')
   q('private').parentElement.hidden=true;put('cache',pack.tracks.length+' recordings');put('sync','Server clock')
   q('track').closest('.md-card').querySelector('.md-field').hidden=!canControl()
  }}
 async function refresh(){
  try{
   const docs=await g.settings.storage.get('world').documentClass.getDocuments({key:id+'.'+key})
   const value=docs.find(d=>d.key===id+'.'+key)?.value
   receive(typeof value==='string'?JSON.parse(value):value)
  }catch{receive(g.settings.get(id,key))}
 }
 receive(g.settings.get(id,key));scene()
 function step(){return tick().catch(e=>{problem='Could not update mix. Retrying…';wait=clock()+2500;console.warn(id,e)})}
 return {core,session,receive,audio,step,refresh,dispose(){disposed=true;this.disconnect();audio.dispose()},disconnect(){wasGM=false;conductor.manual();unsub?.();lastScene=undefined;unsub=null}}
}
