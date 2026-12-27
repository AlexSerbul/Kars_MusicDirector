import {sampleState} from './instruments.mjs'
import {musicValid,musicInfo,quietArc,quietDepth} from './composer.mjs'
import {musicScheduler} from './ensemble.mjs'
import {pair, library} from './library.mjs'
import {current, scoreValid} from './score.mjs'
// Times on the wire are milliseconds on Foundry's shared clock. Audio time is in seconds.
export const empty = Object.freeze({v:1, seq:0, file:'', at:0, pos:0, paused:true, silent:false})
export const validFile = name => typeof name === 'string' && /^(?:\d{1,12}|[a-f0-9]{16,64})\.(?:ogg|mp3|wav|m4a|flac|webm)$/.test(name)
export const maxBytes = 32 * 1024 * 1024

export function valid(s) {
  if(s?.v===3)return musicValid(s)
  return !!s && ((s.v === 1 && Object.keys(s).length === 7) || scoreValid(s)) && Number.isSafeInteger(s.seq) && s.seq >= 0 &&
    Number.isFinite(s.at) && s.at >= 0 && Number.isFinite(s.pos) && s.pos >= 0 &&
    typeof s.paused === 'boolean' && typeof s.silent === 'boolean' &&
    (validFile(s.file) || (s.file === '' && s.paused && s.pos === 0))
}

export function position(s, now) {
  return s.pos + (s.paused ? 0 : Math.max(0, now - s.at) / 1000)
}

export function command(s, action, value, now) {
  if (!valid(s) || !Number.isFinite(now) || now < 0) throw Error('Shared clock unavailable')
  if(s.v===3) {
    if(action==='stop')return {...s,seq:s.seq+1,paused:true,stopAt:Math.round(now+3500)}
    if(action!=='quiet')throw Error('Unsupported live score command')
    const next={...s,seq:s.seq+1,hush:quietArc(s.hush,now,!s.quiet)}
    if(next.quiet){
      delete next.quiet
      next.wake=next.hush[0]
    }else{
      if(s.hush&&!s.wake)next.wake=s.hush[0]
      next.quiet=true
    }
    return next
  }
  s=current(s,now)
  if (action==='quiet' && s.v===2) {
    const next={...s,seq:s.seq+1}
    if(s.quiet) delete next.quiet
    else next.quiet=true
    return Object.freeze(next)
  }
  if (s.v===2 && ['silence','restore'].includes(action))
    return Object.freeze({...s,seq:s.seq+1,silent:action==='silence'})
  if (s.v===2 && ['play','stop'].includes(action)) s={...empty,seq:s.seq,silent:s.silent}
  if (s.v===2) s={...s,pulse:0,power:0,next:'',switchAt:0}
  const at = Math.round(now + (action === 'play' ? 1500 : 350))
  const next = {...s, seq:s.seq + 1, at, pos:position(s, at)}
  switch (action) {
    case 'play': Object.assign(next, {file:value, paused:false, pos:0}); break
    case 'stop': Object.assign(next, {file:'', paused:true, pos:0}); break
    case 'pause': next.paused = true; break
    case 'resume': next.paused = false; break
    case 'seek': next.pos = value; break
    case 'silence':
    case 'restore':
      next.silent = action === 'silence'
      if (s.at > at) next.at = s.at
      break
    default: throw Error('Unknown music command')
  }
  if (!valid(next)) throw Error('Invalid music command')
  return Object.freeze(next)
}

// Estimate the audio frame reaching the output now. Some devices return old or
// zero timestamps just after enabling audio. Fall back to the render clock.
function outputTime(ctx) {
  const stamp = ctx.getOutputTimestamp?.()
  if (stamp?.contextTime > 0) {
    const age = performance.now() - stamp.performanceTime
    const estimate = stamp.contextTime + age / 1000
    if (age >= 0 && age < 250 && Math.abs(ctx.currentTime - estimate) < 0.5) return estimate
  }
  return ctx.currentTime - (ctx.outputLatency || 0)
}

function ramp(param, target, at, duration) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at)
  else {
    const level = param.value
    param.cancelScheduledValues(at)
    param.setValueAtTime(level, at)
  }
  param.linearRampToValueAtTime(target, at + duration)
}

