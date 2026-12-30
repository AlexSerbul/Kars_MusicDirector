export function createMusic(pack,base){
 const {local,activities,accent,bands}=pack
 const {levels,library,chunks}=pack.analysis||{}
 const RATE=44100, tracks=pack.tracks, track=id=>tracks[id-1], vol=t=>.68*10**(t.gain/20)
const limit=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=limit(x,0,1);return x*x*(3-2*x)}
const decoder=new OfflineAudioContext(2,1,RATE), jobs=new Map(),cache=new Map()

async function decode(file){
 const response=await fetch(new URL((file.endsWith('.mp3')?'Tracks/':'Stems/')+file,base),{mode:'same-origin',signal:AbortSignal.timeout(45000)})
 if(!response.ok)throw Error('Audio unavailable')
 return decoder.decodeAudioData(await response.arrayBuffer())
}
function readAsset(key){
 let task=cache.get(key)
 if(!task){
  if(typeof key==='number')task=decode(key+'.mp3')
  else{
   const [scale,mask]=chunks[key]
   task=Promise.all(mask.map((use,i)=>use?decode(key+'-'+i+'.flac'):null)).then(parts=>({scale,parts}))
  }
  task.catch(()=>{if(cache.get(key)===task)cache.delete(key)})
 }
 cache.delete(key);cache.set(key,task);return task
}

