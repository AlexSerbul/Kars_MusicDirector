import {prepareSamples,recorded,sampleState} from './instruments.mjs'
import {barAt,composeBar} from './composer.mjs'

// Original instrument models. Reuse short sampled articulations across notes,
// never a rendered bar. The sampler offsets into a ringing note on reconnect.
function voiceModels() {
  const rate=24000
  const tableSize=4096
  const wave=Float32Array.from({length:tableSize},(_,i)=>Math.sin(2*Math.PI*i/tableSize))
  const sinCycle=p=>wave[(p*tableSize)&4095]
  function noiseSource(seed) {
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
  }
  const reference={strings:55,bow:48,horn:55,pipe:72,harp:62,lute:57,chime:76,drum:48,rim:48}
  const spectra={
    strings:[1,.68,.45,.28,.19,.1,.16,.1,.07,.06,.04,.06,.028],
    bow:[1,.7,.45,.37,.29,.22,.17,.15,.08,.1,.05,.065],
    horn:[1,.91,.51,.315,.13,.07,.025,.014],pipe:[1,.17,.12,.035,.022,.014],
    harp:[1,.57,.27,.13,.14,.075,.05,.02],lute:[1,.86,.45,.14,.31,.19,.05,.09,.07,.04],
    chime:[1,.57,.31,.18,.09,.07,.04]
  }
  function timbre(voice,root) {
    const drum=voice==='drum'||voice==='rim'
    const pluck=['harp','lute','chime'].includes(voice)
    const strings=['bow','strings'].includes(voice)
    const y=new Float32Array(Math.floor(rate*(drum?1.6:4.6)))
    const random=noiseSource(root*191+voice.charCodeAt(0))
    const hz=440*2**((root-69)/12)
    if(drum) {
      const rim=voice==='rim'
      const modes=rim?[123,204,319,521,765,1048]:[53,83,98,131,161,216,339,441]
      let noise=0,low=0
      for(let i=0;i<y.length;i++){
        const t=i/rate
        noise+=.48*(random()-noise)
        low+=.08*(noise-low)
        y[i]=(rim?1.35:.65)*(noise-low)*Math.exp(-t*(rim?12:29))+low*.65*Math.exp(-t*10)
      }
      modes.forEach((f,k)=>{
        let phase=0, amp=.95/(1+k*.69), glide=.45
        const decay=Math.exp(-(rim?7+k*2.5:3.5+k*1.4)/rate)
        for(let i=0;i<y.length;i++){
          phase+=f*(1+glide)/rate
          glide*=.9973
          y[i]+=sinCycle(phase)*amp
          amp*=decay
        }
      })
    } else {
      const count=voice==='strings'?6:voice==='bow'?3:voice==='horn'?2:1
      const partials=spectra[voice]
      for(let k=0;k<count;k++) {
        const phase=random(), speed=5+random()*.75, detune=random()*(strings ? .005:.002)
        // Periodic voices sum the harmonics once per cycle. Drift, bow
        // vibrato and the small pitch scoop are applied to the entire cycle.
        const periodic=strings || voice==='pipe'
        const base=new Float32Array(periodic?tableSize:y.length)
        let release=1,bend=1
        if(!periodic)for(let i=0;i<y.length;i++){
          const t=i/rate
          base[i]=hz*(t*(1+detune)+(pluck?0:(1-release)*.000079*sinCycle(speed*t+phase))+.00036*bend)
          release*=.99983335
          bend*=.99883401
        }
        partials.forEach((weight,j)=>{
          const mult=(j+1)*(pluck?Math.sqrt(1+.00021*j*j):1)
          if(hz*mult>9600)return
          const angle=random()*.5
          let amp=weight/Math.sqrt(count)
          if(periodic) {
            for(let i=0;i<tableSize;i++)base[i]+=amp*sinCycle(i*mult/tableSize+angle)
            return
          }
          const decay=pluck?Math.exp(-(voice==='chime' ? .96+j*.36:voice==='lute'?2.9+j*1.3:1.65+j*.93)/rate):1
          const grow=voice==='horn'?Math.exp(-1/(rate*(.03+.012*j))):0
          let attack=1
          for(let i=0;i<y.length;i++){
            attack*=grow
            y[i]+=amp*(1-attack)*sinCycle(base[i]*mult+angle)
            amp*=decay
          }
        })
        if(periodic)for(let i=0;i<y.length;i++){
          const t=i/rate
          const vibrato=(1-release)*(strings ? .00017:.000079)*sinCycle(speed*t+phase)
          const phi=hz*(t*(1+detune)+vibrato+.00036*bend)
          y[i]+=base[(phi*tableSize)&4095]
          release*=.99983335
          bend*=.99883401
        }
      }
      let lp=0,prev=0
      const breath=voice==='pipe' ? .125:strings ? .063:.025
      for(let i=0;i<y.length;i++){
        const t=i/rate
        lp+=.32*(random()-lp)
        prev+=.1*(lp-prev)
        const onset=Math.exp(-t*(pluck?63:22))
        const noise=(lp-prev)*(pluck ? .73*onset:breath*(1+onset*3))
        y[i]=(y[i]+noise)*(.95+.045*sinCycle(t*3.75)+.04*sinCycle(t*2.48))
      }
    }
    let peak=0,sum=0
    for(let i=0;i<rate*.32;i++) {peak=Math.max(peak,Math.abs(y[i]));sum+=y[i]**2}
    const norm=Math.min(.95/peak,(drum ? .215:pluck ? .18:.205)/Math.sqrt(sum/(rate*.32)))
    for(let i=0;i<y.length;i++)y[i]*=norm
    return y
  }
  return {timbre,reference,rate,noiseSource}
}
const {timbre,reference,rate,noiseSource}=voiceModels()