export function channel({clock, read, createContext = () => new AudioContext(), volume = 0.7, muted = false, preload = true}) {
  let dynamics, lastArc
  let ensemble, scoreAt, musicStats, calibrate, finishFade, fading=0, localEnd=0, entering=0
  let state=empty, ctx, master, gate, live, staged, audition
  let corrections=0, skew=null, planned=-1, stageTime=0, auditionId=0
  const voices=new Set(), bank=new Map()
  const rest=.33
  let quietLocal=false, personal, globalVolume=1
  const levelLocal=()=>muted ? 0 : volume*globalVolume*(quietLocal && state.v!==3 ? .18 : 1)
  function preferences(gain, mute) {
    volume = Math.max(0, Math.min(1, gain))
    muted = !!mute
    if (master) ramp(master.gain, levelLocal(), ctx.currentTime, 0.03)
  }
  function drop(v) {
    if (!v || !voices.delete(v)) return
    for (const src of v.sources) { src.stop(); src.disconnect() }
    v.gain.disconnect()
    v.layer?.disconnect()
    if (v===live) live=null
    if (v===staged) staged=null
    if (v===audition) audition=null
  }
  function clear() {
    clearTimeout(calibrate)
    clearTimeout(finishFade)
    fading=entering=0
    ensemble?.dispose()
    ensemble=null
    musicStats=null
    for (const v of voices) drop(v)
    planned=-1
    skew=null
    auditionId++
  }
  async function disable(){
    if(state.v!==3 || !ensemble || state.paused && clock()>=state.stopAt){
      await ctx?.suspend()
      clear()
      return
    }
    localEnd=clock()+3500
    tick()
  }
  async function enable() {
    localEnd=0
    if (!ctx || ctx.state==='closed') {
      ctx=createContext()
      master=ctx.createGain()
      gate=ctx.createGain()
      dynamics=ctx.createGain()
      lastArc=undefined
      gate.connect(dynamics)
      dynamics.connect(master)
      master.connect(ctx.destination)
      master.gain.value=levelLocal()
      gate.gain.value=0
      ctx.onstatechange=()=>ctx.state==='running' ? tick() : clear()
    }
    await ctx.resume()
    tick()
  }
  function retire(v,at,duration=.12) {
    if (!v) return
    if (v.start>=ctx.currentTime) return drop(v)
    ramp(v.gain.gain,0,at,duration)
    for (const src of v.sources) src.stop(at+duration+.01)
    if (v===live) live=null
  }
  function play(file,buffers,when,offset,fade,preview=false) {
    const gain=ctx.createGain(), layer=buffers.length===2 ? ctx.createGain() : null
    gain.connect(preview ? master : gate)
    gain.gain.setValueAtTime(0,when)
    gain.gain.linearRampToValueAtTime(1,when+fade)
    if (layer) { layer.gain.value=preview?1:rest; layer.connect(gain) }
    const v={file,start:when,offset,gain,layer,sources:[],seq:-1}
    // Two synchronized pairs at most, including the outgoing crossfade.
    while (voices.size>=2) drop(voices.values().next().value)
    voices.add(v)
    for (const [i,buffer] of buffers.entries()) {
      const src=ctx.createBufferSource()
      src.buffer=buffer
      src.loop=!preview
      src.connect(i ? layer : gain)
      v.sources.push(src)
      if (!i) src.onended=()=>drop(v)
      src.start(when,offset)
    }
    return v
  }
  function mix(v,s,now,audioNow) {
    if (!v?.layer || v.seq===s.seq) return
    if (v.pulse===s.pulse && v.power===s.power) return
    v.seq=s.seq
    const elapsed=(s.pulse-v.pulse)/1000
    const prior=!v.power || elapsed>=10 || elapsed<0 ? rest :
      rest+v.power*.85*Math.min(1,elapsed/.16,(10-elapsed)/6)
    v.pulse=s.pulse
    v.power=s.power
    const p=v.layer.gain
    const start=Math.max(ctx.currentTime,v.start)
    const at=audioNow+(s.pulse-now)/1000
    const peak=rest+s.power*.85
    // A late join gets the current envelope, never a new strike.
    const level=t=>!s.power || t<at || t>=at+10 ? rest :
      t<at+.16 ? rest+(peak-rest)*(t-at)/.16 :
      t<=at+4 ? peak : rest+(peak-rest)*(at+10-t)/6
    if (!s.power || start>=at+10) { ramp(p,rest,start,.18); return }
    if (start<=at) {
      // Hold an existing swell through a roll burst without a second attack.
      if(p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at)
      else p.cancelScheduledValues(at)
      // Chrome can otherwise interpolate from the last automation point.
      p.setValueAtTime(prior,at)
      p.linearRampToValueAtTime(peak,at+.16)
    } else {
      p.cancelScheduledValues(start)
      p.setValueAtTime(level(start),start)
      if (start<at+.16) p.linearRampToValueAtTime(peak,at+.16)
    }
    if (start<at+4) p.setValueAtTime(peak,at+4)
    p.linearRampToValueAtTime(rest,at+10)
  }
  async function decode(files,signal) {
    const data=files.length===1 ? [await read(files[0],signal)] : await Promise.all(files.map(file=>read(file,signal)))
    if (signal.aborted || data.some(b=>!b?.byteLength || b.byteLength>maxBytes)) throw Error()
    const buffers=[]
    for (const bytes of data) {
      const b=await ctx.decodeAudioData(bytes)
      if(signal.aborted || !(b.duration>0) || b.duration>600 ||
         (buffers.length && b.length!==buffers[0].length)) throw Error()
      buffers.push(b)
    }
    return buffers
  }
  function need(file,background=false) {
    const previous=bank.get(file)
    // Promote a pending fetch as-is. Retry a failed warm-up once on demand.
    if (previous && !(previous.failed && previous.background && !background)) {
      if(!background && previous.background && !previous.failed) previous.promoted=true
      return previous
    }
    const job={background,controller:new AbortController(),started:performance.now()}
    bank.set(file,job)
    decode(pair(file) || [file],job.controller.signal).then(buffers=>{
      if (bank.get(file)!==job) return
      job.buffers=buffers
      job.readyMs=performance.now()-job.started
      tick()
    },()=>{
      if (bank.get(file)!==job) return
      job.controller.abort()
      job.failed=true
      if(job.promoted) tick()
    })
    return job
  }
  function unstage() {
    if (!staged) return
    drop(staged)
    if (live) {
      live.gain.gain.cancelScheduledValues(ctx.currentTime)
      ramp(live.gain.gain,1,ctx.currentTime,.12)
    }
  }
  function tick() {
    if (ctx?.state!=='running') return
    const now=clock()
    if (!Number.isFinite(now)) return
    const s=current(state,now)
    const audioNow=outputTime(ctx)
    const arc=s.v===3 ? s.hush : undefined
    const key=arc?.join('/') ?? (s.v===3 && s.quiet?'quiet':'normal')
    if(lastArc!==key){
      const t=ctx.currentTime, gain=dynamics.gain
      const depth=arc?quietDepth(arc,now):Number(key==='quiet')
      gain.cancelScheduledValues(t)
      gain.setValueAtTime(1-.48*depth,t)
      if(arc){
        const end=arc[0]+12000*Math.abs(arc[2]-arc[1])
        for(let i=1;i<=48&&end>now;i++){
          const ms=(end-now)*i/48
          gain.linearRampToValueAtTime(1-.48*quietDepth(arc,now+ms),t+ms/1000)
        }
      }
      lastArc=key
    }
    if(s.v===3) {
      const end=s.paused?(localEnd?Math.min(localEnd,s.stopAt):s.stopAt):localEnd
      if((s.paused||localEnd)&&now>=end){
        clear()
        if(localEnd)void ctx.suspend()
        return
      }
      if(!ensemble || scoreAt!==s.at) {
        clear()
        for(const job of bank.values())job.controller.abort()
        bank.clear()
        ensemble=musicScheduler(ctx,gate)
        scoreAt=s.at
        const at=Math.max(ctx.currentTime,audioNow+(s.at-now)/1000)
        gate.gain.cancelScheduledValues(ctx.currentTime)
        gate.gain.setValueAtTime(0,ctx.currentTime)
        gate.gain.setValueAtTime(0,at)
        gate.gain.linearRampToValueAtTime(1,at+3.5)
        entering=at+3.5
        calibrate=setTimeout(tick,340)
      }
      if(end!==fading) {
        clearTimeout(finishFade)
        const t=ctx.currentTime
        const level=gate.gain.value
        gate.gain.cancelScheduledValues(t)
        gate.gain.setValueAtTime(level,t)
        const duration=end?Math.max(.12,Math.min(3.5,(end-now)/1000)):Math.max(.16,3.5*(1-level))
        gate.gain.linearRampToValueAtTime(end?0:1,t+duration)
        entering=end?0:t+duration
        fading=end
        if(end)finishFade=setTimeout(tick,duration*1000+25)
      }
      planned=s.seq
      if(s.at-now>5000)return
      ensemble.tick(s,now,audioNow,personal)
      musicStats=ensemble.stats()
      return
    }
    if(ensemble)clear()
    const when=Math.max(ctx.currentTime+.035,audioNow+(s.at-now)/1000)
    const fresh=planned!==s.seq
    if (staged && Math.abs((staged.start-audioNow)*1000-(stageTime-now))>80) unstage()
    if (staged && staged.file===s.file && stageTime===s.at) {
      const old=live
      live=staged
      staged=null
      if (old) {
        for (const src of old.sources) src.stop(Math.max(ctx.currentTime,live.start+1.26))
      }
    }
    if (staged && (staged.file!==s.next || stageTime!==s.switchAt)) unstage()
    const warm=preload && s.v===2 && !s.paused
    for (const [file,job] of bank) {
      if (warm && pair(file) && (job.buffers || file===library.Battle[0])) continue
      if (!s.file || (file!==s.file && file!==s.next) || (s.paused && !job.buffers)) {
        job.controller.abort()
        bank.delete(file)
      }
    }
    if (s.at-now>5000) return
    if (fresh) {
      planned=s.seq
      if (live && live.file!==s.file && live.start>=ctx.currentTime) drop(live)
      gate.gain.cancelScheduledValues(ctx.currentTime)
      ramp(gate.gain,s.silent ? 0 : s.quiet ? .18 : 1,when,.25)
      if (s.paused) {
        retire(live,when)
        skew=null
      }
    }
    if (s.paused) return
    const job=need(s.file)
    if (!job.buffers) return
    const duration=job.buffers[0].duration
    const offset=position(s,now+(when-audioNow)*1000)%duration
    let replace=live?.file!==s.file
    if (!replace) {
      const diff=live.offset+when-live.start-offset
      skew=diff-Math.round(diff/duration)*duration
      replace=Math.abs(skew)>=.080 || live.start>when+.080
      if (replace && !fresh) corrections++
    }
    if (replace) {
      unstage()
      const fade=live && s.v===2 ? 1.25 : .12
      retire(live,when,fade)
      live=play(s.file,job.buffers,when,offset,fade)
      skew=0
    }
    mix(live,s,now,audioNow)
    // After the current audio is ready, warm the same public combat bed on
    // every seat. Never use event or GM-only state to predict a download.
    if (warm && !s.next && s.file!==library.Battle[0]) need(library.Battle[0],true)
    if (s.next) {
      const next=need(s.next)
      if (next.buffers && !staged && !audition && voices.size<2) {
        stageTime=s.switchAt
        const t=Math.max(ctx.currentTime+.035,audioNow+(stageTime-now)/1000)
        staged=play(s.next,next.buffers,t,Math.max(0,t-audioNow-(stageTime-now)/1000),1.25)
        const outgoing=live.gain.gain
        outgoing.cancelScheduledValues(t)
        outgoing.setValueAtTime(1,t)
        outgoing.linearRampToValueAtTime(0,t+1.25)
      }
      mix(staged,s,now,audioNow)
    }
  }
  function stopPreview() {
    auditionId++
    if (audition) drop(audition)
    if (gate) planned=-1
    tick()
  }
  async function preview(file) {
    if (!pair(file)) throw Error()
    await enable()
    stopPreview()
    const token=auditionId
    const buffers=bank.get(file)?.buffers || await decode(pair(file),new AbortController().signal)
    if (token!==auditionId) return
    unstage()
    ramp(gate.gain,0,ctx.currentTime,.12)
    audition=play(file,buffers,ctx.currentTime+.035,0,.12,true)
    audition.sources[0].onended=()=>{ if(token===auditionId) stopPreview() }
  }
  function accept(s) {
    if (!valid(s) || s.seq<=state.seq) return false
    const switched=(s.v===3)!==(state.v===3)
    state=s.v===3 ? Object.freeze({...s,...(s.swells?{swells:Object.freeze(s.swells.map(r=>Object.freeze([...r])))}:{}),...(s.vectors?{vectors:Object.freeze(s.vectors.map(r=>Object.freeze([...r])))}:{}),...(s.themes?{themes:Object.freeze(s.themes.map(r=>Object.freeze([...r])))}:{}),...(s.hush?{hush:Object.freeze([...s.hush])}:{}),marks:Object.freeze(s.marks.map(r=>Object.freeze([...r]))),
      grid:Object.freeze(s.grid.map(r=>Object.freeze([...r])))}) : Object.freeze({...s})
    if(switched)preferences(volume,muted)
    if (audition) stopPreview()
    else { auditionId++; tick() }
    return true
  }
  function status() {
    const now=clock(), s=current(state,now)
    if(s.v===3) {
      const enabled=ctx?.state==='running' && !localEnd
      if(s.paused && now>=s.stopAt)return {state,enabled,volume,muted,skew:null,label:'Stopped',seconds:0,warm:'—'}
      const music=musicInfo(s,Number.isFinite(now)?now:s.at,personal)
      return {state,music,enabled,volume,muted,skew:musicStats?.skew??null,corrections:musicStats?.corrections??0,
        quiet:!!s.quiet,seconds:Math.max(0,(now-s.at)/1000),duration:0,warm:ensemble?sampleState():'—',
        label:fading&&(s.paused||localEnd)?'Fading out':!enabled?'Enable audio':!Number.isFinite(now)?'Waiting for clock':s.at>now?'Scheduled':
          entering>ctx.currentTime?'Fading in':
          muted?'Muted locally':s.quiet||quietLocal?music.calm>=.999?'Quiet':'Softening':music.calm>.001||music.depth>.001?'Building':music.resting?'Resting':'Playing'}
    }
    const job=bank.get(s.file), duration=job?.buffers?.[0].duration || 0
    const seconds=position(s,now)
    const label=ctx?.state!=='running' ? 'Enable audio' : audition ? 'Private preview' :
      !Number.isFinite(now) || s.at-now>5000 ? 'Waiting for clock' :
      job?.failed || bank.get(s.next)?.failed ? 'Cannot load this loop. Stop and start to retry.' :
      !s.file ? 'Stopped' : s.paused ? 'Paused' : !duration ? 'Loading' :
      s.at>now ? 'Scheduled' : s.silent ? 'Silenced' : muted ? 'Muted locally' : 'Playing'
    const combat=bank.get(library.Battle[0])
    const warm=combat?.buffers?'Ready':combat?.failed?'Load failed':combat?'Loading':'—'
    return {warm,state,playing:s.file,quiet:s.quiet===true,layer:live?.layer?.gain.value??0,label,enabled:ctx?.state==='running',volume,muted,duration,
      seconds:duration ? seconds%duration : seconds,corrections,skew,
      readyMs:job?.readyMs,previewing:!!audition,remaining:s.next ? Math.ceil((s.switchAt-now)/1000) : 0}
  }
  function retry(force=true) {
    for (const [file,job] of bank) if (!job.buffers && (force || job.failed)) {
      job.controller.abort()
      bank.delete(file)
    }
    tick()
  }
  function setGlobal(value) {
    if (!Number.isFinite(value) || value===globalVolume) return
    globalVolume=Math.max(0,Math.min(1,value))
    preferences(volume,muted)
  }
  return {enable,setGlobal,localQuiet:()=>quietLocal,setQuiet:on=>{
    personal=quietArc(personal,clock(),on)
    quietLocal=!!on
    preferences(volume,muted)
    tick()
  },disable,preferences,accept,tick,status,retry,preview,stopPreview}
}
