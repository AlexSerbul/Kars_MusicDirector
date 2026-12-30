export const extraGestures=[['round',[1,0,0,1]],['spell',[3,1,0,2]],['defeat',[2,-2,0,3]]]
export function recognize(scene,places){
 if(scene?.version!==1||scene.type!=='scene'||typeof scene.label!=='string')return 0
 const label=' '+scene.label.toLowerCase().replace(/[^\p{L}\d]+/gu,' ')+' '
 const i=places.findIndex(([, , ,keys])=>keys.split('|').some(k=>label.includes(' '+k+' ')||(/^[а-яії]/.test(k)&&label.includes(' '+k))))
 return i<0?0:14+i
}

export function createCore(places){

function scene(name,mood,beat,mode,lead,answer,back,low,tense,fight,feel,progression){
  return {name,mood,beat,mode,lead,answer,back,low,tense,fight,feel,progression}
}
const scenes=[
  scene('Riverside','Warmth',680,'Major','pipe','fiddle','lute','cello','reed','fiddle','lilt',[0,4,5,3,0,1,4,0]),
  scene('Moonwood','Wonder',760,'Lydian','harp','flute','strings','cello','flute','strings','air',[0,1,0,4,5,1,4,0]),
  scene('High pass','Resolve',640,'Dorian','horn','cello','bow','strings','cello','trumpet','march',[0,6,3,0,2,3,6,0]),
  scene('Dance hall','Celebration',480,'Mixolydian','fiddle','oboe','lute','bow','clarinet','fiddle','reel',[0,3,6,0,4,6,3,0]),
  scene('Old chapel','Reverence',760,'Minor','organ','cello','organ','strings','organ','cello','chorale',[0,5,2,6,3,0,4,0]),
  scene('Caravan road','Neutral',580,'Phrygian dominant','oud','pipe','oud','cello','oud','oud','cross',[0,1,0,3,5,3,1,0]),
  scene('Sunken halls','Unease',680,'Phrygian','bassoon','clarinet','strings','contrabass','cello','trombone','drone',[0,0,5,3,0,0,5,0]),
  scene('Winter court','Intrigue',640,'Harmonic minor','reed','spinet','spinet','cello','reed','strings','step',[0,3,4,0,5,3,4,0])
]
// The river and harbor share a scale. Use one seed bit to choose their
// arrangement without changing the scale or adding a field to the timeline.
const harbor=scene('Harbor','Longing',640,'Major','clarinet','cello','pizz','cello','cello','horn','sway',[0,4,5,3,0,1,4,0])
const chamber={...scenes[7],beat:760,lead:'fiddle',answer:'cello'}
// Explicit locations use a compatible phrase planner without changing old seed choices.
const tavern=scene('Tavern','Festivity',480,'Mixolydian','pipe','fiddle','lute','pizz','clarinet','horn','reel',[0,6,3,0,3,0,6,0])
const market=scene('Market','Bustle',580,'Major','oboe','clarinet','spinet','pizz','reed','horn','lilt',[0,3,1,4,5,3,4,0])
const wilderness=scene('Wilderness','Distance',640,'Dorian','horn','flute','harp','cello','bassoon','trumpet','march',[0,0,6,3,0,3,6,0])
const dungeon=scene('Dungeon','Unease',696,'Phrygian','bassoon','cello','tremolo','contrabass','bassoon','trombone','drone',[0,1,0,5,3,1,0,0])
const extraPlaces=[tavern,market,wilderness,dungeon]
const palette=s=>s.field?.scene??seedScene(s)
const seedScene=s=>s.seed%16===8 ? harbor : s.seed%8===7 && (s.seed&128) ? chamber:scenes[s.seed%scenes.length]
// Public musical choices only. Zero restores the original seed or event
// stream. Each row takes effect at a shared bar, including on a late join.
const locations=Object.freeze(['Auto',...scenes.map(x=>x.name),harbor.name,...extraPlaces.map(x=>x.name),...places.map(r=>r[0])])
const moods=[
  {name:'Auto'},
  {name:'Calm',style:0,mode:'Major',beat:696,roots:[0,3,0,5,3,0,4,0]},
  {name:'Celebration',style:0,mode:'Mixolydian',beat:495,roots:[0,3,6,0,3,4,6,0]},
  {name:'Sorrow',style:0,mode:'Minor',beat:760,roots:[0,5,3,6,0,3,4,0]},
  {name:'Wonder',style:0,mode:'Lydian',beat:640,roots:[0,1,4,0,5,1,3,0]},
  {name:'Unease',style:1,mode:'Harmonic minor',beat:580},
  {name:'Danger',style:2,mode:'Minor',beat:455},
  {name:'Fierce',style:2,mode:'Phrygian',beat:416}
]
const moodNames=Object.freeze(moods.map(m=>m.name))
const selectedThemes=s=>s.themes?.at(-1)??[0,0,0]
const activities=Object.freeze(['Auto','Exploration','Social','Stealth','Chase','Combat','Ceremony'])
const homeAxes=[[5,16,2,3],[3,17,2,5],[8,12,5,6],[16,18,2,4],[3,8,3,6],
  [10,12,5,6],[4,6,9,12],[7,9,5,10],[6,9,2,4],[15,18,2,4],[11,15,3,5],[7,11,6,8],[4,6,11,14]]
const presets=[null,[3,16,1,2],[17,19,1,3],[4,5,2,5],[5,17,2,6],[6,7,9,14],[15,9,12,14],[20,6,19,18]]
const names=[['Grief','Despair','Desperation'],['Sadness','Unease','Aggression'],
  ['Stillness','Neutral','Action'],['Peace','Adventure','Heroism'],['Contentment','Joy','Celebration']]
const moodTitle=([e,t])=>names[Math.floor((t-1)/4)][e<=6?0:e<=13?1:2]
const rise=(v,f)=>Math.round(v+(20-v)*f)
const validAxes=axes=>axes.length===0 || (axes.length===6 &&
  axes.slice(0,4).every(v=>whole(v,20)) && !!axes[0]===!!axes[1] &&
  whole(axes[4],activities.length-1)&&whole(axes[5],1))
const choice=s=>selectedThemes(s).slice(3)
const defaultAxes=[0,0,0,0,0,0]
function resolveMood(s,row,event,fast=false,lift=10){
  const [,manual,preset,x,y,danger,tension,activity,off]=row; const matched=places[(manual||(!off&&s.localPlace)||0)-14]; const place=matched?.[1]||manual||0
  const extra=extraPlaces[place-10]
  const family=extra?[3,0,2,6][place-10]:place-1
  const seed=place?((s.seed&~15)|family)>>>0:(s.seed??0)
  const scene=extra??seedScene({seed}), index=extra?place-1:scene===harbor?8:seed%8
  const base=(matched?.[2]??homeAxes[index]).slice()
  
  const old=presets[preset]||base
  // Convert pre-vector snapshots relative to their original setting.
  const legacy=[x,y,danger,tension].map((v,i)=>(v||old[i])-base[i])
  const live=base.slice()
  const cue=off?0:event
  // Public musical targets. No encounter identity or private roll fields.
  if(cue===2){
    live[0]=rise(base[0],Math.min(1,.39+lift*.027+(fast ? .34:0)))
    live[2]=rise(base[2],lift/20)
    live[3]=rise(base[3],Math.min(.95,.23+lift*.036+(fast ? .09:0)))
  }else if(cue===1){
    live[0]=rise(base[0],.18)
    live[3]=rise(base[3],.42)
  }
  const baseActivity=activity||(!s.vectors&&moods[preset].style===2?5:1)
  const active=cue===2?5:baseActivity
  const style=active===5?2:cue===1||active===3||active===4||(!s.vectors&&!activity&&preset===5)?1:0
  return {favorites:matched?.[4],seed,base,legacy,live,baseActivity,active,style,cue,off:!!off,preset,place,scene,
    edited:!!(x||danger||tension||activity),custom:!!x}
}
// A vector is a signed bias on the automatic point, never a replacement
// for a combat cue. Persist just the turns, not intermediate frames.
const limitAxis=v=>Math.min(20,Math.max(1,v))
const vectorOk=v=>Number.isFinite(v)&&Math.abs(v)<=19
const zero=[0,0,0,0]
const offsetOf=(s,f)=>s.vectors?.at(-1).slice(5)??f?.legacy??zero
function offsetAt(s,time,initial){
  const turn=s.vectors?.findLast(r=>r[0]<=time)
  if(!turn)return initial
  const start=turn.slice(1,5), dest=turn.slice(5)
  const distance=Math.max(...dest.map((v,i)=>Math.abs(v-start[i])))
  const duration=2400+Math.min(5600,360*distance)
  const t=Math.min(1,(time-turn[0])/duration)
  const u=t*t*(3-2*t)
  return t===1?dest:start.map((v,i)=>v+(dest[i]-v)*u)
}
function project(f,s,time,settled=false){
  // Temporary musical accents decay on the same clock for all listeners.
  const accent=!settled&&!f.off&&s.swells?.findLast(r=>r[0]<=time)
  const amount=accent?Math.max(0,Math.min(1,(accent[0]+8500-time)/5500)):0
  const automatic=f.live.map((v,i)=>amount?limitAxis(v+Math.round(accent[i+1]*amount)):v)
  if(amount)f.edited=true
  const offset=offsetOf(s,f)
  const applied=settled?offset:offsetAt(s,time,f.legacy)
  const position=automatic.map((v,i)=>limitAxis(v+applied[i]))
  const target=automatic.map((v,i)=>limitAxis(v+offset[i]))
  f.live=position.map(Math.round)
  if(applied.some(Boolean))f.edited=true
  if(applied[0]||applied[1])f.custom=true
  return {...f,automatic,offset,position,target}
}
function moveVector(s,value,now,direct=false){
  if(!Array.isArray(value)||value.length!==4||!value.every(v=>Number.isInteger(v)&&vectorOk(v)))
    throw Error('Invalid manual vector')
  if(s.paused&&now>=s.stopAt)return {...s,vectors:[[0,...value,...value]]}
  // A direct map redirect must not travel farther along the old path first.
  const at=Math.max(1,Math.round(now+(direct?0:250)))
  const previous=trimRows((s.vectors??[]).filter(r=>r[0]<at),0,now-(s.band?30000:9000)).slice(-31)
  const old=moodState(s,at)
  // Seed the preceding bars for deterministic scheduler lookback.
  if(!previous.length)previous.push([0,...old.legacy,...old.legacy])
  // Start a redirect from the audible position, including at a clipped edge.
  // Unedited axes keep their full bias for future automatic movement.
  const from=offsetAt(s,at,old.legacy).map((bias,i)=>
    value[i]===old.offset[i]?bias:old.position[i]-old.automatic[i])
  previous.push([at,...from,...value])
  return {...s,vectors:previous}
}

function moodState(s,now,editing=false){
  const playing=s.v===3&&(!s.paused||now<s.stopAt)
  const n=0
  
  const row=editing||!playing?selectedThemes(s):s.themes?latest(s.themes,n):[0,0,0]
  const [_,event,,lift]=playing?latest(s.marks,now):[0,0]
  return {...project(resolveMood(s,row,event,s.autoFast,lift),s,now,!playing),row,n}
}
function changeChoice(s,axis,value,now){
  let [,place,preset]=selectedThemes(s)
  const axes=choice(s).length?choice(s):defaultAxes.slice()
  if(!Number.isFinite(now)||now<0)throw Error('Shared clock unavailable')
  if(axis==='location')place=value
  else if(axis==='activity')axes[4]=value
  else if(axis==='off')axes[5]=value
  else {
    if(s.v!==3)s=selectThemes(s,place,preset,now)
    const field=moodState(s,now,true)
    let v=field.offset.slice()
    if(axis==='adjust'){
      if(!whole(value,1)||Boolean(value)===!s.bypass)throw Error('Invalid adjustment state')
      if(value){
        preset=s.bypass[0]
        v=s.bypass.slice(1)
        const {bypass,...enabled}=s
        s=enabled
      }else{
        s={...s,bypass:[preset,...v]}
        preset=0
        v=zero
      }
    }else if(s.bypass)throw Error('Enable adjustments before editing')
    else if(axis==='map'){
      if(!Array.isArray(value)||value.length!==2||!value.every(z=>whole(z,20)&&z>0))throw Error('Invalid point')
      // The selected cell defines an offset from the current Director mix.
      const actual=moodState(s,now)
      v.splice(0,2,...value.map((z,i)=>z-actual.automatic[i]))
    }else if(axis==='vector'){
      if(!Array.isArray(value)||![2,4].includes(value.length))throw Error('Invalid vector')
      v.splice(0,value.length,...value)
    }else if(axis==='danger'||axis==='tension'){
      v[axis==='danger'?2:3]=value
    }else if(axis==='mood'&&whole(value,moods.length-1)){
      preset=value
      v=preset?presets[preset].map((z,i)=>z-field.base[i]):zero
    }else if(axis==='reset'&&value===0){
      preset=0
      v=zero
    }else throw Error('Unknown choice')
    axes.fill(0,0,4)
    s=moveVector(s,v,now,axis==='map')
  }
  if(!validAxes(axes))throw Error('Invalid coordinates')
  return selectThemes(s,place,preset,now,axes.some(Boolean)?axes:[])
}

const whole=(n,hi)=>Number.isInteger(n)&&n>=0&&n<=hi
const latest=(rows,t)=>rows.findLast(row=>row[0]<=t)||rows[0]
const trimRows=(rows)=>rows.slice(-31)
function selectThemes(s,place,preset,now,axes){return {...s,themes:[[0,place,preset,...axes]]}}
function beginMusic(s,now){return {...s,paused:false,marks:[[now,0,0,0]],swells:[],autoFast:false}}
function shapeMusic(s,now,style,power,fast,lift){return {...s,autoFast:fast,marks:[[now,style,power,lift]]}}
function swellMusic(s,now,delta){return {...s,swells:[[now,...delta]]}}
const current=s=>s
function provider(g) {
  const mod = g.modules?.get('kars-pf2e-plus')
  const events = mod?.active === true && mod.api?.version === 1 && mod.api.events
  return events?.version === 1 && typeof events.onCue === 'function' ? events : null
}
const combatAPI = events => events?.music?.version === 1 && typeof events.music.subscribe === 'function'

// Only the resulting musical lift enters the timeline. Never copy a
// provider object, encounter data or a local roll into the public score.
const lifts=new Map([['trivial',3],['low',6],['moderate',10],['severe',15],['extreme',19],['unknown',10]])
// Public checks carry no allegiance. A flourish reflects the check, never
// who benefited or whether a character survived.
const gestures=new Map([
  ...extraGestures,
  ['damage',[4,-1,3,4]],['healing',[1,3,-2,-3]],
  ['critical-success',[3,2,0,-1]],['critical-failure',[2,-3,0,4]],
  ['recovery-check',[-3,0,1,6]]
])
const supportsDifficulty=e=>combatAPI(e)&&typeof e.music.difficulty==='function'&&typeof e.music.onDifficulty==='function'
function readLift(e){
  try {
    const level=e.music.difficulty()
    return level?.version===1&&level.type==='combat'&&Object.keys(level).length===3?
      lifts.get(level.tier)??0:0
  }catch{return 0}
}
// Only the connected active GM can arm the conductor. Nothing here observes
// native gameplay. Transitions are local intentions until a public mix is selected.
function director({game, clock, canControl, state, send, legacy=false, seed}) {
  
  let boost=0, gesture=null, pendingCue=null
  let source, off=[], combat=false, rolls=[], last=-Infinity, privateUntil=0
  let generation=0, message='', deferred, settle, lastMs=0, sending=false
  function manual() {
    generation++
    source=null
    for (const remove of off.splice(0)) { try { remove() } catch {} }
    clearTimeout(deferred)
    clearTimeout(settle)
    privateUntil=0
    rolls=[]
    last=-Infinity
    combat=false
    boost=0
    gesture=pendingCue=null
  }
  function check() {
    if (source && (!canControl() || provider(game)!==source)) manual()
    const events=provider(game)
    return {active:!!source, available:!!events, extended:combatAPI(events), message, lastMs,
      moments:combatAPI(events)&&typeof events.music.onMoment==='function',
      privateInput:!!source && clock()<privateUntil,
      blind:combatAPI(events) && typeof events.music.onPrivateRoll==='function'}
  }
  async function write(style,power,force=false,delta=null,paired=true) {
    if (!canControl()) throw Error()
    const start=performance.now()
    const fast=rolls.length>=4, lift=style===2?boost:0
    const build=before=>{
      const now=clock()
      if(force&&!legacy)return beginMusic(before,now,seed)
      if(before.v!==3)throw Error('Unexpected timeline')
      const score=paired?shapeMusic(before,now,style,power,fast,lift):before
      return delta?swellMusic(score,now,delta,paired):score
    }
    const plan=build(state())
    lastMs=performance.now()-start
    last=clock()
    sending=true
    try { await send(plan,build) } finally { sending=false }
  }
  function react(token,kind) {
    if (token!==generation || !check().active) return
    const now=clock()
    if (kind==='blind-roll') {
      // Coarse GM-local activity only. No broadcasts, downloads or timers.
      privateUntil=now+30000
      return
    }
    if(gestures.has(kind)){
      if(state().v!==3||state().themes?.at(-1)?.[8])return
      gesture=gestures.get(kind)
    }else{
      pendingCue=kind
      clearTimeout(settle)
      if(kind==='combat-end'||kind==='calm')gesture=null
    }
    if (kind==='roll') {
      rolls=rolls.filter(at=>now-at<12000).slice(-4)
      rolls.push(now)
      if (!combat && rolls.length>=3) settle=setTimeout(()=>react(token,'calm'),30000)
    } else if(!gestures.has(kind)) {
      combat=kind==='combat-start'
      rolls=[]
    }
    clearTimeout(deferred)
    function flush() {
      if (token!==generation || !check().active) return
      if (sending) { deferred=setTimeout(flush,100); return }
      if (state().paused) { manual(); return }
      const cue=pendingCue, delta=gesture
      pendingCue=gesture=null
      const energy=rolls.length+(clock()<privateUntil ? 1 : 0)
      const power=rolls.length ? Math.min(1,.5+energy*.15) : cue==='calm' ? 0 : .95
      const style=combat ? 2 : rolls.length>=3 ? 1 : 0
      void write(style,power,false,delta,!!cue).catch(()=>{
        if(token===generation) { manual(); message='Write failed' }
      })
    }
    deferred=setTimeout(flush,pendingCue==='combat-start' ? 0 : Math.max(0,last+550-now))
  }
  function syncDifficulty(token){
    if(token!==generation||!check().active)return
    const next=readLift(source)
    if(next===boost&&!!next===combat)return
    boost=next
    react(token,next?'combat-start':'calm')
  }
  async function start(resume=false) {
    manual()
    if (!canControl()) throw Error()
    const events=provider(game)
    if (!events) {
      if(!resume) await write(0,0,true)
      return
    }
    message=''
    source=events
    const token=generation
    const handler=types=>cue=>{
      if (cue?.version===1 && types.includes(cue.type) && Object.keys(cue).length===2)
        react(token,cue.type)
    }
    try {
      off.push(events.onCue(handler(['roll'])))
      if (combatAPI(events)) {
        if(typeof events.music.onEvent==='function')off.push(events.music.onEvent(handler(extraGestures.map(x=>x[0]))))
        if(!legacy&&supportsDifficulty(events)){
          const sync=()=>syncDifficulty(token)
          off.push(events.music.subscribe(cue=>{
            if(cue?.version===1&&['combat-start','combat-end'].includes(cue.type))sync()
          }))
          off.push(events.music.onDifficulty(sync))
        }else off.push(events.music.subscribe(handler(['combat-start','combat-end'])))
        if(!legacy&&typeof events.music.onMoment==='function')
          off.push(events.music.onMoment(handler([...gestures.keys()])))
        if (typeof events.music.onPrivateRoll==='function')
          off.push(events.music.onPrivateRoll(handler(['blind-roll'])))
      }
      if (off.some(remove=>typeof remove!=='function')) throw Error()
      const s=current(state(),clock())
      if (s.v===3 && (resume || (s.paused && s.stopAt>clock()))) {
        if(!resume)await write(0,0,true)
        const [,intent]=s.marks.at(-1)
        combat=intent===2
        boost=s.marks.at(-1)[3]??0
        if(!legacy&&supportsDifficulty(events))syncDifficulty(token)
        if(intent===1&&!combat) settle=setTimeout(()=>react(token,'calm'),30000)
        return
      }
      if (resume && s.v===2 && !s.paused) {
        const goal=s.next||s.file
        combat=goal===library.Battle[0]
        if (goal===library.Suspense[0]) settle=setTimeout(()=>react(token,'calm'),30000)
        return
      }
      await write(0,0,true)
      if(!legacy&&supportsDifficulty(events))syncDifficulty(token)
    } catch (e) { manual(); message='Could not start'; throw e }
  }
  return {start,manual,check}
}
const timestampHud=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0')
const row=(label,key)=>`<div><dt>${label}</dt><dd data-${key}></dd></div>`
function hud(root,session) {
  const {player,canControl,conductor,clock}=session
  root.innerHTML=`<section class="md-card">
    <header class="playlist-header"><i class="fa-solid fa-music" aria-hidden="true"></i><strong>Music Director</strong><span data-state></span></header>
    <div class="md-now">
      <div class="md-title" data-track></div>
      <div class="md-pills"><span data-mood></span><span data-tone></span></div>
      <div data-phrase hidden></div>
      <div class="md-rail"><div data-bar></div></div>
      <div class="md-between"><span data-clock></span><span data-next></span></div>
    </div>
    <div class="md-controls">
      <button type="button" data-run></button>
      <button type="button" data-quiet aria-pressed="false"><i class="fa-solid fa-volume-low" aria-hidden="true"></i> Quiet</button>
    </div>
    <div class="md-themes">
      <label>Location<select data-location></select></label>
      <label>Activity<select data-activity></select></label>
      <label class="md-wide">Mood preset<select data-theme></select></label>
    </div>
    <div class="md-field">
      <div class="md-readout">
        <div>Energy <strong data-x></strong></div>
        <div>Tone <strong data-y></strong></div>
        <button type="button" data-reset title="Zero all manual offsets">Reset</button>
      </div>
      <div class="md-axis"><span>Joy</span><span>20</span></div>
      <div class="md-grid" data-grid aria-label="Energy and emotional tone, 20 by 20">
        <i class="md-cross"></i><i class="md-arrow" data-arrow></i><i class="md-dot" data-adjusted></i><i class="md-dot" data-base></i>
      </div>
      <div class="md-axis"><span>Despair</span><span>1</span></div>
      <div class="md-axis md-xlabel"><span>1 · Still</span><span>Energy →</span><span>Frenzy · 20</span></div>
      <div class="md-key"><span>Director</span><span>Adjustment</span><span data-event></span></div>
      <div class="md-offset"><span data-bias></span><button type="button" data-center title="Return to automatic energy and tone">Center</button></div>
      ${['danger','tension'].map(k=>`<label class="md-fader">
        <span>${k==='danger'?'Danger':'Tension'}</span><strong data-${k}></strong>
        <span class="md-range"><input type="range" min="-19" max="19" step="1" data-${k}-slider><b data-${k}-offset></b></span>
      </label>`).join('')}
      <div class="md-auto">
        <button type="button" data-adjust aria-pressed="true" title="Keep your settings and switch their effect on or off">Adjustment on</button>
        <button type="button" data-react aria-pressed="true">Events on</button>
      </div>
      <span data-choice aria-live="polite"></span>
    </div>
    <details>
      <summary>Recording details</summary>
      <dl>
        ${row('Setting','scene')}${row('Selection','lead')}
        ${row('Track mood','rhythm')}${row('Input','input')}${row('Blind activity','private')}
        ${row('Library','cache')}${row('Mode','sync')}
      </dl>
    </details>
    <small data-hint></small><span data-error role="alert"></span>
  </section>`
  const q=k=>root.querySelector('[data-'+k+']')
  const put=(k,value)=>{const e=q(k);if(e.textContent!==value)e.textContent=value}
  const controls=root.querySelector('.md-controls')
  const run=q('run'), quietButton=q('quiet')
  const choices=root.querySelector('.md-themes'), location=q('location'), moodSelect=q('theme')
  const center=q('center'), grid=q('grid'), reset=q('reset'), react=q('react'), activity=q('activity')
  const faders=[q('danger-slider'),q('tension-slider')]
  const note=q('choice'), adjust=q('adjust')
  let drag=null, draft=null, sliding=false
  const clamp=v=>Math.min(20,Math.max(1,v))
  const point=e=>{
    const r=grid.getBoundingClientRect()
    return [clamp(1+Math.floor(20*(e.clientX-r.left)/r.width)),clamp(20-Math.floor(20*(e.clientY-r.top)/r.height))]
  }
  const mark=(el,[x,y])=>{
    el.style.left=((x-.5)*5)+'%'
    el.style.top=((20.5-y)*5)+'%'
  }
  const show=(key,b,l)=>put(key,b===l?String(b):b+' → '+l)
  // The points represent the Director and the GM's offset. The audible glide
  // is independent of both markers and only changes the numeric readout.
  function drawVector(automatic,target,disabled){
    const arrow=q('arrow')
    const dx=(target[0]-automatic[0])*grid.clientWidth/20
    const dy=(automatic[1]-target[1])*grid.clientHeight/20
    const distance=Math.hypot(dx,dy)
    mark(q('base'),automatic)
    mark(q('adjusted'),target)
    mark(arrow,automatic)
    arrow.hidden=distance<16
    arrow.style.width=Math.max(0,distance-8)+'px'
    arrow.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
    grid.classList.toggle('md-linked',distance===0)
    grid.classList.toggle('md-bypass',disabled)
  }
  function renderField(s,music,gm,running,d){
    const now=clock(), base=moodState(s,now,gm), actual=moodState(s,now)
    const [cut,place,m,,,,,a=0]=base.row
    const pending=running&&music&&music.n<cut
    const legacy=running&&s.v!==3
    const locked=!gm||busy||legacy, disabled=!!s.bypass
    if(!gm){
      drag=draft=null
      sliding=false
    }
    const held=sliding&&draft?draft:s.bypass?.slice(1)??base.offset, live=actual.live
    const automatic=actual.automatic
    const changing=draft&&!sliding
    const target=changing?draft:automatic.map((v,i)=>clamp(v+held[i]))
    const delta=changing?target.map((v,i)=>v-automatic[i]):held
    const signed=v=>v>0?'+'+v:v<0?'−'+Math.abs(v):'0'
    put('bias',(disabled?'Saved  ':'Offset  ')+signed(delta[0])+' energy   '+signed(delta[1])+' tone')
    drawVector(automatic,target,disabled)
    show('x',automatic[0],changing?target[0]:live[0])
    show('y',automatic[1],changing?target[1]:live[1])
    grid.classList.toggle('md-editable',!locked&&!disabled)
    grid.tabIndex=gm&&!legacy&&!disabled?0:-1
    grid.setAttribute('role',gm?'group':'img')
    grid.setAttribute('aria-label','Automatic energy '+automatic[0]+', tone '+automatic[1]+'. Playing '+live[0]+', '+live[1]+'. Adjusted '+target[0]+', '+target[1]+(disabled?'. Adjustment disabled.':gm?'. Arrow keys move the target. Home returns to Auto.':''))
    for(const [i,k] of ['danger','tension'].entries()){
      const field=faders[i], v=held[2+i], w=live[2+i]
      show(k,automatic[2+i],sliding?clamp(automatic[2+i]+v):w)
      put(k+'-offset',signed(v))
      field.setAttribute('aria-valuetext',signed(v)+' offset, playing '+w)
      if(field.value!==String(v))field.value=v
      field.disabled=locked||disabled
    }
    put('event',actual.off?'Manual':actual.cue===2?'Combat':actual.cue===1?'Suspense':'At baseline')
    if(!gm){
      center.remove()
      reset.remove()
      adjust.remove()
      react.remove()
      choices.remove()
    }else{
      if(!choices.parentElement)root.querySelector('.md-field').before(choices)
      if(!center.parentElement)root.querySelector('.md-offset').append(center)
      center.disabled=locked||disabled||!base.offset.slice(0,2).some(Boolean)
      if(!reset.parentElement)root.querySelector('.md-readout').append(reset)
      const buttons=root.querySelector('.md-auto')
      if(!adjust.parentElement)buttons.prepend(adjust)
      if(!react.parentElement)buttons.append(react)
      adjust.disabled=locked
      adjust.setAttribute('aria-pressed',String(!disabled))
      adjust.textContent=disabled?'Adjustment off':'Adjustment on'
      for(const [el,val] of [[location,place],[moodSelect,s.bypass?.[0]??m],[activity,a]]){
        el.disabled=locked||(disabled&&el===moodSelect)
        if(!busy&&el.value!==String(val))el.value=String(val)
      }
      reset.disabled=locked||disabled||!(m||base.offset.some(Boolean))
      react.disabled=locked
      react.setAttribute('aria-pressed',String(!base.off))
      react.textContent=base.off?'Events off':'Events on'
    }
    const hint=legacy?'Stop legacy playback first.':pending?'Changes on bar '+(cut+1):
      !gm?(disabled?'Following the GM · Adjustment off':'Following the GM'):base.off?'Manual only':!d.available?'Standalone':d.moments?'PF2ePlus':d.extended?'Rolls + combat':'Public rolls'
    if(note.textContent!==hint)note.textContent=hint
  }

  for(const [field,labels] of [[location,locations],[moodSelect,moodNames],[activity,activities]]){
    labels.forEach((label,i)=>field.add(new Option(label,String(i))))
  }
  let busy=false, stopping=false, restart=false
  function update(){
    const p=player.status(), d=conductor.check(), gm=canControl()
    const s=current(p.state,clock()), running=!s.paused

    const quiet=s.quiet
    session.paint(put,q)
    renderField(s,null,gm,running,d)
    if(gm && !controls.parentElement)root.querySelector('.md-now').after(controls)
    if(!gm && controls.parentElement)controls.remove()
    // Foundry can deliver the Stop snapshot before its write resolves.
    // Keep Start clickable for that interval and remember exactly one intent.
    const action=restart?'queued':running&&!stopping?'stop':'start'
    if(run.dataset.actionLabel!==action){
      run.dataset.actionLabel=action
      run.dataset.playing=String(action==='stop')
      run.innerHTML=action==='stop'?'<i class="fa-solid fa-stop" aria-hidden="true"></i> Stop':
        action==='queued'?'Starting…':'<i class="fa-solid fa-play" aria-hidden="true"></i> Start'
    }
    run.disabled=!gm||busy&&(!stopping||restart)
    quietButton.disabled=!gm||busy||!running||s.v===1
    quietButton.setAttribute('aria-pressed',String(!!quiet))
    put('hint',session.hint())
  }
  const act=fn=>async()=>{
    if (busy || !canControl()) return
    busy=true
    put('error','')
    update()
    try { await fn() }
    catch { put('error','Could not change playback. Check the connection and try again.') }
    finally {busy=false;update()}
  }
  location.onchange=act(()=>session.choose('location',Number(location.value)))
  moodSelect.onchange=act(()=>session.choose('mood',Number(moodSelect.value)))
  activity.onchange=act(()=>session.choose('activity',Number(activity.value)))
  center.onclick=act(()=>session.choose('vector',[0,0]))
  reset.onclick=act(()=>session.choose('reset',0))
  adjust.onclick=act(()=>session.choose('adjust',Number(adjust.getAttribute('aria-pressed')!=='true')))
  react.onclick=act(()=>session.choose('off',Number(react.getAttribute('aria-pressed')==='true')))
  const baseline=()=>moodState(player.status().state,clock(),true).offset.slice()
  const commit=(key,value)=>act(async()=>{
    try{await session.choose(key,value)}finally{draft=null}
  })()
  grid.onpointerdown=e=>{
    if(!canControl()||busy||sliding||e.button!==0||drag!==null||!grid.classList.contains('md-editable'))return
    drag=e.pointerId
    grid.setPointerCapture(drag)
    grid.focus({preventScroll:true})
    draft=baseline()
    draft.splice(0,2,...point(e))
    update()
  }
  grid.onpointermove=e=>{
    if(e.pointerId!==drag||!draft)return
    draft.splice(0,2,...point(e))
    update()
  }
  grid.onpointerup=e=>{
    if(e.pointerId!==drag)return
    drag=null
    void commit('map',point(e))
  }
  grid.onlostpointercapture=grid.onpointercancel=e=>{
    if(e.pointerId!==drag)return
    drag=draft=null
    update()
  }
  grid.onkeydown=e=>{
    const move={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
    if(!(move||e.key==='Home')||!canControl()||busy||drag!==null||!grid.classList.contains('md-editable'))return
    e.preventDefault()
    e.stopPropagation()
    const {target}=moodState(player.status().state,clock())
    if(move)void commit('map',target.slice(0,2).map((v,i)=>clamp(v+move[i])))
    else void commit('vector',[0,0])
  }
  faders.forEach((field,i)=>{
    field.oninput=()=>{
      if(!canControl()||busy)return
      sliding=true
      draft=baseline()
      draft[i+2]=field.valueAsNumber
      update()
    }
    field.onchange=()=>{
      sliding=false
      draft=null
      void commit(i?'tension':'danger',field.valueAsNumber)
    }
    field.onpointercancel=()=>{sliding=false;draft=null;update()}
    field.onblur=()=>{if(sliding)field.onpointercancel()}
  })
  async function play(){
    const p=player.status()
    if(!p.state.paused)return
    if(p.muted){player.preferences(p.volume,false);session.save(p.volume,false)}
    if(!p.enabled)await player.enable()
    if(!canControl())return
    player.retry(false)
    await conductor.start()
  }
  const toggle=act(async()=>{
    if(player.status().state.paused)return play()
    stopping=true
    update()
    try{
      await session.publish('stop')
      if(restart&&canControl())await play()
    }finally{
      restart=stopping=false
    }
  })
  run.onclick=()=>{
    if(!canControl())return
    if(stopping){
      restart=true
      update()
      return
    }
    return toggle()
  }
  quietButton.onclick=act(()=>session.publish('quiet'))
  update()
  const timer=setInterval(()=>root.isConnected?update():clearInterval(timer),250)
  return ()=>clearInterval(timer)
}


return {provider,director,hud,moodState,moodTitle,locations,activities,changeChoice}}