// The local rehearsal is a single file. Use the exact same model source in
// both environments, with a synchronous fallback if blob workers are blocked.
function voiceWorker(receive,fail) {
  const body='const models=('+voiceModels.toString()+')();'+
    'self.onmessage=({data:[key,v,r]})=>{const y=models.timbre(v,r); self.postMessage([key,y],[y.buffer])}'
  const url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}))
  try{
    const worker=new Worker(url)
    worker.onmessage=e=>receive(...e.data)
    worker.onerror=e=>{e.preventDefault();fail()}
    return worker
  }finally{URL.revokeObjectURL(url)}
}
function hall(ctx) {
  const reverb=ctx.createConvolver()
  const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.55),ctx.sampleRate)
  const rand=noiseSource(195901)
  for(let ch=0;ch<2;ch++) {
    const y=impulse.getChannelData(ch)
    let lp=0
    for(let i=0;i<y.length;i++){
      const t=i/ctx.sampleRate
      lp+=.32*(rand()-lp)
      if(t>.024)y[i]=lp*Math.exp(-t*3.15)
    }
  }
  reverb.buffer=impulse
  return reverb
}
const fallbackVoice={
  brassHit:'horn',tubaHit:'horn',violinHit:'bow',deepDrum:'drum',stickDrum:'drum',
  snare:'drum',crash:'rim',
  mutedHorn:'horn',tremolo:'strings',tuba:'horn',recorder:'pipe',bassRecorder:'pipe',psaltery:'harp',strumstick:'lute',
  bassoon:'horn',clarinet:'pipe',oboe:'pipe',flute:'pipe',trumpet:'horn',trombone:'horn',
  contrabass:'strings',pizz:'lute',timpani:'drum',fiddle:"strings",cello:"bow",organ:"strings",reed:"pipe",oud:"lute",spinet:"harp"}