function trim(){
 for(const kind of ['string','number']){
  const keys=[...cache.keys()].filter(k=>typeof k===kind)
  while(keys.length>(kind==='string'?4:2))cache.delete(keys.shift())
 }
}
const master=id=>readAsset(id)
function profile(id,pos){
 const m=library[id],a=[0,0,0,0,0,0]
 for(let k=-8;k<8;k++){
  const i=Math.max(0,Math.floor((pos+k*.5)*2)),v=m.stats[Math.floor(i/53)]?.[i%53]
  if(v)v.forEach((x,j)=>a[j]+=x)
 }
 const sum=a.reduce((x,y)=>x+y,0)||1
 return a.map(x=>Math.sqrt(x/sum))
}
const section=(t,pos)=>t.sections.findLast(x=>x.start<=pos)||t.sections[0]
function originalPlan(from,to,at,fixed){
 const a=track(from),b=track(to),base=Math.max(at,a.first),stop=a.last
 const options=b.sections.filter(s=>s.cue>=12.7&&s.cue<b.last-13)
 const exitList=a.exits.filter(x=>x[0]>=base+7&&x[0]<=base+15&&x[0]<stop-6.1)
 if(!exitList.length)exitList.push([base+12.1,0,section(a,base+12).outTones])
 let best=null
 for(const [cut,q,tones] of exitList)for(const s of options){
  const src=section(a,cut-.1),x=profile(from,cut),y=profile(to,s.cue)
  const diff=limit(1-x.reduce((v,w,j)=>v+w*y[j],0),0,1)
  // Require roughly 5% of stem power per side to treat transients as a drum pattern.
  const both=x[0]>.22&&y[0]>.22
  const delta=src.bpm&&s.bpm?Math.abs(Math.log2(src.bpm/s.bpm)):0
  const pulse=Math.min(delta,Math.abs(1-delta))
  const common=tones.slice(0,3).filter(k=>s.inTones.slice(0,3).includes(k)).length
  const risk=both?limit((pulse-.055)/.2,0,1):0
  const duration=fixed?10:10+Math.round(8*Math.max(limit((diff-.12)/.32,0,1),risk*.82))
  const begin=cut-duration*.67
  if(begin<base-.001||begin+duration>a.last-.01)continue
  const score=common*.49+q*.75-risk*.47-.18*(begin-base)-.025*(s.cue-13)-Math.abs(src.db+a.gain-s.db-b.gain)*.055
  if(!best||score>best.score)best={from,to,begin,entry:s.cue-duration*.67,cut,duration,score,diff,both,risk,bpms:[src.bpm,s.bpm]}
 }
 if(!best&&stop-base<18.1)return null
 if(!best){
  const cue=options[0]?.cue||Math.max(13,b.first+13)
  return {from,to,begin:base,entry:cue-12.06,cut:base+12.06,duration:18,both:true,risk:1,diff:1,bpms:[]}
 }
 return best
}
async function slice(id,at,seconds){
 const m=library[id],start=Math.round(at*RATE),len=Math.round(seconds*RATE)
 if(start<0||start+len>m.size)throw Error('Section outside audio '+id)
 const keys=[]
 for(let i=Math.floor(start/m.chunk);i<=Math.floor((start+len-1)/m.chunk);i++)keys.push(i)
 const buffers=await Promise.all(keys.map(i=>readAsset(id+'-'+i)))
 function layer(j,ch){
  const z=new Float32Array(len)
  buffers.forEach(({scale,parts},k)=>{
   if(!parts[j])return
   const src=parts[j].getChannelData(ch),off=keys[k]*m.chunk-start
   for(let i=Math.max(-off,0),last=Math.min(src.length,len-off);i<last;i++)z[i+off]=src[i]*scale
  })
  return z
 }
 return layer
}
// Find the strongest local drum attack, preferring an onset near the intended exchange.
function attack(d,center){
 let best=-1,pos=center,prev=0
 for(let i=Math.round((center-.38)*RATE);i<(center+.38)*RATE;i+=220){
  let v=0
  for(let j=i;j<i+220;j++)v+=d[j]*d[j]
  const score=(Math.sqrt(v)-Math.sqrt(prev))*(1-.8*Math.abs(i/RATE-center))
  if(score>best){best=score;pos=i/RATE}
  prev=.76*prev+.24*v
 }
 return pos
}
function components(buf,pos,layer,sec,incoming,rhythm,pivot,shift){
 const n=sec*RATE,offset=Math.round(pos*RATE)
 const curves=incoming?[[.17,.54],[0,.57],[.27,.84],[.58,1],[.43,.89],[.49,.96],[.42,1]]:
 [[.19,.52],[.26,.79],[.14,.62],[0,.39],[.05,.49],[.06,.43],[.1,.57]]
 const out=[]
 for(let ch=0;ch<2;ch++){
  const raw=buf.getChannelData(ch).subarray(offset,offset+n)
  const z=new Float32Array(n),r=new Float32Array(n)
  const [lo,hi]=curves[6]
  for(let k=0;k<n;k++){
   const x=smooth((k/n-lo)/(hi-lo));r[k]=incoming?x:1-x;z[k]=raw[k]*r[k]
  }
  for(let j=0;j<6;j++){
   const v=layer(j,ch),[a,b]=curves[j]
   for(let k=0;k<n;k++){
    let f=smooth((k/n-a)/(b-a))
    if(j===0&&rhythm)f=smooth((k/RATE-pivot+(incoming?.013:.125))/(incoming?.042:.133))
    z[k]+=v[k+shift]*((incoming?f:1-f)-r[k])
   }
  }
  out.push(z)
 }
 return out
}
// Keep one side audible when a sparse arrangement has no accompaniment
// to support the normal lead exchange. Compare actual energy, not role labels.
function support(x,y,a,b,p,entry){
 const step=4410,n=x[0].length,frames=n/step,weights=[]
 const u=Math.round(p.begin*RATE),v=Math.round(entry*RATE)
 const g=vol(track(p.from)),h=vol(track(p.to))
 const src=[a.getChannelData(0),a.getChannelData(1)],dst=[b.getChannelData(0),b.getChannelData(1)]
 for(let j=0;j<frames;j++){
  const l=Math.max(0,(j-4)*step),r=Math.min(n,(j+5)*step)
  let old=0,next=0,loud=0
  for(let i=l;i<r;i+=8)for(let c=0;c<2;c++){
   old+=(g*src[c][u+i])**2;next+=(h*dst[c][v+i])**2
   loud+=(g*x[c][i]+h*y[c][i])**2
  }
  const rms=z=>Math.sqrt(z*4/(r-l))
  const pos=(j+.5)/frames,m=rms(loud)
  const strength=smooth((.034-m)/.024)*smooth(pos/.23)*smooth((1-pos)/.23)
  const preference=smooth((pos-.41)/.17)
  const ratio=(rms(next)+.001)/(rms(old)+.001)
  const take=limit(preference+.36*Math.log(ratio),0,1)
  weights.push([strength*(1-take)*limit((rms(old)-m)/.013,0,1),strength*take*limit((rms(next)-m)/.013,0,1)])
 }
 for(let j=0;j<frames;j++)for(let k=0;k<2;k++){
  let start=0,end=0
  for(let i=-5;i<=5;i++){
   start+=(weights[j+i-1]?.[k]||0)*(6-Math.abs(i))/36
   end+=(weights[j+i]?.[k]||0)*(6-Math.abs(i))/36
  }
  const clip=k?dst:src,part=k?y:x,off=k?v:u
  for(let i=0;i<step;i++){
   const amount=(start+(end-start)*i/step)*Math.min(1,(j*step+i)/step,(n-1-j*step-i)/step)
   for(let c=0;c<2;c++)part[c][j*step+i]+=amount*(clip[c][off+j*step+i]-part[c][j*step+i])
  }
 }
}
async function originalWeave(p){
 const {from,to,begin,duration:d}=p,n=d*RATE
 const [a,b,la,lb]=await Promise.all([master(from),master(to),slice(from,begin,d),slice(to,p.entry-.85,d+1.7)])
 trim()
 let pivot=d*.48,shift=0
 if(p.both){
  pivot=attack(la(0,0),pivot)
  shift=attack(lb(0,0),d*.48+.85)-.85-pivot
 }
 const entry=p.entry+shift
 const x=components(a,begin,la,d,false,p.both,pivot,0)
 const y=components(b,entry,lb,d,true,p.both,pivot,Math.round((shift+.85)*RATE))
 if(!p.both)support(x,y,a,b,p,entry)
 const buf=decoder.createBuffer(2,n,RATE),acc=new Float64Array(n+1)
 const left=buf.getChannelData(0),right=buf.getChannelData(1)
 const g=vol(track(from)),h=vol(track(to))
 for(let i=0;i<n;i++){
  left[i]=x[0][i]*g+y[0][i]*h;right[i]=x[1][i]*g+y[1][i]*h
  acc[i+1]=acc[i]+.5*(left[i]**2+right[i]**2)
 }
 let level=1
 for(let i=0;i<n;i++){
  const l=Math.max(0,i-32000),r=Math.min(n,i+32000)
  const rms=Math.sqrt((acc[r]-acc[l])/(r-l))
  const target=limit((.043/Math.max(.0001,rms))**.85,.65,2.1)
  level+=(target-level)/12348
  const gain=1+(level-1)*smooth(i/n/.27)*smooth((1-i/n)/.28)
  left[i]*=gain;right[i]*=gain
 }
 return {buf,entry,a,b,pivot}
}

