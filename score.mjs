import {beginMusic,shapeMusic} from './composer.mjs'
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

// Only the connected active GM can arm the conductor. Nothing here observes
// native gameplay. Transitions are local intentions until a public mix is selected.
export function director({game, clock, canControl, state, send, legacy=false, seed}) {
  const legacyFiles=[library.Town[0],library.Suspense[0],library.Battle[0]]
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
  }
  function check() {
    if (source && (!canControl() || provider(game)!==source)) manual()
    const events=provider(game)
    return {active:!!source, available:!!events, extended:combatAPI(events), message, lastMs,
      privateInput:!!source && clock()<privateUntil,
      blind:combatAPI(events) && typeof events.music.onPrivateRoll==='function'}
  }
  async function write(style,power,force=false) {
    if (!canControl()) throw Error()
    const start=performance.now()
    const fast=rolls.length>=4
    const build=before=>force&&!legacy ? beginMusic(before,clock(),seed) :
      before.v===3 ? shapeMusic(before,clock(),style,power,fast) :
      arrange(before,legacyFiles[style],power,clock(),force)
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
    clearTimeout(settle)
    if (kind==='roll') {
      rolls=rolls.filter(at=>now-at<12000).slice(-4)
      rolls.push(now)
      if (!combat && rolls.length>=3) settle=setTimeout(()=>react(token,'calm'),30000)
    } else {
      combat=kind==='combat-start'
      rolls=[]
    }
    clearTimeout(deferred)
    function flush() {
      if (token!==generation || !check().active) return
      if (sending) { deferred=setTimeout(flush,100); return }
      if (state().paused) { manual(); return }
      const energy=rolls.length+(clock()<privateUntil ? 1 : 0)
      const power=rolls.length ? Math.min(1,.5+energy*.15) : kind==='calm' ? 0 : .95
      const style=combat ? 2 : rolls.length>=3 ? 1 : 0
      void write(style,power).catch(()=>{
        if(token===generation) { manual(); message='Write failed' }
      })
    }
    deferred=setTimeout(flush,kind==='combat-start' ? 0 : Math.max(0,last+550-now))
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
        off.push(events.music.subscribe(handler(['combat-start','combat-end'])))
        if (typeof events.music.onPrivateRoll==='function')
          off.push(events.music.onPrivateRoll(handler(['blind-roll'])))
      }
      if (off.some(remove=>typeof remove!=='function')) throw Error()
      const s=current(state(),clock())
      if (s.v===3 && (resume || (s.paused && s.stopAt>clock()))) {
        if(!resume)await write(0,0,true)
        const [,intent]=s.marks.at(-1)
        combat=intent===2
        if(intent===1) settle=setTimeout(()=>react(token,'calm'),30000)
        return
      }
      if (resume && s.v===2 && !s.paused) {
        const goal=s.next||s.file
        combat=goal===library.Battle[0]
        if (goal===library.Suspense[0]) settle=setTimeout(()=>react(token,'calm'),30000)
        return
      }
      await write(0,0,true)
    } catch (e) { manual(); message='Could not start'; throw e }
  }
  return {start,manual,check}
}
