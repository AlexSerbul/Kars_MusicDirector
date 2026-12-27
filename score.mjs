import {beginMusic,shapeMusic,swellMusic} from './composer.mjs'
import {library, pair} from './library.mjs'

const finite = x => Number.isFinite(x) && x >= 0
export function scoreValid(s) {
  return s.v === 2 && Object.keys(s).length === (s.quiet === true ? 12 : 11) && !!pair(s.file) &&
    finite(s.pulse) && finite(s.power) && s.power <= 1 && finite(s.switchAt) &&
    (s.next === '' ? s.switchAt === 0 :
      !s.paused && !!pair(s.next) && s.next !== s.file && s.switchAt > s.at)
}

// Fold a committed switch into the current anchor without another network write.
export function current(s, now) {
  return s.v === 2 && s.next && now >= s.switchAt ?
    {...s, file:s.next, at:s.switchAt, pos:0, next:'', switchAt:0} : s
}
export function arrange(snapshot, file, power, now, manual=false) {
  if (!pair(file) || !finite(now) || !finite(power) || power > 1) throw Error('Invalid choice')
  const s = current(snapshot, now)
  const at = Math.round(now+1500)
  const fresh = s.v !== 2 || s.paused || (manual && file !== s.file)
  const change = !fresh && file !== s.file
  return Object.freeze({
    v:2, seq:s.seq+1, file:fresh ? file : s.file, at:fresh ? at : s.at,
    pos:fresh ? 0 : s.pos, paused:false, silent:s.silent,
    ...(s.quiet ? {quiet:true} : {}), power, pulse:power ? at : 0, next:change ? file : '',
    switchAt:change ? (s.next === file ? s.switchAt : Math.max(s.at+1,Math.round(now+(file===library.Battle[0] ? 500 : 10000)))) : 0
  })
}

export function provider(g) {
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
export function director({game, clock, canControl, state, send, legacy=false, seed}) {
  const legacyFiles=[library.Town[0],library.Suspense[0],library.Battle[0]]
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
      if(before.v!==3)return arrange(before,legacyFiles[style],power,now,force)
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