'use strict'
// Original planner remains available in Pairs for a controlled comparison.
function affinity(from,to,at,next,step=0){
 const A=levels[from],B=levels[to]
 let cost=0,w=0
 for(let k=-3;k<=3;k++){
  const i=Math.round(2*at)+k,j=Math.round(2*(next+step))+k
  const x=A.c[i],y=B.c[j]
  if(!x||!y)continue
  const gain=(4-Math.abs(k))*limit((Math.min(A.e[i],B.e[j])+51)/18,0,1)
  let align=0,clash=0
  for(let n=0;n<12;n++){
   align+=x[n]*(y[n]+.24*(y[(n+5)%12]+y[(n+7)%12]))
   clash+=x[n]*(y[(n+1)%12]+y[(n+11)%12]+.36*y[(n+6)%12])
  }
  cost+=gain*(align-.52*clash)/10000
  w+=gain
 }
 return w?cost/w:0
}
function gapRisk(from,to,oldAt,newAt){
 let risk=0
 for(let k=-4;k<=4;k++){
  const a=levels[from].e[Math.round(oldAt*2)+k]??-65,b=levels[to].e[Math.round(newAt*2)+k]??-65
  const incoming=smooth((k+3)/6)
  const energy=10*Math.log10((1-incoming)*10**(a/10)+incoming*10**(b/10)+1e-10)
  risk+=Math.max(0,-34-energy)*.035+Math.max(0,Math.abs(a-b)-10)*.007
 }
 return risk
}
// Inspect both exposed sides and the center. Avoid fading one source into
// a rest in the other. A natural pause outside the transition is untouched.
function shelter(from,to,begin,entry,d){
 const a=levels[from].e,b=levels[to].e
 let worst=0,total=0,jump=0,prev
 for(let i=0;i<2*d;i++){
  const w=smooth((i-d+3)/6)
  const energy=(1-w)*(a[Math.floor(2*begin)+i]??-70)+w*(b[Math.floor(2*entry)+i]??-70)
  const lack=Math.max(0,-35-energy)
  if(i)jump=Math.max(jump,Math.abs(energy-prev))
  worst=Math.max(worst,lack)
  total+=lack
  prev=energy
 }
 return .071*worst+.027*total+.038*Math.max(0,jump-9)
}
function plan(from,to,at,fixed=false){
 if(!pack.analysis){
  const duration=Math.min(12,Math.floor(track(from).last-at))
  if(duration<10)return null
  return {enhanced:true,from,to,begin:at,entry:Math.max(1,track(to).first),duration,bpms:[0,0]}
 }
 if(fixed)return originalPlan(from,to,at)
 const a=track(from),b=track(to),base=Math.max(at,a.first)
 const exits=a.exits.filter(([cut])=>cut>=base+6.7&&cut<=base+19&&cut<a.last-3.4)
 const entries=b.sections.filter(s=>s.cue>=13&&s.cue<=b.last-43)
 let best=null
 for(const [cut,quality] of exits){
  const src=section(a,cut-.1)
  for(const dst of entries){
   const x=profile(from,cut-2.6),y=profile(to,dst.cue-2.6)
   const diff=limit(1-x.reduce((sum,v,j)=>sum+v*y[j],0),0,1)
   const both=x[0]>.22&&y[0]>.22
   const delta=src.bpm&&dst.bpm?Math.abs(Math.log2(src.bpm/dst.bpm)):0
   const pulse=Math.abs(delta-Math.round(delta))
   const risk=both?limit((pulse-.05)/.22,0,1):0
   const duration=10+Math.round(8*Math.max(limit((diff-.12)/.32,0,1),risk*.85))
   const begin=cut-.67*duration
   if(begin<base||begin+duration>a.last-.08)continue
   const pivot=duration*.49,oldAt=begin+pivot
   for(const shift of [-1.2,-.6,0,.6,1.2]){
    const entry=dst.cue-duration*.67+shift
    if(entry<.86||entry+duration+.86>b.last)continue
    const newAt=entry+pivot
    const harmony=affinity(from,to,oldAt,newAt),gap=gapRisk(from,to,oldAt,newAt)
    const score=1.9*harmony+Math.min(0,harmony)*3.2-shelter(from,to,begin,entry,duration)+quality*.55-risk*.43-gap-.15*(begin-base)-.017*(dst.cue-13)-.09*Math.abs(shift)
    if(!best||score>best.score)best={enhanced:true,from,to,begin,entry,cut,duration,score,diff,risk,both,harmony,gap,bpms:[src.bpm,dst.bpm]}
   }
  }
 }
 if(!best){
  // A delayed request can arrive between the last usable phrase cuts.
  // Keep the 10-second minimum and leave space for the next rotation.
  const duration=Math.min(18,Math.floor(a.last-base-.08))
  if(duration<10)return null
  const begin=base,cut=begin+.67*duration,x=profile(from,cut-2.6)
  for(const dst of entries){
   const entry=dst.cue-duration*.67
   if(entry<.86||entry+duration+.86>b.last-33)continue
   const y=profile(to,dst.cue-2.6),both=x[0]>.22&&y[0]>.22
   const harmony=affinity(from,to,begin+duration*.49,entry+duration*.49)
   const score=harmony-.015*(dst.cue-13)-shelter(from,to,begin,entry,duration)
   if(!best||score>best.score)best={enhanced:true,from,to,begin,entry,cut,duration,score,diff:1,risk:1,both,harmony,bpms:[section(a,cut).bpm,dst.bpm]}
  }
 }
 return best
}
// Prefer a strong transient with a regular preceding/following pulse.
// A double-time BPM estimate is also evaluated at half speed.
function anchor(z,center,bpm,side){
 const step=220,first=Math.round((center-1.9)*RATE),flux=[],hits=[]
 let prev=0
 for(let k=0;k<760;k++){
  let e=0
  for(let i=first+k*step,j=i+step;i<j;i++)e+=z[i]**2
  const v=Math.sqrt(e)
  flux.push(Math.max(0,v-prev))
  prev=.67*prev+.33*v
 }
 function near(k){let v=0;for(let j=k-5;j<=k+5;j++)v=Math.max(v,flux[j]||0);return v}
 for(let k=300;k<462;k++){
  if(flux[k]<near(k)||flux[k]===0)continue
  const time=(first+k*step)/RATE,beat=bpm?Math.round(60*RATE/(bpm*step)):0
  if(Math.abs(time-center)>.4)continue
  const periodic=beat?Math.max(near(k+side*beat),near(k+side*2*beat)*.6):0
  hits.push({time,weight:(flux[k]+Math.min(flux[k],periodic)*.55)*(1-.72*Math.abs(time-center))})
 }
 return hits.sort((a,b)=>b.weight-a.weight)[0]?.time??center
}
function blendParts(buf,at,read,d,isNext,p,center,shift){
 const n=RATE*d,m=Math.round(center*RATE),offset=Math.round(at*RATE)
 // Use the post-alignment fit. Tighter handover for clashing leads
 // in the catch-all instrument group, wider for compatible textures.
 const tonal=limit((p.aligned+.06)*1.55,0,1)
 const narrow=limit((.04-p.aligned)*6,0,1)
 const bands=[
  p.both?(isNext?[-.04,.005]:[-.14,.013]):(isNext?[-center,.5]:[-.75,d-center]),
  [-.65-tonal*.85,.65+tonal*.85],
  isNext?[-1.1-tonal*2.25+.85*narrow,2.5-1.7*narrow]:[-2.4+1.6*narrow,1.3+tonal*2.25-1.05*narrow],
  isNext?[.12,Math.min(d-center,3.6)]:[-Math.min(center,3.6),-.12],
  isNext?[-.42-tonal*.9,2.5]:[-2.5,.42+tonal*.9],
  isNext?[-.28-tonal*.8,2.1]:[-2.1,.28+tonal*.8],
  [-1.45,1.45]]
 // Reuse per-frame gain for both stereo channels. Outside a fade each
 // part either equals the source gain or has a constant gain.
 const output=[new Float32Array(n),new Float32Array(n)]
 const residue=new Float32Array(n),curve=new Float32Array(n)
 for(let j=6;j>=0;j--){
  const k0=Math.max(0,m+bands[j][0]*RATE),k1=Math.min(n-1,m+bands[j][1]*RATE)
  const out=j===6?residue:curve
  const l=Math.ceil(k0),r=Math.ceil(k1)
  out.fill(isNext?0:1,0,l);out.fill(isNext?1:0,r)
  for(let i=l;i<r;i++){
   const angle=Math.PI*.5*smooth((i-k0)/(k1-k0))
   out[i]=isNext?Math.sin(angle):Math.cos(angle)
  }
  const start=j===6?0:Math.max(0,Math.min(l,Math.floor(m-1.45*RATE)))
  const end=j===6?n:Math.min(n,Math.max(r,Math.ceil(m+1.45*RATE)))
  if(j!==6)for(let i=start;i<end;i++)curve[i]-=residue[i]
  for(let ch=0;ch<2;ch++){
   const mix=output[ch]
   if(j===6){
    const sample=buf.getChannelData(ch)
    for(let i=0;i<n;i++)mix[i]=sample[offset+i]*residue[i]
   }else{
    const sample=read(j,ch)
    for(let i=start;i<end;i++)mix[i]+=sample[shift+i]*curve[i]
   }
  }
 }
 return output
}
async function weave(p){
 if(!p.enhanced)return originalWeave(p)
 const {from,to,begin,duration:d}=p,n=d*RATE
 const [a,b,la,lb]=await Promise.all([master(from),master(to),slice(from,begin,d),slice(to,p.entry-.85,d+1.7)])
 trim()
 let pivot=d*.49,shift=0
 if(p.both){
  pivot=anchor(la(0,0),pivot,p.bpms[0],-1)
  shift=anchor(lb(0,0),d*.49+.85,p.bpms[1],1)-.85-pivot
 }
 const entry=p.entry
 p={...p,aligned:affinity(from,to,begin+pivot,entry+pivot)}
 const x=blendParts(a,begin,la,d,false,p,pivot,0)
 const y=blendParts(b,entry,lb,d,true,p,pivot,Math.round(entry*RATE)-Math.round((p.entry-.85)*RATE))
 if(!p.both)support(x,y,a,b,p,entry)
 const buf=decoder.createBuffer(2,n,RATE),acc=new Float64Array(n+1),g=vol(track(from)),h=vol(track(to))
 const left=buf.getChannelData(0),right=buf.getChannelData(1)
 for(let i=0;i<n;i++){
  left[i]=x[0][i]*g+y[0][i]*h;right[i]=x[1][i]*g+y[1][i]*h
  acc[i+1]=acc[i]+.5*(left[i]**2+right[i]**2)
 }
 let level=1,target=1
 for(let i=0;i<n;i++){
  if(i%220===0){
   const j=i+110,l=Math.max(0,j-32000),r=Math.min(n,j+32000)
  const rms=Math.sqrt((acc[r]-acc[l])/(r-l))
  target=limit((.043/Math.max(.0001,rms))**.87,.59,2.25)
  }
  level+=(target-level)/10900
  const gain=1+(level-1)*smooth(i/n/.23)*smooth((1-i/n)/.23)
  left[i]*=gain;right[i]*=gain
 }
 return {buf,entry,a,b,pivot}
}