const attacks={
  brassHit:.006,tubaHit:.006,violinHit:.005,deepDrum:.003,stickDrum:.003,
  snare:.002,crash:.004,
  mutedHorn:.084,tremolo:.085,tuba:.104,recorder:.062,bassRecorder:.074,psaltery:.005,strumstick:.005,
  bassoon:.093,clarinet:.076,oboe:.075,flute:.09,trumpet:.052,trombone:.095,
  contrabass:.16,pizz:.008,timpani:.006,fiddle:.076,cello:.145,organ:.20,reed:.071,oud:.005,spinet:.004,strings:.18,pipe:.058,horn:.084,harp:.006,lute:.004,chime:.008,bow:.042,drum:.002,rim:.002}
export function orchestra(ctx,destination,asyncSamples=false) {
  const bank=new Map(),pending=new Map()
  let worker,disposed=false
  function ready(key,y) {
    if(disposed)return
    const sample=ctx.createBuffer(1,y.length,rate)
    sample.copyToChannel(y,0)
    bank.set(key,sample)
    const batch=pending.get(key)
    pending.delete(key)
    if(batch)for(const schedule of batch.waiting)schedule()
  }
  function fallback() {
    worker?.terminate()
    worker=null
    for(const [key,q] of pending)ready(key,timbre(q.voice,q.root))
  }
  let waiting=sampleState()!=='Samples' && asyncSamples
  const backlog=[]
  // If a cold download is slow, synthesize on the same clock. Let the
  // original request finish so subsequent notes can use the recording.
  let timer
  if(waiting)Promise.race([prepareSamples(),new Promise(done=>{
    timer=setTimeout(()=>done(null),850)
  })]).then(result=>{
    clearTimeout(timer)
    if(disposed)return
    if(!result && typeof Worker!=='undefined'){
      try{worker=voiceWorker(ready,fallback)}catch{fallback()}
    }
    waiting=false
    for(const start of backlog.splice(0))start()
  })
  const bus=ctx.createGain(),room=hall(ctx),send=ctx.createGain()
  send.gain.value=.66
  bus.connect(destination)
  bus.connect(send)
  send.connect(room)
  room.connect(destination)
  function sample(voice,midi){
    voice=fallbackVoice[voice]??voice
    const fixed=reference[voice]
    const root=voice==='drum'||voice==='rim'?fixed:fixed+Math.round((midi-fixed)/10)*10
    const k=voice+root
    if(!bank.has(k) && !pending.has(k)) {
      if(worker){
        pending.set(k,{voice,root,waiting:[]})
        worker.postMessage([k,voice,root])
      } else ready(k,timbre(voice,root))
    }
    return {buffer:bank.get(k),queue:pending.get(k),speed:2**((midi-root)/12)}
  }
  function note(x,start,earliest=0) {
    const {voice,midi,gain,ms}=x
    const clip=recorded(x)
    const {buffer,queue,speed}=clip || (waiting?{queue:{waiting:backlog}}:sample(voice,midi))
    if(queue) {
      let scheduled,canceled=false
      queue.waiting.push(()=>{
        if(!canceled)scheduled=note(x,start,Math.max(earliest,ctx.currentTime+.015))
      })
      return {start,end:start+ms/1000,cancel(){canceled=true;scheduled?.cancel()}}
    }
    const when=Math.max(earliest,start)
    const late=when-start
    const pluck=['harp','lute','chime','oud','spinet','psaltery','strumstick'].includes(voice)
    const loop=clip?.to>0
    const length=loop?ms/1000:Math.min(ms/1000,buffer.duration/speed-.01)
    if(late>=length-.025)return
    const src=ctx.createBufferSource(),env=ctx.createGain(),pan=ctx.createStereoPanner()
    const shortWind=clip&&!loop&&['horn','trumpet','clarinet'].includes(voice)
    const attack=Math.min(length*.31,clip?(pluck||shortWind ? .004:attacks[voice]*.48):attacks[voice])
    const release=shortWind?Math.min(.065,length*.28):Math.min(length*.43,(pluck||['strings','fiddle','cello','organ','contrabass','pizz','timpani'].includes(voice)) ? .38:.19)
    const hold=length-release
    const peak=gain*.87*(clip?.gain??1)
    const param=env.gain
    const fade=t=>clip&&loop&&pluck?Math.exp(-Math.max(0,t-.13)*2.7):1
    const level=t=>peak*Math.min(1,t/attack,(length-t)/release)*fade(t)
    param.setValueAtTime(0,when)
    if(late>.001)param.linearRampToValueAtTime(level(late+.018),when+.018)
    if(late+.018<attack || late<=.001)param.linearRampToValueAtTime(peak,start+attack)
    if(late+.018<hold)param.linearRampToValueAtTime(peak*fade(hold),start+hold)
    param.linearRampToValueAtTime(0,start+length)
    pan.pan.value=x.pan
    src.buffer=buffer
    if(loop){src.loop=true;src.loopStart=clip.from;src.loopEnd=clip.to}
    src.playbackRate.value=speed
    src.connect(env)
    env.connect(pan)
    pan.connect(bus)
    const seek=late*speed
    const offset=loop&&seek>=clip.to ? clip.from+(seek-clip.from)%(clip.to-clip.from) : seek
    src.start(when,offset)
    src.stop(start+length+.005)
    return {start,end:start+length,cancel(){
      if(ctx.currentTime<when)src.stop()
      else {
        const t=ctx.currentTime
        param.cancelScheduledValues(t)
        param.setValueAtTime(param.value,t)
        param.linearRampToValueAtTime(0,t+.04)
        src.stop(t+.05)
      }
    }}
  }
  return {note,dispose(){
    disposed=true
    clearTimeout(timer)
    worker?.terminate()
    pending.clear()
    bank.clear()
    bus.disconnect()
    send.disconnect()
    room.disconnect()
  }}
}

