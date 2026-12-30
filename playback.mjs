export const empty={seq:0,id:0,at:0,offset:0,quiet:false,p:null}
export function createPlayback({master,track,vol,weave,trim},count){
const song=i=>Number.isInteger(i)&&i>=1&&i<=count
function valid(x){
 if(!x||!Number.isSafeInteger(x.seq)||x.seq<0||typeof x.quiet!=='boolean'||!Number.isFinite(x.at)||!Number.isFinite(x.offset))return false
 if(x.pulse&&(!Array.isArray(x.pulse)||x.pulse.length!==3||!x.pulse.every(Number.isFinite)||x.pulse.slice(1).some(n=>Math.abs(n)>5)))return false
 if(!x.id)return x.id===0&&!x.p
 if(!song(x.id)||x.offset<0||x.offset>=track(x.id).duration)return false
 const p=x.p
 return !p||p.enhanced===true&&p.from===x.id&&song(p.to)&&p.to!==x.id&&Number.isInteger(p.duration)&&p.duration>=10&&p.duration<=18&&
 Number.isFinite(p.begin)&&p.begin>=x.offset&&p.begin+p.duration<=track(x.id).duration&&Number.isFinite(p.entry)&&p.entry>=.85&&p.entry+p.duration+.85<=track(p.to).duration&&Array.isArray(p.bpms)&&p.bpms.length===2
}
function snapshot(x,now){
 const position=x.offset+(now-x.at)/1000,p=x.p
 if(p&&position>=p.begin+p.duration)return {id:p.to,position:p.entry+position-p.begin,at:x.at+1000*(p.begin+p.duration-x.offset),offset:p.entry+p.duration}
 return {id:x.id,position,at:x.at,offset:x.offset,p}
}
function playback(clock,volume,light=()=>false){
 let ctx,bus,color,state=empty,rev=0,started=false,warning='',retry=0,mode='',nodes=new Set(),lastGain=-1,anchor=0
 function gain(){
  if(!bus)return
  const pulse=state.pulse
  const age=pulse?(clock()-pulse[0])/1000:-1
  const amount=age<0?0:Math.max(0,Math.min(1,age/.55,(7-age)/4))
  const v=(state.quiet?.35:1)*.65*volume()*(1+amount*(pulse?.[1]||0)*.036)
  color.gain.setTargetAtTime(amount*(pulse?.[2]||0)*.85,ctx.currentTime,.32)
  if(v!==lastGain){bus.gain.setTargetAtTime(v,ctx.currentTime,.7);lastGain=v}
 }
 function cut(at,fade=.25){
  for(const node of nodes){
   const {src,g,start}=node
   if(start>=at){src.stop();continue}
   if(g.gain.cancelAndHoldAtTime)g.gain.cancelAndHoldAtTime(at)
   else{const v=g.gain.value;g.gain.cancelScheduledValues(at);g.gain.setValueAtTime(v,at)}
   g.gain.linearRampToValueAtTime(0,at+fade);src.stop(at+fade+.01)
  }
  nodes.clear()
 }
 function play(buf,at,offset,level,fade){
  if(offset>=buf.duration)return
  const src=ctx.createBufferSource(),g=ctx.createGain(),node={src,g,start:at}
  src.buffer=buf;src.connect(g);g.connect(bus)
  g.gain.setValueAtTime(fade?0:level,at)
  if(fade)g.gain.linearRampToValueAtTime(level,at+fade)
  src.onended=()=>{nodes.delete(node);src.disconnect();g.disconnect()}
  nodes.add(node);src.start(at,Math.max(0,offset))
  return node
 }
 async function sync(keep=false){
  const token=++rev
  if(!state.id){started=false;warning=mode='';if(ctx)cut(ctx.currentTime,1.4);return}
  if(ctx?.state!=='running')return
  started=true;warning='';mode='Loading'
  const current=()=>token===rev, time=()=>ctx.currentTime+.075
  const x=snapshot(state,clock()),p=x.p
  anchor=clock()-ctx.currentTime*1000
  const pos=t=>x.offset+(anchor+t*1000-x.at)/1000
  try{
   const next=p&&master(p.to)
   next?.catch(()=>{})
   const mix=p&&!light()&&weave(p).catch(()=>null)
   if(!keep||!nodes.size){
    const a=await master(x.id)
    if(!current())return
    const t=Math.max(time(),(x.at-anchor)/1000)
    cut(t,.3);play(a,t,pos(t),vol(track(x.id)),.45)
   }
   mode='Playing'
   if(!p)return
   mode='Preparing'
   const begin=(x.at-anchor)/1000+p.begin-x.offset,end=begin+p.duration
   const b=await next
   if(!current())return
   let timeout
   const result=await Promise.race([mix,new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),Math.max(0,(begin-time())*1000))})])
   clearTimeout(timeout)
   if(!current())return
   const t=Math.max(time(),begin)
   if(result&&t<end-.4){
    cut(t,.04)
    play(result.buf,t,t-begin,1,.04)
    play(b,end,p.entry+p.duration,vol(track(p.to)),0)
    mode='Stems'
   }else{
    const fade=Math.max(.35,Math.min(6,end-t))
    cut(t,fade);play(b,t,p.entry+t-begin,vol(track(p.to)),fade)
    mode='Crossfade'
   }
  }catch{if(current()){warning='Audio unavailable · Retrying';started=false;retry=clock()+5000}}
  finally{trim()}
 }
 async function enable(){
  if(!ctx){ctx=new AudioContext();bus=ctx.createGain();color=ctx.createBiquadFilter();color.type="highshelf";color.frequency.value=1800;bus.connect(color);color.connect(ctx.destination);gain()}
  if(ctx.state!=='running')await ctx.resume()
  if(!started&&state.id)void sync()
 }
 function receive(value){
  if(!valid(value)||value.seq<=state.seq)return
  const before=state,old=snapshot(before,clock())
  state=value;gain()
  if(before.id===state.id&&before.at===state.at&&JSON.stringify(before.p)===JSON.stringify(state.p))return
  void sync(!!value.p&&old.id===value.id&&Math.abs(old.at-value.at)<2)
 }
 function tick(){
  gain()
  if(!state.id||ctx?.state!=='running')return
  if(!started&&clock()>retry||started&&Math.abs(clock()-ctx.currentTime*1000-anchor)>350)void sync()
 }
 return {dispose(){++rev;if(ctx){cut(ctx.currentTime,.18);const last=ctx;setTimeout(()=>last.close().catch(()=>{}),240)}},receive,enable,tick,get value(){return state},get enabled(){return ctx?.state==='running'},get status(){return warning||(!state.id?'Stopped':ctx?.state!=='running'?'Click to enable audio':mode)}}
}

return {playback,snapshot,valid}
}