'use strict'
// Energy, tone, danger, tension. Listening estimates indexed by  catalogue ID.
function rank(field,quiet=false,lift=0){
 const place=field.place,activity=field.cue===2?5:field.row[7]||0
 const combat=activity===5
 const goal=field.target.slice()
 if(quiet){goal[0]=Math.max(1,goal[0]-5);goal[3]=Math.max(1,goal[3]-3)}
 if(field.cue===2&&lift){
   // Give high stakes greater emotional weight without discarding the GM offset.
   goal[1]=Math.max(1,Math.min(20,goal[1]-(lift>=15?Math.round((field.automatic[1]-7)*.52):0)))
  }
  const matches=tracks.map(t=>{
  const id=t.id,v=t.axes
  const distance=Math.hypot(...v.map((x,k)=>(x-goal[k])*[1,1,1.14,.95][k]))
  const room=local[place].indexOf(id)
  const action=activities[activity].includes(id)
  const battle=activities[5].includes(id)
  let score=100-3*distance
  if(room>=0)score+=room===0?13:7
  if(combat){
   if(!battle)score-=160
   if(field.cue===2&&bands[lift]&&!bands[lift].includes(id))score-=70
   if(battle&&accent[place].includes(id))score+=11
   if(lift&&battle){
    const threat=({3:7,6:10,10:13,15:16,19:19})[lift]
    score-=Math.abs(v[2]-threat)*2.25
   }
   score-=Math.abs(v[2]-goal[2])*2
   if(lift===19&&pack.darkFinale?.includes(id)&&goal[1]<=7)score+=4
  }else{
   if(battle&&goal[2]<11&&activity!==4)score-=38
   if(activity>1)score+=action?24:-8
   if(field.cue===1&&t.scenes.some(n=>['Intrigue','Threat','Horror'].includes(n)))score+=18
  }
  if(field.favorites?.includes(id))score+=9;return {id,t,score,room,action}
 })
 return matches.sort((a,b)=>b.score-a.score||a.id-b.id)
}
// Keep scene and danger as the primary filters. For a natural rotation
// prefer a good join among the next few closely matched recordings.
function next(list,playing,history,at){
 const other=list.filter(x=>x.id!==playing.id),valid=other.filter(x=>x.score>list[0].score-32)
 if(!valid.length)return other[0]
 const fresh=valid.filter(x=>!history.includes(x.id))
 if(!fresh.length)return valid.reduce((a,b)=>history.indexOf(a.id)>history.indexOf(b.id)?a:b)
 const options=fresh.filter(x=>x.score>=fresh[0].score-11).slice(0,4)
 if(!pack.analysis||options.length===1)return options[0]
 const fit=choice=>{
  const p=plan(playing.id,choice.id,at)
  if(!p)return -1000
  const risk=shelter(playing.id,choice.id,p.begin,p.entry,p.duration)
  return choice.score+9*p.harmony-6*p.risk-6*Math.min(2,risk)-4*p.diff
 }
 return options.map(x=>[x,fit(x)]).sort((a,b)=>b[1]-a[1])[0][0]
}


return {track,vol,plan,weave,master,rank,next,trim}}