export function musicScheduler(ctx,destination) {
  const synth=orchestra(ctx,destination,true)
  const playing=new Map()
  let origin,corrections=0,seq=-1,until=0,skew=0,lastPersonal
  function wipe(){
    for(const x of playing.values())x.cancel()
    playing.clear()
  }
  function tick(s,now,audioNow,personal) {
    const offset=audioNow-(now-s.at)/1000
    skew=origin===undefined?0:origin-offset
    if(origin===undefined || Math.abs(skew)>.028) {
      if(origin!==undefined)corrections++
      // A newly resumed device may initially under-report its output delay.
      // Preserve ringing notes on a small correction. Only move future attacks.
      if(Math.abs(skew)>.080)wipe()
      else for(const [key,v] of playing)if(v.start>ctx.currentTime+.055) {
        v.cancel()
        playing.delete(key)
      }
      origin=offset
      skew=0
      until=0
    }
    if(seq===s.seq && lastPersonal===personal && now<until-3600)return
    lastPersonal=personal
    seq=s.seq
    until=now+6000
    const expected=new Map()
    for(let n=barAt(s,now-3400);n<=barAt(s,until);n++) {
      for(const x of composeBar(s,n,personal).notes) {
        if(x.at>until || x.at+x.ms<now)continue
        expected.set([x.at,x.part,x.midi,x.voice,x.gain,x.ms].join('/'),x)
      }
    }
    for(const [key,v] of playing) {
      if(v.end<ctx.currentTime-.05)playing.delete(key)
      else if(!expected.has(key) && v.start>ctx.currentTime+.02) {
        v.cancel()
        playing.delete(key)
      }
    }
    for(const [key,x] of expected) {
      if(playing.has(key))continue
      const v=synth.note(x,origin+(x.at-s.at)/1000,ctx.currentTime+.018)
      if(v)playing.set(key,v)
    }
  }
  return {tick,stats:()=>({skew,corrections}),dispose(){wipe();synth.dispose()}}
}
