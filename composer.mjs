// v3 public score. Integer milliseconds, four beats per bar. Only the GM
// chooses a seed. Any listener can address a bar without replaying history.
// The seed selects a stable ensemble and tonal centre for the whole score.
// A change in urgency keeps the scale, moves the harmony and changes phrasing.
const modes={
  Major:[0,2,4,5,7,9,11], Dorian:[0,2,3,5,7,9,10],
  Lydian:[0,2,4,6,7,9,11], Mixolydian:[0,2,4,5,7,9,10],
  Minor:[0,2,3,5,7,8,10], Phrygian:[0,1,3,5,7,8,10],
  'Phrygian dominant':[0,1,4,5,7,8,10], 'Harmonic minor':[0,2,3,5,7,8,11]
}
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
export const locations=Object.freeze(['Auto',...scenes.map(x=>x.name),harbor.name,...extraPlaces.map(x=>x.name)])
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
export const moodNames=Object.freeze(moods.map(m=>m.name))
export const selectedThemes=s=>s.themes?.at(-1)??[0,0,0]
export const activities=Object.freeze(['Auto','Exploration','Social','Stealth','Chase','Combat','Ceremony'])
const homeAxes=[[5,16,2,3],[3,17,2,5],[8,12,5,6],[16,18,2,4],[3,8,3,6],
  [10,12,5,6],[4,6,9,12],[7,9,5,10],[6,9,2,4],[15,18,2,4],[11,15,3,5],[7,11,6,8],[4,6,11,14]]
const presets=[null,[3,16,1,2],[17,19,1,3],[4,5,2,5],[5,17,2,6],[6,7,9,14],[15,9,12,14],[20,6,19,18]]
const beatByEnergy=[760,740,720,696,680,660,640,620,600,580,560,540,520,505,490,480,465,450,435,416]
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
  const [,place,preset,x,y,danger,tension,activity,off]=row
  const extra=extraPlaces[place-10]
  const family=extra?[3,0,2,6][place-10]:place-1
  const seed=place?((s.seed&~15)|family)>>>0:(s.seed??0)
  const scene=extra??seedScene({seed}), index=extra?place-1:scene===harbor?8:seed%8
  const base=homeAxes[index].slice()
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
  return {seed,base,legacy,live,baseActivity,active,style,cue,off:!!off,preset,place,scene,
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
function moveVector(s,value,now){
  if(!Array.isArray(value)||value.length!==4||!value.every(v=>Number.isInteger(v)&&vectorOk(v)))
    throw Error('Invalid manual vector')
  if(s.paused&&now>=s.stopAt)return {...s,vectors:[[0,...value,...value]]}
  const at=Math.round(now+250)
  const previous=trimRows((s.vectors??[]).filter(r=>r[0]<at),0,now-9000).slice(-31)
  const old=moodState(s,at)
  // Seed the preceding bars for deterministic scheduler lookback.
  if(!previous.length)previous.push([0,...old.legacy,...old.legacy])
  previous.push([at,...offsetAt(s,at,old.legacy),...value])
  return {...s,vectors:previous}
}

export function moodState(s,now,editing=false){
  const playing=s.v===3&&(!s.paused||now<s.stopAt)
  const n=playing?barAt(s,now):0
  const row=editing||!playing?selectedThemes(s):s.themes?latest(s.themes,n):[0,0,0]
  const [_,event,,lift]=playing?latest(s.marks,now):[0,0]
  return {...project(resolveMood(s,row,event,s.autoFast,lift),s,now,!playing),row,n}
}
function themed(s,n,event,fast=s.autoFast,lift,planning=false){
  if(!s.themes&&!s.vectors){
    if(planning||!s.swells)return s
    const time=anchor(s,n).start
    if(!s.swells.some(([at])=>at<=time&&at+8500>time))return s
  }
  const row=s.themes?latest(s.themes,n):[0,0,0]
  const mark=event===undefined?latest(s.marks,anchor(s,n).start):null
  const f=project(resolveMood(s,row,event??mark[1],fast,lift??mark?.[3]),s,
    planning?0:anchor(s,n).start,planning)
  const [energy,tone]=f.live
  // Presets on the vector timeline supply offsets only. No hidden
  // activity, tempo or harmony lock survives centering the controls.
  const override=s.vectors?{name:moodNames[f.preset]}:{...moods[f.preset]}
  if(f.edited||f.off||f.preset||f.cue){
    override.style=f.style
    if(f.custom){
      override.mode=tone<=3?'Phrygian':tone<=6?'Harmonic minor':tone<=9?'Minor':tone<=12?'Dorian':
        tone<=15?'Mixolydian':tone<=18?'Major':'Lydian'
      if(!f.preset)override.name=moodTitle(f.live)
      delete override.roots
    }
    if(f.active===5||f.active===4||f.cue)delete override.roots
    if(f.custom||f.active!==f.baseActivity||f.cue||row[7])override.beat=beatByEnergy[energy-1]
  }
  return {...s,seed:f.seed,override,field:f}
}
function target(s,color,fast){
  const scene=palette(s)
  color=s.override?.style??color
  const c=(scene.feel==='reel'||scene.feel==='sway'||scene===chamber) && color===1 ? 0 : color
  const beat=s.override?.beat??(c===2 ? (fast?416:antiphonal(s.seed)?500:rallyScore(s.seed)?480:455) : c===1 ? 580 : scene.beat)
  return [c,beat]
}
export function changeChoice(s,axis,value,now){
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
    if(axis==='map'){
      if(!Array.isArray(value)||value.length!==2||!value.every(z=>whole(z,20)&&z>0))throw Error('Invalid point')
      v.splice(0,2,...value.map((z,i)=>z-field.automatic[i]))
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
    s=moveVector(s,v,now)
  }
  if(!validAxes(axes))throw Error('Invalid coordinates')
  return selectThemes(s,place,preset,now,axes.some(Boolean)?axes:[])
}
export function selectThemes(s,place,mood,now,axes=choice(s)){
  if(!Array.isArray(axes)||!validAxes(axes))throw Error("Invalid controls")
  if(!whole(place,locations.length-1)||!whole(mood,moods.length-1)||!Number.isFinite(now)||now<0)
    throw Error('Invalid musical choice')
  if(s.v!==3){
    if(!s.paused)throw Error('Stop legacy playback first')
    const fresh=beginMusic(s,now)
    return {...fresh,paused:true,stopAt:0,themes:[[0,place,mood,...axes]]}
  }
  if(!musicValid(s))throw Error('Invalid score')
  if(s.paused && s.stopAt<=now)return {...s,seq:s.seq+1,themes:[[0,place,mood,...axes]]}
  const time=Math.round(now+850)
  const cut=time<=s.at?0:barAt(s,time-1)+1
  const themes=trimRows((s.themes??[[0,0,0]]).filter(r=>r[0]<cut),0,barAt(s,now-9000)).slice(-15)
  themes.push([cut,place,mood,...axes])
  const next={...s,seq:s.seq+1,themes}
  const fast=!!s.autoFast||(!s.themes&&s.grid.at(-1)[3]===416)
  if(fast)next.autoFast=true
  else delete next.autoFast
  const [color,beat]=target(themed(next,cut,s.marks.at(-1)[1],fast,s.marks.at(-1)[3],true),s.marks.at(-1)[1],fast)
  next.grid=cut?regrid(s,cut,now,color,beat):[[0,s.at,color,beat]]
  return next
}

const thirds=slots=>slots.map(x=>x*4/3)
const phrasing={
  sway:[[0,2,3,6,8],[0,3,5,6,9],[0,2,4,6,9,11],[0,5,6,8]].map(thirds),
  lilt:[[0,3,6,8,11,14],[0,4,7,10,12],[0,3,8,11],[0,6,8,12]],
  air:[[0,6,9],[0,3,8,14],[0,8,11],[0,5,10,12]],
  march:[[0,6,8,12],[0,3,4,8],[0,4,8,14],[0,6,12]],
  reel:[[0,2,4,7,8,10,12,14],[0,3,4,6,8,12,14],[0,2,5,7,8,12],[0,2,4,8,10,14]],
  chorale:[[0,8],[0,6,8,12],[0,12],[0,4,8]],
  cross:[[0,3,5,6,10,12],[0,3,6,8,11,14],[0,2,6,10,13],[0,3,6,11]],
  drone:[[0,10],[0,7,12],[0],[0,4,12]],
  step:[[0,3,4,8,12],[0,4,6,9,12],[0,6,8,10,14],[0,3,8,12]]
}
const latest=(list,at)=>list.findLast(x=>x[0]<=at) || list[0]
const whole=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max
const ordered=(rows,max,check)=>Array.isArray(rows)&&rows.length>0&&rows.length<=max&&
  rows.every((r,i)=>Array.isArray(r)&&whole(r[0])&&(!i || rows[i-1][0]<r[0])&&check(r,i))

// Quiet is a reversible musical transition, measured on the shared clock.
export function quietDepth(arc,time) {
  if(!arc)return 0
  const [at,from,to]=arc
  const u=Math.max(0,Math.min(1,(time-at)/Math.max(1,12000*Math.abs(to-from))))
  return from+(to-from)*u*u*(3-2*u)
}
export function quietArc(previous,now,on) {
  const at=Math.round(now+250)
  return [at,quietDepth(previous,at),Number(on)]
}
// Adjacent steps differ by at most 10.35%. Keep the old home tempos
// addressable and round to integer milliseconds on the GM only.
const tempoSteps=[456,480,495,520,540,580,640,680,696,760]
function tempoPath(from,to){
  const path=[]
  while(Math.max(from,to)>Math.min(from,to)*1.104){
    from=to<from ? tempoSteps.find(v=>v*1.104>=from) :
      tempoSteps.findLast(v=>v<=from*1.104)
    path.push(from)
  }
  return [...path,to]
}
export function musicValid(s) {
  if(s?.v!==3 || Object.keys(s).length!==6+Number(s.wake!==undefined)+Number(s.swells!==undefined)+Number(s.vectors!==undefined)+Number(s.autoFast===true)+Number(s.themes!==undefined)+Number(s.quiet===true)+Number(s.hush!==undefined)+2*Number(s.paused===true) || !whole(s.seq) ||
    !whole(s.at) || !whole(s.seed,0xffffffff)) return false
  if(s.paused===true && !whole(s.stopAt))return false
  if(s.wake!==undefined&&(!whole(s.wake)||!s.hush||s.wake>s.hush[0]))return false
  if(s.swells!==undefined&&!ordered(s.swells,24,r=>r[0]>=s.at&&r.length===5&&
    r.slice(1).every(x=>Number.isInteger(x)&&Math.abs(x)<=8)))return false
  if(s.vectors!==undefined&&!ordered(s.vectors,32,r=>r.length===9 &&
    r.slice(1).every(vectorOk)&&r.slice(5).every(Number.isInteger)))return false
  if(s.autoFast!==undefined && (s.autoFast!==true||!s.themes))return false
  if(s.themes!==undefined && !ordered(s.themes,16,([,loc,m,...rest])=>
    validAxes(rest) && whole(loc,locations.length-1) && whole(m,moods.length-1)))return false
  if(s.hush!==undefined && (!Array.isArray(s.hush)||s.hush.length!==3||!whole(s.hush[0])||
    !Number.isFinite(s.hush[1])||s.hush[1]<0||s.hush[1]>1||s.hush[2]!==Number(!!s.quiet)))return false
  return ordered(s.grid,16,([bar,t,color,beat,...extra],i)=>{
    if(extra.length || !whole(t) || !whole(color,2)||!(tempoSteps.includes(beat) || !!s.themes&&beatByEnergy.includes(beat) || color===2 && [416,455,500].includes(beat))) return false
    if(!i) return t>=s.at && (bar ? t>s.at : t===s.at)
    const [prev,start,,ms]=s.grid[i-1]
    return t===start+(bar-prev)*4*ms
  }) && ordered(s.marks,32,([t,color,p,...extra])=>
    (!extra.length || (color===2&&extra.length===1&&whole(extra[0],20)&&extra[0]>0)) && t>=s.at &&
    whole(color,2)&&Number.isFinite(p)&&p>=0&&p<=1)
}
export function barAt(s,time) {
  const g=s.grid.findLast(r=>r[1]<=time)||s.grid[0]
  return g[0]+Math.max(0,Math.floor((time-g[1])/(4*g[3])))
}
function anchor(s,n) {
  const [i,t,color,beat]=latest(s.grid,n)
  return {n,start:t+(n-i)*4*beat,beat,color}
}
export function beginMusic(old,now,seed=old.v===3&&old.paused&&old.stopAt===0?old.seed:Math.floor(Math.random()*4294967296)) {
  if(old.v===3 && old.paused && old.stopAt>now) {
    const {paused,stopAt,...continueScore}=old
    return {...continueScore,seq:old.seq+1}
  }
  const at=Math.round(now+1000)
  const [,place,mood]=selectedThemes(old)
  const s={v:3,seq:old.seq+1,at,seed,marks:[[at,0,0]]}
  const axes=choice(old)
  const offset=offsetOf(old)
  if(old.vectors)s.vectors=[[0,...offset,...offset]]
  if(place||mood||axes.length||s.vectors)s.themes=[[0,place,mood,...axes]]
  return {...s,grid:[[0,at,...target(themed(s,0,0,false,undefined,true),0,false)]]}
}
function trimRows(rows,column,before) {
  const i=rows.findLastIndex(x=>x[column]<=before)
  return rows.slice(Math.max(0,i))
}
// A short accent never resets the phrase, tempo grid or combat clock.
export function swellMusic(s,now,delta,paired=false){
  const at=paired?Math.max(s.at,s.marks.at(-1)[0]):Math.max(s.at,Math.round(now+500))
  const swells=(s.swells??[]).filter(r=>r[0]<at&&r[0]>now-18000).slice(-23)
  swells.push([at,...delta])
  const next={...s,seq:s.seq+Number(!paired),swells}
  if(!musicValid(next))throw Error('Invalid accent')
  return next
}
export function shapeMusic(s,now,color,power,fast=false,lift=0) {
  if(!whole(lift,20)||(color!==2&&lift))throw Error('Invalid musical lift')
  if(lift&&!s.themes)s={...s,themes:[[0,0,0]]}
  if(!musicValid(s)||!whole(color,2)||!Number.isFinite(power)||power<0||power>1) throw Error('Invalid score')
  // New rhythm and instrumentation can react quickly. Melody, harmony and
  // tempo may only change at a downbeat beyond the committed ten seconds.
  const previous=s.marks.at(-1)[1]
  const at=Math.max(s.at,Math.round(now+(color!==previous ? 500 : 1500)))
  const marks=trimRows(s.marks.filter(row=>row[0]<at),0,now-9000).slice(-31)
  marks.push(lift?[at,color,power,lift]:[at,color,power])
  // The live overlay never consumes or rewrites a GM choice.
  const boundary=now+(s.themes && (previous!==color||lift!==(s.marks.at(-1)[3]??0))?850:10000)
  const bar=anchor(s,barAt(s,boundary))
  const cut=bar.n+(bar.start<boundary?1:0)
  const view=themed(s,cut,color,fast,lift||undefined,true)
  const [c,beat]=target(view,color,fast)
  const grid=cut?regrid(s,cut,now,c,beat):[[0,s.at,c,beat]]
  const next={...s,seq:s.seq+1,grid,marks}
  if(s.themes&&color===2&&fast)next.autoFast=true
  else delete next.autoFast
  return next
}
function regrid(s,cut,now,gridColor,beat){
  const grid=trimRows(s.grid.filter(r=>r[0]<cut),1,now-9000)
  const [i,t,c,b]=grid.at(-1)
  if(c!==gridColor || b!==beat){
    let time=t+(cut-i)*4*b,n=cut
    for(const ms of tempoPath(b,beat)){
      grid.push([n++,time,gridColor,ms])
      time+=4*ms
    }
    // The scheduler looks back 3.4 s. Discard older history before
    // dropping any future tempo steps on a rapid reversal.
    if(grid.length>16)grid.splice(0,grid.length-16)
  }
  return grid
}

// Stateless draws avoid changing the rest of a piece when a part is omitted.
function draw(seed,n,salt) {
  let x=seed ^ Math.imul(n+1,0x9e3779b1) ^ Math.imul(salt,0x85ebca6b)
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}
const pick=(a,x)=>a[x%a.length]
const mod7=n=>((n%7)+7)%7
const pitch=(d,key,scale)=>60+key+12*Math.floor(d/7)+scale[mod7(d)]
function chordName(tone,root){
  const a=tone(root), third=tone(root+2)-a, fifth=tone(root+4)-a
  return chords[a%12]+(fifth===6?'dim':fifth===8?'aug':third===3?'m':'')
}
// Scale-degree guide points for a two-bar question. Keep these recognisable
// through different chord voicings, rather than restarting from each root.
const themes=[
  [[7,4,7,8],[8,7,6,5]], [[7,8,9,11],[10,9,7,8]],
  [[9,8,7,5],[6,8,9,8]], [[7,9,8,7],[6,5,6,7]],
  [[7,6,7,9],[9,8,6,7]], [[4,5,7,8],[9,7,8,6]],
  [[9,7,8,9],[10,9,8,7]], [[7,9,11,10],[9,7,6,7]]
]
function themeId(seed,section,scene){
  return scene.feel==='march' && section===0 && (seed&24)===0 ? 0 : draw(seed,section,47)%themes.length
}
// Four-bar phrases form a 32-bar arc. The plan contains musical intentions
// only. No clock, event history, audio or player-specific data lives here.
// Choose the distance between the opening and its return in whole phrases.
// A late return goes directly into development instead of quoting twice.
const routes={
  3:['reprise','bridge','build','recall'],
  4:['bridge','reprise','build','recall'],
  5:['development','bridge','reprise','build'],
  6:['development','bridge','build','reprise']
}
const returns={
  lilt:[3,4], march:[4], reel:[5,6], cross:[4,5],
  drone:[3], step:[3,5], sway:[4,5], air:[4], chorale:[4]
}
function phrasePlan(seed,block,feel){
  const distance=pick(returns[feel],draw(seed,block,318))
  return ['statement','answer','variation',...routes[distance],'close']
}
// Suspense only quotes the head of the question. Combat has its own subject.
function quote(hook,color){
  return color===1?hook.slice(0,Math.max(2,Math.ceil(hook.length/2))):hook
}
const pulses={
  sway:[[0,4,8,12],[0,4,8,12]],
  lilt:[[0,3,6,8,12,14],[0,3,6,8,11,14]],
  air:[[0,6,12],[0,6,10]],
  march:[[0,3,6,8,12],[0,3,6,8,14]],
  reel:[[0,4,8,12],[0,4,8,12]],
  chorale:[[0,8],[0,6,12]],
  cross:[[0,3,6,10,12],[0,3,6,10,14]],
  drone:[[0,3,10],[0,3,12]],
  step:[[0,4,6,10,12],[0,4,6,10,14]]
}
const cadenceLines=[[7,8,9,8],[9,10,11,9],[6,5,6,8],[8,7,5,6],[9,8,7,8]]
function makePlan(seed,block) {
  const scene=palette({seed}), feel=scene.feel
  const main=themeId(seed,block*2,scene)
  const other=(main+1+draw(seed,block,66)%(themes.length-1))%themes.length
  const form=phrasePlan(seed,block,feel)
  const question=phrasing[feel]
  const hook=feel==='march'?[[0,6,8,11,14],[0,4,6,10]]:
    feel==='drone'?[[2,7,10],[0,6,10]]:[0,1].map(i=>pick(question,draw(seed,block,11+i)))
  const bassFigure=pick(broken,draw(seed,block,11))
  const bars=[]
  for(let i=0;i<32;i++){
    const n=block*32+i, phrase=Math.floor(i/4), bar=i%4
    const role=form[phrase], bridge=role==='bridge'||role==='build'
    // Let the new player quote the first bar before varying its answer.
    // The next landing guides the last note, so keep that guide as well.
    const motif=bridge?other:main
    const homecoming=role==='reprise'||role==='recall'
    const repeat=bar<2 && (role==='statement' || role==='variation' && bar===0)
    const closing=bar===3
    const variant=draw(seed,Math.floor(n/4),13)
    let line=bar<2 ? themes[motif][bar] :
      closing ? (i%8===7?[9,8,7,7]:[9,8,7,6]) : pick(cadenceLines,variant)
    if(feel==='drone' && !bridge){
      if(bar===0)line=[9,8,8,7]
      if(bar===1)line=[7,6,5,4]
    }
    // Repeat the opening harmony through its approach to bar three. This
    // lets the line resolve the same way even when the next answer differs.
    if(homecoming && bar===2)line=bars[2].line
    // Expand the start of the theme in the answer. In development,
    // turn its second half upside down around the first degree it sings.
    if(role==='development' && bar<2){
      const source=bars[1-bar].line
      line=source.map(d=>Math.max(4,Math.min(11,2*source[0]-d)))
    }
    // Let the last answer resolve before the turnaround. The next cycle
    // can start from that held tonic, or a fade can finish over it.
    if(feel==='reel' && i===30)line=[9,8,7,7]
    const rest=closing && i%8===7
    const entrances=[question,rhythms[1],rhythms[2]].map((patterns,color)=>{
      if(feel==='reel' && !color && i>=30)return i===30?[0,4,8]:[0]
      if(feel==='sway' && !color && closing)return rest ? (i===23?[0]:[0,4]) : thirds([0,3,6,8])
      if(homecoming && bar<2)return quote(hook[bar],color)
      if(repeat)return hook[bar]
      if(role==='answer' && bar===0)
        return hook[0].filter(p=>p<8).map(p=>p*2)
      if(role==='development' && bar<2)return hook[1-bar]
      if(closing)return rest?[0,5]:[0,4,8,11]
      return pick(patterns,draw(seed,Math.floor(n/4),bar+19))
    })
    const pulse=pulses[feel][i%2]
    // Share strong positions across activity changes. Subdivisions and
    // pickups change around them. The fourth bar makes room for a cadence.
    const motion=[...new Set([...pulse,0,4,8,12,...(bridge?[2,10,14]:[6,10])])].sort((a,b)=>a-b)
    const drive=rest?[0,4,6,8]:motion
    const drums=rest?[0,8]:[...new Set([0,pulse[1],8,pulse.at(-1),...(closing?[12,14]:[])])].sort((a,b)=>a-b)
    const harmonyBar=homecoming && bar<=2 ? block*32+bar : n
    bars.push({role,motif,line,entrances,pulse,bassFigure,drive,drums,harmonyBar,
      strength:[.96,1,.91,1.04,.95,1.08,1.05,.98][phrase],rest})
  }
  return bars
}
// A bounded cache avoids planning 32 bars on every HUD refresh. Index by
// absolute bar so a reconnect in the bridge reconstructs the same reprise.
let planCache
function plannedBar(seed,n){
  const block=Math.floor(n/32)
  if(planCache?.seed!==seed || planCache.block!==block)
    planCache={seed,block,bars:makePlan(seed,block)}
  return planCache.bars[n%32]
}
const onChord=(d,root)=>[0,2,4].includes(mod7(d-root))
const degrees=[3,4,5,6,7,8,9,10,11,12]
function landing(guide,root){
  return degrees.filter(d=>onChord(d,root)).reduce((a,b)=>Math.abs(b-guide)<Math.abs(a-guide)?b:a)
}
// Find a singable path between known downbeats. Only the current colour
// participates, so a future event never rewrites an already scheduled bar.
function melody(s,n,color,root,tone,hits) {
  const scene=palette(s)
  const line=plannedBar(s.seed,n).line
  const first=landing(hits.length===1?7:line[0],root)
  const next=landing(plannedBar(s.seed,n+1).line[0],harmony(s,n+1,color,anchor(s,n).beat))
  const close=(n%8===7 || (scene.feel==='reel' && !color && n%32===30)) && root===0
  let paths=[{d:first,cost:0,notes:[first]}]
  for(let i=1;i<hits.length;i++){
    const pos=hits[i], end=i===hits.length-1
    const chord=(pos===4 && scene.feel==='march') || pos===8 || (hits[i+1]??16)-pos>=5 || (end && n%4===3)
    const t=3*i/(hits.length-1),k=Math.floor(t)
    const aim=line[k]+((line[k+1]??line[k])-line[k])*(t-k)
    const options=close&&end?[7]:degrees.filter(d=>!chord||onChord(d,root))
    paths=options.map(d=>{
      const arrival=Math.abs(tone(d)-tone(next))
      const weight=(d-aim)**2+(end?Math.max(0,arrival-2)**2*.9:0)
      let cost=Infinity,best
      for(const prev of paths){
        const leap=Math.abs(tone(d)-tone(prev.d))
        const step=leap===0?5.2:Math.max(0,leap-2)*.45+Math.max(0,leap-5)**2*4
        if(prev.cost+step<cost){cost=prev.cost+step;best=prev}
      }
      return {d,cost:cost+weight,notes:[...best.notes,d]}
    })
  }
  return paths.reduce((a,b)=>a.cost<b.cost?a:b).notes
}
// Entry positions in sixteenths. The second half of each four-bar phrase
// answers the first. The strongest beats resolve into the local triad.
const rhythms=[null,
  [[0,7,12],[0,10],[2,6,8,14],[0,6,11,14],[0,8],[0,3,12]],
  [[0,3,6,8,10,12],[0,4,6,8,14],[0,2,6,8,11,14],[0,6,8,10,12],[0,3,4,8,12,14],[0,4,8,11,14]]
]
const broken=[[0,4,7,9,7,4],[0,7,4,9,4,7],[0,2,4,7,9,11],[0,4,9,7,4,2],[0,7,9,4,7,11]]
const accents={air:'pizz',sway:'pizz',drone:'pizz',march:'timpani',reel:'pizz',cross:'rim',chorale:'bow',step:'spinet'}
const accentDegree={pizz:-7,timpani:-7,spinet:7,bow:-3}

const chords=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B']
// Minor-mode combat alternates statements, instrumental answers and gaps.
// All pitches in the bass and accompaniment follow the current harmony.
// The form is addressed by absolute bar and never encodes a game outcome.
const dramatic=scene=>['Minor','Harmonic minor','Phrygian'].includes(scene.mode)
const battleRoots=[
  [0,0,5,0, 0,3,5,4, 5,5,6,0, 3,5,6,4, 0,0,3,3, 5,6,0,4, 0,5,3,4, 5,4,0,0],
  [0,0,6,0, 3,0,5,6, 2,2,5,3, 6,0,5,4, 3,3,0,0, 5,3,6,4, 0,3,5,6, 3,4,0,0]
]
const battleForm=['challenge','retort','ascent','collision','suspension','gathering','surge','echo']
const attacksByPhrase=[
  [[0,3,6,10],[0,6,11,14],[0,5,8,11],[0,7,10,14]],
  [[0,3,6,10],[0,3,7,11],[0,6,8,12],[0,4,6,10,13,15]],
  [[0,6,10],[0,3,8,14],[0,6,10],[0,3,6,10,14]],
  [[0,3,6,8,11,14],[0,3,6,10],[0,4,7,10,13],[0,3,6,11]],
  [[],[10],[0,10],[0,6,10]],
  [[0,6,10],[0,3,6,10],[0,3,6,10,14],[0,3,6,8,10,12,14]],
  [[0,3,6,10],[0,3,6,10,14],[0,3,6,8,11,14],[0,4,7,10,12,14]],
  [[0,6,10],[0,3,6,10,12,14],[0,6],[0]]
]
// Keep the two-bar call recognizable across changes of register. The
// landing at the fifth gets both a longer note and space in the backing.
const behemothRoots=[
  0,4,5,5, 3,3,4,4, 0,4,5,5, 0,0,4,4,
  5,5,3,3, 5,5,4,4, 0,4,5,5, 3,3,4,4
]
const behemothTheme=[
  [[0,2,4,10,12],[0,0,4,3,2]],
  [[0,6,8,12],[1,1,-3,-1]],
  [[0,4,7,8,12],[0,2,1,0,-2]],
  [[0,6,8,10,12],[0,2,3,2,0]]
]
function behemoth(seed,n,low,tone,put,heat){
  const b=n%32, f=Math.floor(b/4), k=b%4
  const motif=draw(seed,Math.floor(n/32),503)%2
  const head=(f===0||f===2||f===6)&&k<2
  const answer=f===1||f===3||f===5||f===7
  const voice=head?(f===2?'cello':'trombone'):f===4||f===3?'cello':'strings'
  const weight=f===4 ? .94:f>=6?1.06:1
  // Keep the opening accent. Shorten the return, then expand its answer.
  const repeat=(Math.floor(n/32)*3+(f===6?2:f===2?1:0))%4
  const replies=[
    null,
    [[[0,2,4,10,12],[0,0,4,2,0]],[[0,4,8,12],[-1,1,1,-1]]],
    [[[0,2,4,10,12],[0,0,4,5,4]],[[0,4,6,8,12],[1,-1,1,-1,-3]]],
    [[[0,2,4,10,12],[0,0,4,4,2]],[[0,4,8,12],[-3,-1,1,-1]]]
  ]
  const [positions,arc]=head&&repeat?replies[repeat][k]:behemothTheme[head?k:answer?3-k:k]
  const slots=head?positions:f===4?[0,4,6,12]:f===7?[0,2,4,7,8,12,14]:
    k===3?[0,3,6,8,10,12,14]:positions
  const line=[]
  for(const [j,p] of slots.entries()){
    const guide=arc[Math.round(j*(arc.length-1)/(slots.length-1))]
    const target=guide+7+(f===2?2:f===5?-1:f===7?motif:0)
    const d=head?guide-7:(p%2?target:landing(target,low))-(voice==='cello'?7:0)
    if(!head && line.at(-1)?.d===d && p%4)continue
    line.push({p,d})
  }
  for(const [j,{p,d}] of line.entries()){
    const len=(line[j+1]?.p??16)-p
    const sharp=head&&k===0&&p<4
    const gain=head?(p===4 ? .394:.319):voice==='cello' ? .318:.232
    put(0,voice,tone(d),p,len*(sharp ? .81:1),gain*weight*(p%4 ? .85:1),.07)
  }
  // A single bass lane follows the brass call at the octave. Let the
  // contrabass take the offbeats when the strings answer.
  const base=tone(low-14), bass=base>=40?base-12:base
  const hits=head?(k?[0,4,6,8,12]:positions):
    k===3?[0,4,8,10,12]:answer?[0,4,7,10,12]:[0,3,6,8,12]
  for(const [j,p] of hits.entries()){
    const strong=head?(p===0||p===4||p===8||p===12):p===0||p===(answer?10:8)
    const len=((hits[j+1]??16)-p)*.94
    const pitch=head?tone(line.findLast(x=>x.p<=p).d-7):bass
    put(2,strong?'tuba':'contrabass',pitch,p,len,(strong ? .315:.261)*weight,-.11)
    if(!head&&k===3&&strong)put(1,'trombone',bass+12,p,len,.194*weight,.05)
  }
  const taps=head?(k?[0,2,3,6,7,8,10,11,12,14,15]:[0,2,4,8,9,10,12,14,15]):
    thirds(k===3?[0,1,2,3,5,6,7,8,9,10,11]:answer?[0,2,3,4,5,6,8,9,11]:[0,1,2,3,5,6,7,8,9,11])
  for(const [j,p] of taps.entries()){
    const degree=head?line.findLast(x=>x.p<=p).d+7:low-7+(p%4===0?0:j%2?4:2)
    put(1,'bow',tone(degree),p,Math.min(2,(taps[j+1]??16)-p)*.88,
      (p%4===0 ? .211:.15)*weight,-.22)
  }
  for(const p of [0,4,8,12]){
    const accent=p===0||p===(head?4:k%2?8:12)
    put(3,'drum',accent?36:30,p,accent?5.5:3.3,(accent ? .348:.24)*(.98+.1*heat),-.04)
  }
  if(head && (!k||repeat===0)){
    const hit=tone(k?-8:-10)
    put(3,'timpani',hit>55?hit-12:hit,k?12:4,5,.31,.16)
  }
  const extra=head?[2,9,10,14,15]:thirds(k===3?[1,2,5,7,8,10,11]:answer?[2,4,5,8,11]:[1,2,5,7,8,11])
  for(const p of extra)put(3,'drum',30,p,1.51,.117,.19)
  return {lead:voice,role:['call','descent','return','answer','suspension','variation','reprise','turnaround'][f],motif}
}

// A thirty-bar antiphonal form. Sustain the theme across the gaps in
// the percussion, then split it between the two sides of the ensemble.
const antiphonal=seed=>(seed&0x13005)===0x12004
const antiphonalRoots=[
  0,0,3,0,5,4, 0,3,5,4, 0,6,3,4, 5,3,0,4,
  0,5,6,3, 5,4,0,3, 5,6,4,0
]
// Phrygian answer. Stay on the pedal long enough for the flat second
// to press against it. On the fifth, that same note forms a tritone.
const narrowRoots=[0,0,1,0,4,4, 0,0,1,1,0,3,4,4, 0,0,1,4, 0,0,3,4, 1,1,4,4, 0,0,1,0]
const narrowLines=[
  [[0,2,4,7,8,12],[7,7,8,7,4,4]],
  [[0,5,6,8,11,14],[4,5,4,7,8,7]],
  [[0,3,4,6,10],[8,7,8,5,3]],
  [[0,2,4,8,10,12],[7,8,7,4,5,4]],
  [[0,3,4,8,11],[4,4,8,6,4]],
  [[0,4,6,7,8,12],[8,8,7,6,4,4]],
  [[0,3,4,8,12],[3,4,5,3,7]],
  [[0,6,7,8,13],[7,8,7,4,7]]
]
const narrowOrder=[0,1,2,3,4,5, 0,7,2,6,3,6,5,4, 7,1,2,4, 0,3,6,5, 2,6,4,5, 0,1,2,7]
function narrowPhrase(b,motif){
  const [beats,shape]=narrowLines[narrowOrder[b]]
  // Keep the first gesture, invert the answer, then draw out the final fall.
  if(b===6)return [[0,2,4,6,8,10,12],[7,7,8,7,4,5,4]]
  if(b===14)return [[0,8,10,12],[4,8,7,4]]
  if(b===15)return [[0,3,6,12],[7,8,7,4]]
  if(b===18)return [[0,2,4,7,8,11,12],[7,7,8,7,9,8,7]]
  if(b===26)return [[0,2,4,7,8,12],[7,7,8,7,11,10]]
  if(b===29)return [[0,3,4,6,8],[8,7,4,8,7]]
  if(b===10||b===19)return [[0,3,6,8,11,12],[7,8,7,4,5,4]]
  if((b===9||b===23)&&motif!==1)return [[0,4,7,8,12],[8,5,4,5,8]]
  return [beats,shape]
}
// A longer answer to the fast call. Keep the underlying pulse when the
// low section stretches the tune. The reply changes register and rhythm.
const extendedCall=(seed,beat)=>beat===416&&(seed&1026)===1026
const arcRoots=[0,0,1,4, 0,3,1,4, 5,3,0,1, 5,6,3,4, 0,1,0,4,
  3,5,6,0, 1,3,5,4, 0,1,4,5, 3,1,4,0]
const arcPulses=[
  [0,2,3,6,11,12],[0,5,8,10,12],[0,3,6,8,11,14],[0,6,8,12],
  [0,3,4,7,8,10,14],[0,2,5,8,12],[0,2,4,6,9,12,14],[0,7,10],
  [0,4,6,7,10,13],[0,3,6,10],[0,8,11,14],[0,2,4,7,10,12]
]
// Each pair selects a rhythm and a contour in scale degrees. A return
// inherits the head of a phrase, then breaks away from its cadence.
const arcCells=[
  [[0,[4,7,8,4,3,4]],[1,[4,7,9,8,7]],[2,[8,7,5,8,6,5]],[3,[4,3,4,6]]],
  [[0,[4,7,8,4,8,9]],[4,[10,9,7,6,5,7,10]],[9,[8,5,6,8]],[5,[6,5,4,3,4]]],
  [[3,[5,7,9,10]],[8,[10,7,6,7,9,10]],[1,[11,10,9,8,7]],[2,[8,7,5,3,5,8]]],
  [[6,[9,8,7,9,10,12,11]],[9,[10,8,6,8]],[5,[7,5,7,9,10]],[8,[8,6,4,5,4,6]]],
  [[7,[7,8,7]],[10,[5,8,7,5]],[9,[4,7,8,7]],[11,[4,4,5,4,6,8]]],
  [[1,[7,10,9,7,5]],[2,[5,7,9,12,11,9]],[4,[8,10,8,7,6,8,10]],[3,[11,9,7,4]]],
  [[9,[5,8,10,8]],[6,[7,6,5,7,9,10,12]],[10,[12,9,7,5]],[2,[4,6,8,11,8,6]]],
  [[8,[4,7,8,4,9,11]],[5,[12,10,8,7,5]],[2,[4,6,8,6,4,8]],[7,[9,7,5]]],
  [[4,[5,7,10,9,7,6,5]],[3,[8,10,8,5]],[11,[4,5,6,8,6,4]],[10,[7,4,8,7]]]
]
function arcLine(b,motif){
  const k=b%4, group=Math.floor(b/4)
  const [rhythm,degrees]=arcCells[group][k]
  // Launch by a fourth, brush the upper neighbour and fall back.
  // Stretch the return across two beats against a rolling subdivision.
  const pulses=k===0&&(group===0||group===1||group===7)?
    thirds(group===7?[0,3,5,6,8,10]:[0,1,3,5,8,9]):arcPulses[rhythm]
  if(k===0||motif===0)return [pulses,degrees]
  const shape=degrees.slice(), pos=pulses.slice()
  // Vary the weak notes while retaining the line's landing points.
  const i=motif===1?1:pos.length-2
  if(pos[i+1]-pos[i]>=3)pos[i]++
  if(shape[i-1]!==shape[i+1])shape[i]=Math.round((shape[i-1]+shape[i+1])/2)
  return [pos,shape]
}

// The fast form uses the same harmonic clock and neighbour tone. Answer
// the last beat of a phrase with a pickup into the next downbeat.
function narrowDrive(seed,n,low,tone,put,heat,beat){
  const arc=extendedCall(seed,beat), bars=arc?36:30
  const b=n%bars, k=b%4, cycle=Math.floor(n/bars)
  const motif=draw(seed,cycle,919)%3
  const crest=arc?b>=28:b>=26||b<4&&cycle%2===0
  const turn=arc?[7,15,19,27,34].includes(b):[5,13,17,25].includes(b)
  const answer=arc?b>=8&&b<16:b>=6&&b<14||b>=22&&b<26
  const middle=arc?b>=16&&b<20:b>=14&&b<18
  const rush=arc?b>=20:b>=18||crest
  const role=crest?'summit':turn?'pickup':answer?'answer':middle?'pursuit':rush?'rise':'attack'
  const opening=!arc&&b<5&&!crest
  const voice=arc?['trombone','cello','strings','trumpet','trombone','strings','trumpet','strings','cello'][Math.floor(b/4)]:
    crest||b<4||b>=18&&b<22?'strings':middle?'cello':
    answer&&b%2?'trumpet':'trombone'
  const lowLead=voice==='cello'||voice==='trombone'
  const root=tone(low-14), bass=root>=40?root-12:root
  const body=tone(low-7), fifth=tone(low-3)
  const weight=crest?1.13:middle ? .94:1
  // Leave the high line room to sing over the running strokes. The
  // compressed replies re-enter before the percussion fill is over.
  const lines=[
    [[0,2,3,6,10,12,14],[7,7,8,7,4,4,5]],
    [[0,3,6,8,12],[4,5,4,7,8]],
    [[0,2,4,7,10,12,14],[8,7,8,5,3,5,7]],
    [[0,3,6,10,12],[7,8,7,5,4]]
  ]
  const [pulses,shape]=arc?arcLine(b,motif):turn?[[0,4,8,10,13,14],[4,4,8,7,6,4]]:
    crest?(b===26||b===0?[[0,2,3,6,8,12],[7,7,8,7,11,10]]:
      b===29?[[0,3,4,8,14],[8,7,4,7,8]]:narrowPhrase(b,motif)):
    b<4?lines[k]:middle?[[0,2,3,6,8,11,14],k%2?[4,5,4,3,4,6,7]:[7,7,8,7,4,5,4]]:
    b===6||b===18?lines[0]:b===19||b===20||b===21?lines[k]:
    answer&&k===3?[[0,3,5,8,10,14],[8,7,4,5,4,3]]:narrowPhrase(b,motif)
  for(const [j,p] of pulses.entries()){
    const m=tone(shape[j])-(lowLead?12:0)
    const len=(pulses[j+1]??16)-p
    const level={strings:.246,cello:.327,trombone:.302,trumpet:.157}[voice]
    put(0,voice,m,p,len*(shape[j+1]===shape[j] ? .74:len<3 ? .89:1.02),
      level*weight*(p%4&&len<3 ? .83:1),.1)
    if(arc&&lowLead&&(len>=4||j===0)){
      put(1,'tuba',m>67?m-24:m-12,p,len*.97,middle ? .36:.265,-.17)
      if(!middle&&len>=4)put(1,'strings',m+12,p,len,.135,.17)
    }else if(opening&&(len>=3||p===0)){
      const pitch=m-12
      put(1,'horn',pitch>63?pitch-12:pitch,p,len*.97,.3,-.15)
    }else if(len>=3&&(voice==='strings'||voice==='trumpet')){
      put(1,crest?'trumpet':'cello',m-12,p,len*.97,crest ? .146:.213,-.14)
    }else if(lowLead&&len>=3)put(1,'strings',m+12,p,len,.159,.19)
  }
  const heavy=arc?thirds(middle?[0,5,9]:turn?[0,3,6,9,11]:k%2?[0,4,6,10]:[0,5,6,9]):turn?[0,4,8,11,14]:k%2?[0,3,6,8,12]:[0,4,7,10,12]
  for(const [i,p] of heavy.entries()){
    const hit=i===0||p===8||p===10
    const len=((heavy[i+1]??16)-p)*.93
    if(opening)put(2,'cello',body,p,len,hit ? .395:.278,-.08)
    else put(2,hit?'tubaHit':'contrabass',hit?(root<32?root+12:root):bass,p,len,
      (hit ? .332:.297)*weight,-.1)
    if(hit&&!middle&&!opening&&(i===0||turn||k===2)){
      put(1,'brassHit',body,p,Math.min(3.4,len),i ? .056:.081,-.17)
      if(crest&&i===0)put(1,'trombone',body,0,6.5,.176,-.1)
    }
  }
  if(opening)put(1,'tremolo',tone(landing(8,low)),0,15.9,.129,.22)
  else if(arc&&middle)put(1,'tremolo',tone(landing(7,low)),0,15.9,.138,.2)
  else if(arc&&!answer){
    put(1,'bassoon',body,0,6.1,.237,-.24)
    put(1,'bassoon',k%2?body:fifth,7,7.6,.215,-.24)
  }else if(!answer||crest)put(1,'organ',body,0,15.9,crest ? .192:.146,-.2)
  if(rush&&!turn)put(1,'tremolo',tone(landing(8,low)),3,12.85,.089,.22)
  const taps=arc?thirds(turn?[0,1,2,3,5,6,7,8,9,10,11]:
    middle?[0,2,3,5,6,8,9,11]:rush?[0,1,2,3,4,6,7,8,9,11]:k%2?[0,2,3,5,6,9,10]:[0,1,3,4,5,6,8,10]):
    turn?[0,2,3,4,6,7,8,9,10,11,12,13,14,15]:
    answer?thirds(k%2?[0,1,2,3,5,6,7,8,9,10,11]:[0,2,3,4,5,6,7,8,9,11]):
    k%2?[0,2,3,4,5,6,8,10,11,12,14,15]:[0,1,2,4,6,7,8,9,10,12,13,14]
  for(const [j,p] of taps.entries()){
    const bow=p%4===0||j%3===0||arc&&b<8
    const len=Math.min(2.35,(taps[j+1]??16)-p+.55)
    const upper=tone(low+((j+motif)%3?7:4))
    if(bow)put(1,'bow',p%4?fifth:body,p,len,p%4 ? .19:.25,-.23)
    else put(1,'violinHit',upper,p,len,weight*(j%2 ? .145:.176),.22)
  }
  const strikes=arc?thirds(middle?[0,5,9]:k%2?[0,4,6,10]:[0,3,6,9]):[0,4,8,12]
  for(const p of strikes){
    const hit=p%8===0
    const deep=(hit||arc&&b<8)&&!opening
    put(3,deep?'deepDrum':'drum',deep?48:36,p,hit?5.8:4.2,
      (hit ? .273:.332)*weight*(.97+.08*heat),-.04)
    if(hit&&(!middle||p===0)&&!opening)put(3,'timpani',root>=43?root:root+12,p,4.8,rush ? .252:.204,.18)
  }
  const fill=arc?thirds(turn?[2,5,7,8,9,10,11]:k%2?[2,5,8,11]:[1,5,7,10,11]):
    turn?[2,6,7,10,11,13,14,15]:answer?thirds([2,5,7,8,11]):
    k%2?[2,3,6,10,11,14]:[2,6,7,10,13,14]
  for(const p of fill){
    const snare=turn&&p>9||p===7||p===14&&rush
    put(3,snare?'snare':'stickDrum',48,p,1.92,snare ? .097:.117,.17)
  }
  if((arc?[0,8,16,28,32]:[0,6,18,26]).includes(b))put(3,'crash',48,0,15.6,.105,-.12)
  return {lead:voice,role,motif}
}

function antiphon(seed,n,low,tone,put,heat,beat){
  if((seed&2)&&beat===416)return narrowDrive(seed,n,low,tone,put,heat,beat)
  const b=n%30, k=b%4, motif=draw(seed,Math.floor(n/30),919)%3
  const role=b<6?'call':b<14?'exchange':b<18?'rebuild':b<22?'rise':b<26?'clash':'reprise'
  const exchange=role==='exchange'||role==='clash'
  const peak=b>=18, thin=role==='rebuild', returning=b>=26
  const root=tone(low-14), floor=root>=40?root-12:root
  const body=tone(low-7), fifth=tone(low-3)
  const narrow=!!(seed&2)
  const voice=narrow&&b<4?'trombone':exchange?(b%2?'trumpet':'trombone'):thin?'cello':peak?'strings':'horn'
  const strong=peak?1.08:thin ? .9:1
  // A dotted question with a falling answer. The later statement widens
  // the last interval and allows the note to ring over the downbeat.
  const contour=[[4,3,7,5],[5,7,8,7],[7,5,4,3],[4,6,5,3]][k]
  const guide=returning?contour.map((d,i)=>d+(i===2?2:0)):contour
  const breakBar=narrow&&[5,13,17,25].includes(b)
  const [beats,shape]=breakBar?[[],[]]:narrow?narrowPhrase(b,motif):[null,null]
  const slots=beats??(exchange?(b%2?[2,4,8,11]:k===2?[0,4,7,12]:[0,8,11,12]):
    b===29?[0,4,8]:thin?(b%2?[0,5,8]:[0,6,8,11]):
    b<2?(b?[0,7,10]:[0,8,12]):k%2?[0,6,8,11]:[0,3,5,12])
  const lower=voice==='cello'||voice==='horn'||voice==='trombone'
  const pitches=slots.map((p,i)=>{
    if(narrow)return tone(shape[i])-(lower?12:0)
    const aim=guide[i]+(peak&&voice==='strings'?2:0)+(thin?motif-1:0)
    const d=b===29&&i===2?7:p%4===0||i===0?landing(aim,low):aim
    return tone(d)-(lower?12:0)
  })
  const drop=Math.max(...pitches)>(voice==='horn'?63:voice==='trombone'?67:88)?12:0
  for(const [j,p] of slots.entries()){
    const pitch=pitches[j]-drop
    const len=(slots[j+1]??16)-p
    const level={horn:.3,cello:.31,strings:.235,trombone:.315,trumpet:.168}[voice]
    put(0,voice,pitch,p,len*(narrow&&pitch===pitches[j+1]-drop ? .72:len<3 ? .87:1.01),
      level*strong*(p%4 ? .88:1),.09)
    if(narrow&&b<4){
      // Double the first low call, then alternate it with the strings.
      if(b%2===0||p>=8)put(1,'cello',pitch,p,len*.96,.31,.16)
      if(j===2||j===0)put(1,'strings',pitch+12,p,len*.98,.187,-.16)
    }
    if(voice==='trombone'&&(p===0||j===2))
      put(1,'brassHit',pitch,p,Math.min(len,3.6),p===0 ? .125:.084,-.19)
    if(exchange&&len>=4)
      put(1,'strings',voice==='trumpet'?pitch-12:pitch+12,p,len*.98,.164,-.12)
    if((returning||b===21)&&len>=4)
      put(1,'trumpet',pitch-12,p,len*.94,.135,-.14)
    if(!exchange&&!thin&&j===0&&voice!=='trombone')
      put(1,'trombone',body,p,Math.min(len,5),.214,-.19)
  }
  // Answer a resonant bass stroke with dry string attacks. No sustained
  // doubled bass on the intervening beats.
  if(breakBar){
    const hits=b===5?[0,8]:b===13?[0,6,12]:b===17?[0,10]:[0,4,10]
    put(1,'trombone',body,0,9,.182,-.11)
    for(const p of hits)put(1,'brassHit',body,p,3,p===0 ? .094:.071,.13)
    put(1,'tremolo',tone(8),0,15.8,.127,.18)
  }
  const blows=thin?[0,8]:exchange?(b%2?[0,8,14]:[0,8,12]):b%2?[0,8,12]:[0,8,14]
  for(const [i,p] of blows.entries()){
    const m=root<32?root+12:root
    put(2,'tubaHit',m,p,Math.min(4,(blows[i+1]??16)-p),i ? .184:.285,-.08)
    if(p===0||exchange&&p===8)put(3,'deepDrum',48,p,7.8,(i ? .174:.251)*strong*(.97+.08*heat),-.1)
    else put(3,'stickDrum',48,p,3.6,.132,.2)
  }
  if(narrow&&b<4)put(1,'organ',body,2,13.6,.181,-.15)
  else if(!exchange||b%2)put(2,'contrabass',floor,4,11.8,thin ? .218:.241,-.1)
  if(!breakBar&&(b<6||peak))put(1,'tremolo',tone(landing(7,low)),2,13.8,peak ? .093:.079,.25)
  if(thin||b===4||b===5)put(1,'organ',body,0,15.9,.133,-.16)
  const strokes=narrow&&!thin?(k===3?[0,1,2,4,6,8,9,10,12,13,14,15]:
    k%2?[0,2,3,4,6,8,10,11,12,14]:[0,2,3,6,7,8,10,12,14,15]):thin?[2,4,7,10,12,15]:exchange?(b%2?[0,3,6,7,10,11,14,15]:[2,3,4,7,8,10,13,14]):
    peak?[0,2,3,5,6,8,10,11,13,14,15]:k%2?[2,4,6,9,11,14]:[1,4,5,7,10,12,15]
  for(const [j,p] of strokes.entries()){
    const up=(j+k+motif)%3===0
    if((exchange||peak||narrow&&b<4)&&j%3!==0){
      const pitch=tone(narrow?low+(up?11:7):landing(up?7:5,low))
      put(1,'violinHit',pitch>82?pitch-12:pitch,p,1.95,(up ? .186:.151)*strong*(narrow ? .78:1),.23)
    }else put(1,'bow',up?fifth:body,p,1.85,up ? .184:.229,-.24)
  }
  const accent=exchange?(b%2?[4,6,8,12]:[3,4,8,12]):thin?[4,12]:peak?[3,4,8,11,12]:[4,8,12]
  for(const p of accent){
    const down=p%4===0
    put(3,'drum',down?36:30,p,down?4.8:2.2,(down ? .265:.143)*strong,.05)
  }
  if([0,6,18,26].includes(b))put(3,'crash',48,0,15,b===0 ? .083:.114,.17)
  if([5,13,17,25].includes(b)){
    for(const p of [8,11,13,14,15])put(3,'snare',48,p,1.8,.064+.012*(p-8),-.16)
  }
  if(peak||exchange){
    for(const p of k%2?[2,5,10,13]:[2,6,10,15])put(3,'drum',30,p,1.74,.12,-.19)
  }
  if(peak||b<2)put(3,'timpani',root>=43?root:root+12,0,6.4,.245,.16)
  return {role,lead:voice,motif}
}

// A long combat arc built from one rising third and a step back. Resolve
// from the committed bar alone, including after a seek or a late join.
const rallyScore=seed=>(seed&0x11007)===0x11004
const rallyRoots=[
  [0,0,3,4],[5,3,0,4],[0,5,2,6],[3,5,4,4],
  [0,0,5,3],[2,6,3,4],[5,2,6,0],[3,0,4,4],
  [0,5,3,4],[0,0,1,4],[5,3,1,0],[0,6,5,4],
  [0,2,3,6],[5,2,6,4],[0,5,2,3],[6,3,4,0],
  [0,0,3,1],[5,4,1,4],[5,5,3,4],[0,3,5,6],
  [2,6,3,5],[0,5,3,4],[5,3,6,2],[3,5,4,0]
]
const rallyRoles=['opening','climb','climb','reply','lift','reply','lift','drive',
  'drive','pressure','pressure','return','climb','lift','summit','colour',
  'pressure','pressure','question','return','reply','drive','summit','landing']
function rallyRoot(seed,n){
  const f=Math.floor(n%96/4), k=n%4
  // The repeated pedal gives way to moving harmony in the reply.
  return rallyRoots[f][(seed&2048)&&f>=6&&f<9?k-k%2:k]
}
const rallyAt=(seed,beat)=>rallyScore(seed) && (beat===480||beat===456||beat===416)
function rally(seed,n,low,tone,put,heat,beat){
  const b=n%96, f=Math.floor(b/4), k=b%4, role=rallyRoles[f]
  const motif=draw(seed,Math.floor(n/96),797)%3
  const high=role==='summit'||role==='lift'||role==='landing'
  const pressure=role==='pressure'||b===35||b===63
  const thin=role==='question'&&k<3
  const rising=role==='climb'||role==='drive'||role==='return'
  const late=b>=60 && b<72
  // Keep the same theme through the intermediate tempo step. Hold back
  // the upper octave and the strongest low accents until the summit.
  const fast=beat===416
  const pedal=(seed&2048)&&f>=6&&f<14
  const crest=((fast||!!(seed&2048))&&role==='summit')||(!fast&&pedal&&f===13)
  const intro=pedal&&f<=8
  const reply=pedal&&!intro&&!fast
  const breath=pedal&&[31,39,43,51].includes(b)||reply&&[37,41,45,49].includes(b)
  const run=(fast||pedal||crest)&&(rising||high||pressure)
  const charge=reply?(crest?1.16:rising?1.02:1):fast?(crest?1.21:role==='lift'?1.06:role==='return' ? .86:1):1
  const weight=thin ? .91:high?1.06:f===0 ? .91:1
  const voice=intro||crest?'strings':reply&&f===12?'trumpet':fast&&role==='lift'?'trumpet':thin?'clarinet':role==='colour'?'trumpet':pressure?'trombone':
    high||role==='reply'?'strings':f===0||f===11||f===19?'cello':'horn'
  // Phrase entrances share a contour. Trade a delayed pickup, an extended
  // landing and a clipped answer, without a repeated two-bar recording.
  const variant=(f+motif)%3
  const starts=breath?[]:intro?(k%2?[0,5,8,14]:[0,2,6,12]):crest?[[0,3,5,8],[0,6,8,10,12],[0,3,5,8,12],[0,4,6,8,12]][k]:
    reply?(pressure?(k===0?[0,3,6,12]:[0,5,8,14]):k===0?[0,3,6,9,11]:[0,3,6,10,14]):
    fast&&pressure?(k%2?[0,4,6,8,12,14]:[0,2,3,8,11,12]):
    fast&&role==='lift'?(k%2?[0,6,8,12]:[0,3,5,9,12]):
    thin?(k===1?[2,7]:[0,6,9]):
    pressure?(k%2?[0,4,6,11,14]:[0,3,4,8,12]):
    k===0?(variant===0?[0,3,5,10,13]:variant===1?[0,3,5,12]:[0,3,5,9,12,14]):
    k===1?(high?[0,6,8,12]:[0,4,7,8,12]):
    k===2?(rising?[2,5,7,10,12,14]:[0,3,5,8,12]):
    b===95?[0,4,8]:[0,4,6,8,11,12]
  const anchor=landing(crest?10:high?7:voice==='horn'?5:6,low)
  const turn=crest?[[0,2,1,0],[2,1,0,-1,0],[0,2,1,3,2],[2,1,0,-2,0]][k]:
    reply?(k===0?[0,2,1,4,3]:k===2?[0,2,1,-2,0]:[2,0,-2,-1,0]):
    fast&&pressure?(k%2?[2,1,0,-2,-1,0]:[0,2,1,0,-1,-2]):
    thin?[0,2,1]:k===1?[2,0,-1,-2,0]:k===3?[2,1,0,-2,-1,0]:
    variant===0?[0,2,1,-2,0,2]:variant===1?[0,2,1,0,-2,-1]:[0,2,1,3,2,0]
  const lower=intro||voice==='trombone'||voice==='cello'||voice==='horn'
  const gain={horn:.238,cello:.33,strings:.235,trombone:.323,trumpet:.155,clarinet:.245}[voice]
  const phrase=starts.map((p,j)=>{
    const shape=anchor+turn[j]
    const d=j<3&&k!==1&&k!==3?shape:p%4===0?landing(shape,low):shape
    return tone(d)-(lower?12:0)
  })
  const limit=intro?69:({horn:63,trombone:67,clarinet:76}[voice]??90)
  const drop=Math.max(...phrase)>limit?12:0
  for(const [j,p] of starts.entries()){
    const pitch=phrase[j]-drop
    const len=(starts[j+1]??16)-p
    put(0,voice,pitch,p,len*(len<=2 ? .88:1),gain*weight*charge*(j===1?1.1:j===0?1:.88),.08)
    if(intro){
      // Preserve the lead, reinforce the beginning of the gesture one
      // octave down, then release it so the upper answer has room.
      if(j===0||len>=5)put(1,'trombone',pitch-12,p,Math.min(4.4,len*.93),.287,-.13)
      if(j===1||len>=4)put(1,'bow',pitch,p,Math.min(len,2.3),.224,.21)
    }else if(crest && (len>=4||p===0)){
      // Widen the lead below it. No competing line in the high register.
      put(1,'trumpet',pitch-12,p,len*.98,.166,-.135)
      put(1,'trombone',pitch-24,p,len*.95,.235,.19)
    }else if(high && len>=4 && p%4===0)put(1,'horn',pitch-12>63?pitch-24:pitch-12,p,len*.97,.145,-.12)
  }
  const root=tone(low-14), floor=root>=40?root-12:root
  // Only one moving bass line. The pressure section changes subdivision,
  // leaves the clock intact and keeps the prior melody in the low voice.
  const bass=intro?[0,6,8,12]:pressure?[0,3,6,8,12]:thin?[0,10]:high?[0,6,8,14]:[0,8]
  for(const [j,p] of bass.entries()){
    const hard=(pressure||crest)&&(p===0||p===8)
    if(intro)put(2,'contrabass',floor,p,((bass[j+1]??16)-p)*.96,.326,-.18)
    else put(2,hard?'tuba':'contrabass',floor,p,((bass[j+1]??16)-p)*.97,
      (hard ? .375:.32)*weight*charge,-.1)
  }
  if(intro)put(1,'organ',floor+12,0,15.9,.167,.19)
  if(breath&&reply){
    // Let the strings echo the first three attacks while brass rests.
    const a=landing(7,low)
    for(const [j,p] of [1,4,7].entries())put(1,'strings',tone(a+[0,2,1][j]),p,j===2?5:2.8,.206,.17)
  }else if(breath)put(1,'trombone',tone(low-7),0,8,.294,.1)
  if(!intro&&(pressure||high||rising||thin))
    put(1,'organ',floor+12,0,15.9,thin ? .14:.176,.22)
  if(!crest&&(high||late||intro))put(1,'tremolo',tone(landing(8,low)),4,11.9,.084,-.26)
  if(!crest&&(role==='colour'||f>=20))put(1,'flute',tone(landing(9,low)),8,7.5,.112,.24)
  const taps=reply&&!crest?thirds(k===3?[0,1,2,3,5,6,7,8,9,10,11]:
    k%2?[0,2,3,4,5,6,8,9,11]:[0,1,2,3,5,6,7,8,9,11]):run?(k===3?[0,1,2,4,6,7,8,10,11,12,13,14,15]:
    pressure?[0,2,3,5,6,8,9,10,12,13,14]:[0,2,3,4,6,7,8,10,11,12,14]):
    thin?[0,4,7,8,12,14]:pressure?thirds([0,1,2,3,4,5,6,7,8,9,11]):
    k===3?[0,2,3,4,6,8,9,10,12,14,15]:rising?[0,2,3,6,8,9,10,12,14]:
    high?[0,2,4,5,6,8,10,11,12,14]:[0,2,4,6,7,8,10,12,14]
  for(const [j,p] of taps.entries()){
    const degree=low-7+(p%4===0?0:j%2===0?4:2)
    put(1,'bow',tone(degree),p,Math.min(2,(taps[j+1]??16)-p)*.9,
      (p%4===0 ? .213:.156)*weight,-.22)
  }
  for(const p of [0,4,8,12]){
    const strong=p%8===0
    const impact=intro ? 1.12:run?(crest?1.54:pressure?1.28:role==='return' ? .87:1.1):1
    put(3,'drum',strong?36:30,p,strong?5.9:3.4,
      (strong ? .351*impact:.255)*(thin ? .69:.97+.1*heat),-.06)
    if(!thin&&(strong&&(pressure||high)||rising&&p===0))
      put(3,'timpani',root>=43?root:root+12,p,5.6,(pressure ? .295:.223)*impact,.15)
  }
  // The short snare pickups already articulate these subdivisions.
  const fill=intro?(k%2?[2,6,10]:[3,7,14]):reply&&!crest?thirds(k===3?[2,5,10,11]:[2,5,11]):run?(k===3?[2,3,6,7,10,11,13,14,15]:pressure?[2,3,6,9,10,13,14]:[2,3,6,7,10,11,14]):
    thin?[]:pressure?thirds([1,2,5,7,8,10,11]):
    k===3?[2,6,10,13,14,15]:rising?[3,6,10,11,14]:[2,7,10,14]
  for(const p of fill)put(3,'drum',30,p,1.55,run ? .142:.116,.19)
  // Reserve the long cymbal tail for structural arrivals. Use short
  // paired drum pickups and leave the lead exposed between them.
  if(pedal||crest){
    if([24,26,36,52,56,88].includes(b))put(3,'crash',48,0,15.7,b===26 ? .125:.103,.19)
    const strokes=reply&&!crest?(k%2?[8,12]:[3,6]):breath?[4,9,10,14,15]:k===3?[6,11,14,15]:k===1?[3,12]:
      pressure?[3,8,11]:intro?[2,10,12]:crest?[4,7,12]:[7,12]
    for(const p of strokes)put(3,'snare',48,p,2.6,p%4===0 ? .141:.088,-.16)
  }
  return {role,lead:voice,motif}
}

// A 36-bar minor form. Keep a long, singing upper line over the short
// lower attacks. The four-bar subject returns against different bass notes.
const tempestRoots=[
  0,0,5,5, 3,3,4,4, 0,0,5,5,
  3,5,0,0, 6,6,4,4, 5,5,3,3,
  0,0,5,5, 3,3,6,4, 5,3,4,4
]
const tempestLines=[
  [[0,8,11,12],[7,7,8,9]],
  [[0,6,8],[11,10,9]],
  [[0,10,12],[9,8,7]],
  [[0,4,8,14],[5,7,9,8]],
  [[0,6,8,12],[7,6,5,3]],
  [[0,8,12],[5,7,10]],
  [[0,3,6,8,12],[8,7,6,4,6]],
  [[0,12],[4,6]]
]
function tempest(seed,n,low,tone,put,heat){
  const b=n%36, k=b%4, f=Math.floor(b/4)
  const motif=draw(seed,Math.floor(n/36),437)%2
  const id=[0,4,0,4,4,0,0,4,0][f]+k
  const [starts,arc]=tempestLines[id]
  const rising=f===3||f===6||f===7
  const voice=f===1||f===4?'cello':f===3||f===7?'trumpet':'strings'
  const high=landing(9,low)
  const weight=f===4 ? .91:f>=6?1.08:1
  const answer=f===2||f===5
  // Keep the original head. Stretch the middle into long suspensions and
  // compress the final reply, so the music can continue across the loop.
  const slots=answer&&k>0?(k===2?[0,8]:[0,4,7,8,12]):
    f===8?[0,6,8,10,12]:f===4?[0,12]:starts
  let last
  for(const [j,p] of slots.entries()){
    const idx=Math.round(j*(arc.length-1)/(slots.length-1))
    const guide=arc[idx]+(answer && k>0?(motif?2:-1):0)
    const d=(p===0||p===8||p===12)?landing(guide,low):guide
    const length=(slots[j+1]??16)-p
    const m=tone(d)-(voice==='cello'?12:0)
    const level=voice==='trumpet' ? .151:voice==='cello' ? .278:.222
    put(0,voice,m,p,length*(last===d ? .83:1.015),level*weight*(j ? .89:1),.12)
    if((rising || f===0 && k<2) && length>=4 && p%4===0){
      put(1,'organ',m-12,p,length*.99,.139,-.18)
    }
    last=d
  }
  const base=tone(low-14)
  const bass=base>=40?base-12:base
  const pressure=f===4||f===8
  // Leave space for the long line when the bass enters its lowest register.
  put(2,'contrabass',bass,0,15.98,bass<33 ? .202:.254,-.15)
  put(2,'organ',bass+12,0,pressure?15.75:10.1,.169,.19)
  if(!rising||k===3)put(1,'tremolo',tone(high-7),4,11.97,.089,-.27)
  if(rising || k===0)put(1,'trombone',tone(low-3),0,k?5.5:7.7,.194,-.11)
  // The bass changes its grouping at each four-bar boundary. Short strokes
  // join the held line at cadences instead of competing with it throughout.
  const taps=pressure?[0,2,3,4,6,7,8,10,11,12,14,15]:
    k===3?[0,3,4,6,8,10,11,12,13,14,15]:
    answer?[0,2,4,6,7,8,10,12,14]:[0,2,3,6,8,10,11,14]
  for(const [j,p] of taps.entries()){
    const interval=p%4===0?0:j%3===1?4:2
    put(2,'bow',tone(low-7+interval),p,((taps[j+1]??16)-p)*.91,
      (p%4===0 ? .225:.172)*weight,-.23)
  }
  const extra=pressure?[2,3,7,10,11,14]:k===3?[2,6,10,13,14,15]:k%2?[3,6,11,14]:[2,7,10,15]
  for(const p of [0,4,8,12]){
    const heavy=p%8===0
    put(3,'drum',heavy?36:30,p,heavy?4.85:3.4,(heavy ? .301:.248)*(.98+.1*heat),heavy?-.08:.14)
    if(heavy||rising)put(3,'timpani',base>=44?base:base+12,p,heavy?5.7:3.5,heavy ? .207:.153,.16)
  }
  for(const p of extra)put(3,'drum',30,p,1.62,.118,-.2)
  return {lead:voice,role:['subject','answer','return','ascent','suspension','variation','reprise','ascent','turnaround'][f],motif}
}

// Fast minor combat. Four audible beats continue under the exchanges.
// Brass and bass strike together. The short replies vary from one phrase
// to the next, leaving a few bars to the rhythm section.
const impactCalls=[
  [[0,2,4,8,12],[7,7,9,8,5]],
  [[0,4,7,8,12],[5,7,6,5,4]],
  [[0,3,4,8,10,12],[5,6,7,9,8,7]],
  [[0,4,8],[9,7,5]],
  [[0,2,4,8,12],[7,7,9,8,5]],
  [[0,4,6,8,11,12],[7,6,7,9,8,7]],
  [[0,4,8,10,12],[10,9,7,6,5]],
  [[0,3,4,8,12],[7,6,5,4,7]]
]
function impact(seed,n,low,tone,put,heat){
  const b=n%32,i=b%8,phase=Math.floor(b/8)
  const motif=draw(seed,Math.floor(n/32),418)%2
  const reply=(phase===1||phase===3)!==(i===2||i===3||i===6)
  const space=[3,9,15,19,22,27,31].includes(b)
  const turn=phase===0?i:phase===1?[2,3,5,6,1,0,7,4][i]:
    phase===2?[0,5,6,3,2,7,4,1][i]:[4,2,3,1,5,6,0,7][i]
  const [at,guide]=impactCalls[turn]
  const lead=reply?'mutedHorn':'trombone'
  const bass=low<-2?low-7:low-14
  const anchor=tone(bass)
  const accent=phase===3||i===0||i===4
  // Invert the middle answer, then return to the original opening.
  if(!space){
    let previous
    for(const [j,p] of at.entries()){
      const aim=phase===1?14-guide[j]:guide[j]
      const d=p%4===0?landing(aim+motif,low):aim+motif
      const span=(at[j+1]??16)-p
      const weight=j===0||p===8
      const midi=tone(d)-12
      put(0,lead,midi,p,span*(span>4 ? .96:previous===d ? .68:.84),
        (weight ? .278:.226)*(reply?1.08:1),reply ? .13:-.09)
      if(accent && weight && !reply && midi<=63)
        put(1,'mutedHorn',midi+12,p,span*.77,.13,.23)
      previous=d
    }
  }
  // Split the bass at the halfway point. No sustained unison under tuba.
  const brassBass=phase===0||phase===3
  put(2,brassBass?'tuba':'contrabass',anchor,0,7.9,.242,-.15)
  put(2,brassBass||accent||space?'tuba':'contrabass',anchor,8,space?4.9:7.7,.222,-.12)
  const pattern=space?[0,2,4,6,8,10,12,13,14,15]:
    i%2?[0,2,4,7,8,10,12,14]:[0,2,3,4,6,8,10,11,12,14]
  const steps=phase===1?[0,4,2,4,0,2,4,7]:[0,0,4,0,2,4,0,4]
  for(const [k,p] of pattern.entries()){
    const offset=p%4===0?0:steps[(k+turn)%8]
    put(1,'bow',tone(low-7+offset),p,((pattern[k+1]??16)-p)*.88,
      p%4===0 ? .226:.14,-.24)
  }
  if(space||phase===2 && i%2===1)
    put(1,'tremolo',tone(landing(7,low)),0,14,.102,.25)
  const fills=space?[2,6,10,13,14,15]:i%2?[3,6,10,14]:[2,7,11,14]
  for(const p of [0,4,8,12]){
    const down=p%8===0
    put(3,'drum',down?36:30,p,down?3.6:2.7,(down ? .312:.288)*(.96+.1*heat),down?-.13:.15)
    if(down && (p===0||accent||space))
      put(3,'timpani',tone(low-7),p,5.6,.172,-.05)
  }
  for(const p of fills)put(3,'drum',30,p,1.75,p%2 ? .115:.143,.19)
  return {lead:space?'tremolo':lead,role:space?'break':reply?'answer':'strike',motif}
}

function collision(seed,n,low,tone,put,heat){
  const b=n%32, f=Math.floor(b/4), i=b%4
  const choice=draw(seed,Math.floor(n/32),72)
  const steps=attacksByPhrase[f][i]
  const bass=low<-2?low-7:low-14
  const scale=(f===4 ? .85:1)*(.95+.12*heat)
  const anchor=tone(bass)
  const high=landing(9,low)
  const blows=[0,3,6,10]
  const answer=f===2 || f===4 || (f===5 && i<2)
  const open=b===16||b===17||b===31
  // A recurring short-short-long challenge, sometimes passed to the strings.
  const subject=pick([[0,2,4,2],[4,2,0,2],[0,4,2,0]],choice)
  const gaps=[1,3,6,9,15,18,21,27,31]
  const lead=answer?'strings':f===6?'mutedHorn':'trombone'
  if(!gaps.includes(b)){
    const calls=answer ? (i%2?[0,9]:[0,6,11]) :
      (i===0||b===26)?blows:i===1?[2,6,10]:i===2?[0,6]:[0,8]
    const contour=[high,high-1,landing(high-3,low)]
    calls.forEach((p,j)=>{
      const deg=answer?contour[j]:low+subject[(j+(i===2?1:0))%4]
      const len=(calls[j+1]??16)-p
      // Move the whole brass call together to keep its octave doublings playable.
      const pitch=tone(deg)-(!answer && tone(low+4)>67 ? 12:0)
      put(0,lead,pitch,p,len*(answer?1.06:j===calls.length-1 ? .87:.72),
        (answer ? .205:.244)*scale,.06)
      if(!answer && (j===0||f===6)){
        put(0,'tuba',pitch-12,p,len*.85,.172*scale,-.16)
        if(f===6)put(0,'strings',pitch+12,p,len*.96,.127,.24)
      }
    })
  }
  // Sustained bass and fast bow strokes deliberately disagree about where
  // the next accent falls. The same bow pattern returns in a shorter form.
  put(2,'contrabass',anchor,0,open?16.35:14.6,.226,-.13)
  if(f===4 || b===31){
    // The foreground takes a breath, but the fight continues below it.
    if(f===4 && i>0){
      for(const p of (i===1?[8,12]:i===2?[0,4,8,12]:[0,2,4,6,8,10,12,14]))
        put(1,'bow',tone(low-7+(p%4?4:0)),p,1.82,.089+i*.028,-.27)
    }
    put(1,'tremolo',tone(low+4),0,16,.165,-.22)
    put(2,'cello',tone(low-3),0,15.6,.143,.16)
  } else {
    const turns=pick([[0,4,0,2,0,4,7,4],[0,2,4,0,7,4,2,4],[0,4,7,4,0,2,4,0]],choice>>>5)
    const bow=b===30?[0,3,6]:f===5&&i===0?[0,3,6,10]:i===3?[0,2,4,6,8,11,14]:[0,2,4,6,8,10,12,14]
    bow.forEach((p,j)=>put(1,'bow',tone(low-7+turns[(j+2*(i%2))%8]),p,
      1.8,steps.includes(p) ? .235:.147,-.27))
    if(gaps.includes(b)||f===3||f===6)
      put(1,'tremolo',tone(high),i%2?2:0,i%2?13.6:15.9,.111,.28)
    if(gaps.includes(b)){
      put(2,'horn',tone(landing(7,low)-7),3,8.6,.19,.16)
      put(2,'horn',tone(landing(4,low)-7),12,4.1,.142,.16)
    }
  }
  for(const p of steps){
    const weight=p===0||p===10
    put(3,'drum',weight?36:30,p,weight?7.8:3.2,(weight ? .32:.196)*scale,weight?-.1:.22)
    if(p===0 || (f>=5 && p===6))
      put(3,'timpani',tone(low-7),p,6.4,.188*scale,.2)
  }
  return {role:battleForm[f],lead:gaps.includes(b)?(f===4||b===31?'tremolo':'horn'):lead,motif:choice%3}
}

// Before the first combat downbeat, keep the committed chord and clock.
// Replace the dance immediately with two groups of four eighths with
// alternating high and low replies.
function challenge(plan,n,low,tone,put,heat){
  const d=landing(plan.line[0],low)
  const up=onChord(d+2,low)?2:3
  const down=onChord(d-2,low)?-2:-3
  const rising=plan.line[1]>plan.line[0]
  const a=rising?up:down,b=rising?down:up
  const call=n%2?[a,0,b,0,a,0,b,0]:[0,a,0,b,0,b,0,a]
  for(let j=0;j<8;j++){
    const accent=j%4===0
    const p=j*2
    put(0,'fiddle',tone(d+call[j]),p,1.92,accent ? .37:.267,.19)
    put(1,'bow',tone(low-7+(j%2?4:0)),p,1.64,accent ? .237:.145,-.26)
    if(accent){
      put(2,'cello',tone(low-7),p,6.3,.24,-.1)
      put(3,'drum',p?30:36,p,5.1,.29+.08*heat,.08)
    }
  }
  for(const p of [4,12])put(1,'spinet',tone(low),p,2.5,.114,-.24)
  return {lead:'fiddle',role:plan.role,motif:plan.motif}
}

// A separate fast Phrygian ensemble. Twelve subdivisions per bar let the
// low brass sustain long calls without slowing the percussion underneath.
// The shared seed selects the arrangement independently of any actor data.
const giantRoots=[0,1,0,5, 0,1,3,0, 5,3,1,0, 5,1,5,0, 0,0,1,1, 3,5,1,0, 0,1,0,5, 3,1,0,0]
const giantCalls=[
  [[0,5,6,9],[7,8,7,4]],
  [[0,3,6],[8,10,8]],
  [[0,3,5,6,9],[7,4,6,7,9]],
  [[0,6],[9,5]],
  [[0,2,3,6,8,9],[7,8,7,4,6,7]],
  [[0,5,6,9],[8,9,10,8]],
  [[0,3,6,8,9],[10,9,7,6,5]],
  [[0,3,6],[4,7,7]]
]
function colossus(seed,n,low,tone,put,heat){
  const b=n%32, i=b%8, phase=Math.floor(b/8)
  const motif=draw(seed,Math.floor(n/32),631)%2
  const answer=phase===1||phase===3&&i>=4
  const open=[3,7,14,19,23,29].includes(b)
  const voice=phase===1&&i<5?'bassoon':answer?'mutedHorn':'trombone'
  const turn=phase===1?[6,3,5,2,0,1,3,7][i]:
    phase===2?[4,2,5,1,6,0,2,7][i]:phase===3?[0,1,4,5,2,6,3,7][i]:i
  const [pulses,shape]=giantCalls[turn]
  const grid=t=>t*4/3
  const root=tone(low-14)
  const floor=root>=40?root-12:root
  if(!open){
    for(const [j,u] of pulses.entries()){
      const aim=shape[j]+(phase===1&&motif?2:0)
      const d=u%3===0?landing(aim,low):aim
      const span=grid((pulses[j+1]??12)-u)
      const midi=tone(d)-(voice!=='mutedHorn'&&tone(7)>74?24:12)
      const strong=u===0||u===6
      put(0,voice,midi,grid(u),span*(span>=6 ? .98:.84),
        (strong ? .303:.235)*(answer?1.08:1),answer ? .19:-.12)
      if(strong && phase===3 && span>=3 && midi>=53)
        put(1,'bassoon',midi-12,grid(u),span*.95,.16,.14)
    }
  }
  // Give each instrument its own register. Let the bass answer the calls.
  const longBass=phase===0||open
  put(2,'tuba',floor,0,longBass?15.8:7.7,.296,-.08)
  if(!longBass)put(2,'contrabass',floor,8,7.9,.321,.07)
  if(open || phase===0 && i%2===0){
    put(1,'bassoon',tone(low-7),grid(2),grid(3.9),.22,.14)
    put(1,'bassoon',tone(low-3),grid(7),grid(4.5),.196,.14)
  }
  if(open||phase===2||i===0||i===4){
    put(1,'organ',floor+12,0,15.94,.204,.2)
    put(1,'organ',tone(low-3),open?0:4,open?15.9:11.9,.142,-.18)
  }
  if(open || phase===1 && i%2===0 || phase===3 && i>3)
    put(1,'tremolo',tone(landing(8,low)),open?0:4,open?15.85:11.9,.085,.23)
  const slots=open?[0,1,2,4,5,7,8,10,11]:
    phase===2?[0,2,4,5,6,8,10,11]:
    i%2?[1,2,4,5,7,8,11]:[1,2,5,7,8,11]
  for(const [k,u] of slots.entries()){
    const degree=u%3===0?0:(u+i+motif)%3===0?2:4
    put(2,'bow',tone(low-7+degree),grid(u),grid((slots[k+1]??12)-u)*.87,
      u%3===0 ? .221:.132,-.22)
  }
  for(const u of [0,3,6,9]){
    const hit=u%6===0
    put(3,'drum',hit?36:30,grid(u),hit?5.1:3,(hit ? .345:.266)*(.96+.10*heat),hit?-.12:.13)
    if(open||u===0||phase===3&&hit)put(3,'timpani',root>=44?root:root+12,grid(u),hit?6.1:3,.19,.05)
  }
  for(const u of open?[1,2,5,7,8,10,11]:phase===2?[5,8]:i%2?[5]:[])
    put(3,'drum',30,grid(u),1.32,.138,-.14)
  return {role:open?'break':answer?'answer':'call',lead:open?'organ':voice,motif}
}

// Fast Phrygian combat. The lower organ and double bass reinforce the pedal.
// The top line opens with the semitone above the tonic. It returns as a
// broader phrase and finally contracts over a moving bass.
const siegePhrases=[
  [[0,3,4,8,12],[7,8,7,4,7]],
  [[0,6,8,11,12],[9,8,7,6,4]],
  [[0,4,8],[8,10,8]],
  [[0,3,4,8],[7,8,7,4]],
  [[0,4,6,8,12],[9,10,9,7,5]],
  [[0,6,8,12],[7,6,5,3]],
  [[0,4,8,10,12],[4,7,9,8,7]],
  [[0,4,7,8,12],[7,4,6,7,9]],
  [[0,6,8],[10,9,8]],
  [[0,3,4,8,12],[9,8,7,5,9]],
  [[0,4,8,12],[7,6,5,3]],
  [[0,4,6,8,11,12],[4,7,6,7,8,7]]
]
function siege(seed,n,low,tone,put,heat){
  const i=n%12, phase=Math.floor(n/12)%3
  const motif=draw(seed,Math.floor(n/36),93)%2
  const gap=phase===1 ? i===1||i===7 : i===5||i===10
  const upper=phase===1 ? i<5||i>=8 : phase===2 ? i>=4 : i===2||i===3||i===8
  const lead=upper?'strings':'cello'
  const [at,shape]=siegePhrases[i]
  // Vary the reply while keeping the first call recognizable on return.
  const held=(phase===1 && i%3!==2) || (phase===0 && (i===2 || i===4 || i===8))
  const slots=held?[0,6,12]:phase===2 && i%3===1?[0,2,4,7,8,12,14]:at
  if(!gap){
    for(const [j,p] of slots.entries()){
      const idx=Math.round(j*(shape.length-1)/(slots.length-1))
      const guide=shape[idx]+(motif&&i>=4&&i<=6?2:0)
      const d=p%4===0||held?landing(guide,low):guide
      const span=(slots[j+1]??16)-p
      const midi=tone(d)-(upper?0:12)
      const accent=p===0||p===8
      put(0,lead,midi,p,span*(span<4 ? .88:1.04),
        (upper ? .205:.287)*(accent?1:.86),upper ? .17:-.11)
      if(phase===2 && accent && upper && span>=4)
        put(1,'cello',midi-12,p,span*.92,.154,-.16)
    }
  }
  const bass=tone(low-14)
  const mass=i===0||i===2||i===4||i===8||phase===2
  // Use the bass extension where the recorded range supports it.
  const floor=bass>=39?bass-12:bass
  put(2,'contrabass',floor,0,mass?11.7:15.9,.32,-.12)
  if(mass)put(2,'contrabass',floor,12,3.9,.245,-.12)
  if(mass||gap){
    put(1,'organ',floor+12,0,15.96,.226,.12)
    put(1,'organ',tone(low-3),0,12,.149,-.18)
  }else{
    put(1,'tremolo',tone(landing(6,low)),2,13.9,.087,.24)
  }
  // Low strings push against the four drum beats. Leave the second half
  // of each answer open for a brief accelerating run into the next bar.
  const strokes=phase===0 && i===0?[]:gap?[0,2,3,4,6,8,10,11,12,13,14,15]:
    i%3===0?[0,2,3,5,6,8,10,11,13,14]:
    phase===1?[0,3,4,6,8,11,12,14]:[0,2,4,5,6,8,10,12,14]
  for(const [j,p] of strokes.entries()){
    const off=p%4===0?0:(j+i)%3===0?2:4
    put(2,'bow',tone(low-7+off),p,((strokes[j+1]??16)-p)*.85,p%4===0 ? .24:.159,-.26)
  }
  for(const p of [0,4,8,12]){
    const heavy=p===0||p===8
    put(3,'drum',heavy?36:30,p,heavy?3.9:2.3,(heavy ? .318:.251)*(.97+.1*heat),heavy?-.08:.15)
    if(heavy||gap||phase===0 && mass||phase===2 && p===12)
      put(3,'timpani',bass>=44?bass:bass+12,p,heavy?6.2:3.3,heavy ? .221:.135,.17)
  }
  const extra=gap||i===11?[2,6,10,40/3,44/3]:i%2?[7,14]:[10,11]
  for(const p of extra)put(3,'drum',30,p,1.85,.145,.2)
  return {role:gap?'drum reply':held?'ascent':phase===2?'return':'call',lead:gap?'organ':lead,motif}
}

// Two other combat idioms. The same battle state can mean sudden, uneven
// surges in the vaults, or an exchange of short challenges across a court.
function undertow(seed,n,low,tone,put,heat){
  const i=n%6, phase=Math.floor(n/6)%4
  const motif=draw(seed,Math.floor(n/24),112)%3
  const retreat=i===5
  const floor=low<-2?low-7:low-14
  const taps=retreat?[0,5,10]:i%2?[0,5,10,13]:[0,3,5,8,10,14]
  const bass=tone(floor)
  // Hand the low pitch to the tuba for the reply, then leave room for brass.
  const reply=i%2 && !retreat
  put(2,'contrabass',bass,0,reply?5:16.35,.22,-.13)
  put(1,'tremolo',tone(landing(5+phase,low)),i%2?2:0,i%2?14.2:16.25,retreat ? .095:.078,.27)
  if(!retreat && !reply)put(1,'tremolo',tone(low-3),4,12.2,.072,-.2)
  taps.forEach((p,k)=>{
    const hit=p%5===0
    put(2,'bow',tone(low-7+(hit?0:k%2?4:2)),p,hit?2.3:1.6,hit ? .253:.174,-.26)
    if(hit)put(3,'timpani',tone(low-7),p,5.2,(retreat && p ? .156:.208)+.045*heat,.14)
  })
  // Keep the drive under the replies. Leave one short break per wave.
  if(!retreat){
    for(const p of (i%2?[2,7,12,15]:[2,7,12]))
      put(1,'bow',tone(low-3),p,1.52,.133,.23)
    if(i%2)for(const p of [0,5,10,13])put(3,'drum',30,p,3,.205,-.17)
  }
  if(!retreat && (i===2||i===4||phase===3)&&i%2===0){
    for(const p of i===4?[0,5,10]:[0,10])put(3,'drum',36,p,7.3,.282,-.16)
  }
  // A neighbour-note figure is heard against an open register. It never
  // starts on the off-chord neighbour, and the low layer keeps moving.
  const lead=phase===2?'bassoon':phase===0?'horn':'strings'
  if(i===0||i===2||i===4){
    const d=landing([7,9,5][(i/2+motif)%3],low)
    const register=lead==='strings'?0:-12
    const pos=i===2?2:0
    // Answer the high call with two short horn notes and a sustained
    // chord tone. Give the winds space when the upper line returns.
    if(lead==='horn'){
      const end=landing(d+(d>7?-3:3),low)
      put(0,lead,tone(d)-12,pos,2.6,.248,.11)
      put(0,lead,tone(d)-12,pos+3,2.4,.213,.1)
      put(0,lead,tone(end)-12,pos+6,7.6,.229,.09)
    }else{
      const gain=lead==='strings' ? .76:1.14
      put(0,lead,tone(d)+register,pos,5.9,.185*gain,.11)
      // Approach from the side that clears the sustained chord. If both
      // neighbours rub against it, turn through another chord tone.
      const turn=[d+1,d-1,d+2,d-2,d+3,d-3].find(x=>
        [0,2,4].every(k=>![1,11].includes(Math.abs(tone(x)-tone(low+k))%12)))??d
      put(0,lead,tone(turn)+register,pos+6,2.25,.145*gain,.1)
      put(0,lead,tone(d)+register,pos+8,5.4,.2*gain,.09)
    }
  } else if(!retreat){
    put(1,'tuba',bass,5,4.6,.226,-.18)
    put(1,'trombone',tone(low),10,4.9,.198,-.07)
  }
  return {lead:i%2?(retreat?'tremolo':'trombone'):lead,role:retreat?'undertow':'surge',motif}
}
function pursuit(seed,n,low,tone,put,heat){
  const motif=draw(seed,Math.floor(n/20),85)%3
  const i=n%5,round=Math.floor(n/5)%4,reply=i===1||i===3
  const high=landing([7,9,6,8,7][(i+round)%5],low)
  const lead=reply?'spinet':'fiddle'
  const broken=pick([[0,4,7,9,4],[0,2,4,7,4],[4,2,0,4,7]],motif)
  // Keep the exchange in two distinct registers. The keyboard rests
  // during the violin's quick turn and punctuates its landing.
  const slots=i===4?[0,6,10]:reply?[0,3,5,8,10,13,15]:[0,4,7,12]
  const call=!reply && i!==4
  slots.forEach((p,k)=>{
    const strong=p===0 || p===8 || p===12
    let note=tone(low-7+broken[k%5])+(reply?0:12)
    if(call)while(note>tone(high)-8)note-=12
    put(1,reply?'bow':'spinet',note,p,reply?1.65:call?2.45:2.85,
      (strong ? .166:.121)*(call ? .78:1),reply ? .27:-.27)
  })
  put(2,'cello',tone(low-7),0,i===4?15.8:6.7,.174,-.16)
  if(i!==4)put(2,'pizz',tone(low-3),9,4.1,.217,.13)
  if(i===4){
    put(3,'tremolo',tone(high),3,12,.186,.24)
    put(3,'timpani',tone(low-7),0,6,.201,-.15)
  }else{
    const positions=reply?[3,6,8,11,13]:round===2?[0,7,12]:[0,2,4,7,10,12]
    // Approach by step, then lean on the adjacent chord tone. Skip
    // augmented seconds in the quick turn in harmonic minor.
    const side=(motif===1?-1:1)*(reply?-1:1)
    const neighbor=Math.abs(tone(high+side)-tone(high))<=2?side:-side
    const direction=onChord(high+2,low) && (!onChord(high-2,low)||side<0)?1:-1
    const turn=[0,neighbor,0,2*direction,direction,0]
    positions.forEach((p,j)=>{
      const d=high+turn[j]
      put(0,lead,tone(d),p,((positions[j+1]??16)-p)*(reply ? .91:1.06),(j===0 ? .235:.188)*(reply ? .84:1.42),reply?-.27:.22)
    })
    for(const p of reply?[3,10]:[0,7,12])put(3,'drum',30,p,3.4,.164+.037*heat,-.1)
  }
  return {lead:i===4?'tremolo':lead,role:i===4?'suspension':reply?'parry':'thrust',motif}
}

// Scale-degree and attack guides adapted from original listening masters.
// Each group is independent of its starting note, tempo and instrument.
const groups={
  flight:{at:[0,4,7,11],d:[6,8,9,8]},
  fall:{at:[1,6,10],d:[8,7,5]},
  turn:{at:[0,6,9,12],d:[5,7,8,7]},
  arch:{at:[0,4,7,8],d:[4,7,8,9]},
  stride:{at:[0,3,6,9,11],d:[0,4,7,9,8]},
  hollow:{at:[0,3,7,10],d:[2,4,7,5]}
}

// Two measures of three per shared bar. The solo takes all foreground
// space until each figure has been heard separately. The answer can
// then enter under held notes with the rhythmic backing removed.
const pairedRoots=[0,3,5,4, 0,5,3,4, 0,3,5,4, 0,5,4,0]
function dialogue(seed,n,root,tone,put,tense){
  const bar=n%16, i=n%4, section=Math.floor(bar/4)
  const cycle=Math.floor(n/16)
  const reply=((seed>>8)^cycle)&1 ? groups.hollow:groups.stride
  const primary=groups.arch
  const bass=root>3?root-7:root
  const duet=bar===12||bar===13
  const alternate=draw(seed,cycle,590)%2
  const second=section===1 || (section===2 && i>=2)
  const lead=second?'cello':'fiddle'
  const unit=4/3
  function play(voice,figure,gain,part=0,end=11.75){
    const {d,at}=figure
    at.forEach((p,j)=>{
      const gap=(at[j+1]??end)-p
      const span=gap*(gap<2 ? .98:j===d.length-1 ? .91:1.035)
      put(part,voice,tone(d[j])-(voice==='cello'?12:0),p*unit,span*unit,
        gain*(j===0||p===6?1:.92)*(voice==='fiddle'?1.16:1),voice==='fiddle' ? .13:-.19)
    })
  }
  const answer=[
    primary,
    {at:[0,3,6,8],d:[10,9,8,7]},
    {at:[0,4,6,9],d:alternate?[7,5,7,9]:[9,7,5,4]},
    {at:[0,3,6],d:[6,8,4]}
  ]
  const bassLine=[
    reply,
    {at:[0,4,6,9],d:[7,5,4,2]},
    {at:[0,3,6,7,9],d:[3,5,7,5,3]},
    {at:[0,4,6],d:[4,6,8]}
  ]
  if(bar===12){
    // Align the two peaks, then let the lower answer move alone.
    play('fiddle',primary,.195,0,10.65)
    play('cello',reply,.168,0)
  }else if(bar===10)play('cello',{at:[0,3,6,9],d:[5,7,9,7]},.232)
  else if(second)play('cello',bassLine[i],.233)
  else if(cycle%2 && bar===0)play('fiddle',{at:[0,3,6,9],d:[9,7,4,7]},.197)
  else if(cycle%2 && bar===3)play('fiddle',{at:[0,3,6,9],d:[8,6,4,6]},.184)
  else if(bar===8)play('fiddle',{at:[0,3,6,9],d:[9,8,7,4]},.206)
  else if(bar===9)play('fiddle',{at:[0,2,4,6,10],d:[5,7,8,10,8]},.19)
  else if(bar===13){
    play('fiddle',{at:[0,4,6],d:[9,7,5]},.196)
    play('cello',{at:[0,6,9],d:[5,7,9]},.157)
  }
  else if(bar===14)play('fiddle',{at:[0,3,5,6,9],d:[4,5,6,8,6]},.205)
  else if(bar===15)play('fiddle',{at:[0,4,6],d:[7,9,7]},.192)
  else play('fiddle',answer[i],.211)
  if(duet){
    put(2,'strings',tone(bass-7),0,15.9,.074,.05)
  }else{
    const last=bar===15
    if(second){
      put(2,'strings',tone(bass-14+(bass<-2?7:0)),0,16.2,.105,.1)
    }else{
      put(2,'pizz',tone(bass-7),0,6,.194,-.23)
      if(!last)put(2,'pizz',tone(bass-3),8,5,.144,-.23)
    }
    if(!last){
      const spots=tense?[4,10]:i===3?[2]:second?[4,10]:[2,4,10]
      for(const p of spots){
        const d=bass+(p===4?2:4)
        put(1,tense?'pizz':'spinet',tone(d),p*unit,2.55,tense ? .088 : p===4 ? .031:.041,.26)
      }
    }
  }
  return {role:duet?'duet':second?'answer':'statement',lead,motif:second?(reply===groups.hollow?5:13):10}
}

function canopyPlan(seed,n) {
  const i=n%8,turn=Math.floor(n/8)
  const open=i===3 || i===7
  const bright=turn%4===1 || turn%4===2
  const id=draw(seed,Math.floor(n/32),503)%4
  const echo=turn%4===1 && i<2
  const motif=echo?id:(id+[0,2,1,0][turn%4])%4
  return {i,bright,open,motif,role:open?'breath':bright?'reflection':turn%4===3?'reprise':'invitation'}
}
function canopy(seed,n,root,tone,put,heat){
  const {i,bright,open,motif,role}=canopyPlan(seed,n)
  const low=root>3?root-7:root
  const arch=[[7,9,8,7,5,7,9,7],[9,7,6,7,9,8,7,7],
    [7,5,7,8,9,7,5,7],[7,9,7,6,7,5,6,7]][motif]
  const start=landing(arch[i],root)
  const solo=bright?'recorder':'harp'
  const ground=landing(4,root)-7
  // One foreground. Save the plucked accompaniment for the wind verse.
  // The harp never competes with a second written harp part.
  // Keep the continuous string bed below the decaying harp and wind replies.
  put(2,'strings',tone(ground-7),0,16.3,.068,-.24)
  if(bright && !open){
    for(const [j,p] of [3,10].entries())
      put(1,'harp',tone(low+(j?-3:-7)),p,5.8,j ? .085:.11,-.29)
  }
  if(i===3){
    put(3,'bassRecorder',tone(landing(8,root)-7),1,11.8,.156,.24)
  }else if(i===7){
    put(0,solo,tone(landing(7,root)),0,12,.17,.1)
  }else{
    // Share a short rise and the longer falling answer across soloists.
    const unit=i<3?i:i-4
    const shape=unit===0 ? groups.flight : unit===1 ? groups.fall : groups.turn
    const pos=shape.at
    const guide=i===0?shape.d:shape.d.map(d=>d+start-7)
    let previous
    pos.forEach((p,j)=>{
      const aim=Math.max(5,Math.min(9,guide[j]))
      const degree=j===0||j===pos.length-1 ? landing(aim,root):aim
      if(degree===previous)return
      let end=j+1
      while(end<pos.length){
        const t=Math.max(5,Math.min(9,guide[end]))
        if((end===pos.length-1?landing(t,root):t)!==degree)break
        end++
      }
      put(0,solo,tone(degree),p,((pos[end]??15)-p)*(bright ? .97:1.22),
        (j===0 ? .186:.155)*(bright ? .91:1),.1)
      previous=degree
    })
  }
  return {role,lead:i===3?'bassRecorder':solo,motif}
}


// Free-standing entries over slow harmonic motion. The lower register
// answers the upper one a bar later and avoids simultaneous reattacks.
function arches(seed,n,root,tone,put,heat) {
  const b=n%12,low=root>3?root-7:root
  const motif=(draw(seed,Math.floor(n/48),94)+Math.floor(n%24/12))%3
  const subject=[[7,9,8,7,5,7],[7,5,6,7,9,8],[9,7,6,5,7,9]][motif]
  const upper=landing(subject[b%6],root)
  const lower=landing(subject[(b+5)%6],root)-7
  const breath=b===5 || b===11
  const deep=b>=6
  // Fold sub-bass pedals into the recorded register.
  const pedal=tone(low-14)
  put(2,'organ',pedal<33?pedal+12:pedal,0,16.3,.153,-.1)
  if(!breath)put(1,'organ',tone(low-3),b%2?4:1,b%2?12.2:15.2,.113,.2)
  if(b!==0){
    const delay=b%3===1?3:0
    put(1,'cello',tone(lower),delay,15.8-delay,.143,-.24)
    if(deep && !breath)put(2,'trombone',tone(low-7),6,9,.096,-.14)
  }
  if(!breath){
    const target=landing(subject[(b+1)%6],root)
    const moves=b%3!==2 && target!==upper
    // Hold the current tone when the second entry would just repeat it.
    put(0,'organ',tone(upper),0,moves?10.1:b%3===2?10.1:15.8,.173,.12)
    if(moves)put(0,'organ',tone(target),10,6,.138,.12)
    if(deep||heat>.4)put(3,'strings',tone(upper),5,10.9,.08,.28)
  } else put(3,'strings',tone(landing(7,root)),3,11.4,.142,.14)
  return {role:breath?'breath':deep?'procession':'invocation',lead:breath?'cello':'organ',motif}
}

// A separate subject for combat. Each mode anchors on a minor or
// unstable degree of the existing scale. Keep the tonic note available
// for a return without replaying the home progression at a faster rate.
const centers={lilt:5,sway:5,reel:1,march:0,air:2,cross:3}
const conflictRoots=[
  [0,0,5,6, 0,2,3,4, 5,5,6,0, 3,0,5,4],
  [0,0,6,3, 5,6,0,4, 0,2,3,0, 5,3,6,4]
]
function conflictRoot(seed,scene,n){
  const route=pick(conflictRoots,draw(seed,Math.floor(n/16),303))
  return mod7(centers[scene.feel]+route[n%16])
}
// The accents group eighths in threes, threes and twos. A sustained
// answer cuts across the grouping, then the two voices exchange roles.
// These guide points, rhythm and orchestration do not use the home hook.
const actionPhrases=[
  [[0,3,6,10,12],[9,7,6,8,7]],
  [[0,6,9,12,14],[7,9,8,7,6]],
  [[2,6,12],[5,7,9]],
  [[0,4,7,10,12],[10,8,6,7,5]],
  [[0,3,6,10,12],[9,7,6,8,7]],
  [[0,6,8,10,13],[9,11,10,9,7]],
  [[0,6,12],[11,9,8]],
  [[0,3,6,8,11,14],[8,9,7,6,5,7]]
]
// Keep the opening gesture, then extend the next reply over the bar.
// The pulse continues under the longer notes without restarting the theme.
const actionAnswer=[
  actionPhrases[0],
  [[0,4,6,12],[7,8,10,9]],
  [[0,3,6,9,12],[8,7,5,6,7]],
  [[0,6,10],[7,5,4]],
  [[0,6,12],[6,8,9]],
  [[0,4,6,12],[10,9,8,7]],
  [[0,3,6,10,12],[7,6,5,7,9]],
  [[0,6,12],[9,8,7]]
]
function clash(seed,n,low,tone,put,heat,scene){
  const turn=n%8,reverse=Math.floor(n/8)%2===1
  const motif=draw(seed,Math.floor(n/16),305)%3
  const [slots,guide]=(n%32>=16?actionAnswer:actionPhrases)[turn]
  const pos=slots.map((p,j)=>p===0||p===6||p===12 ? p :
    p+(motif===1 && p!==14 && (slots[j+1]??16)-p>2 ? 1 : motif===2 && p!==2 && slots[j-1]!==p-2 ? -1:0))
  const rest=scene.feel==='air' && (turn===6 || turn===3)
  const lower=(turn===2||turn===3||turn===6)!==reverse
  const lead=lower ? (scene.feel==='air'?'bassoon':'cello') :
    scene.feel==='march' && (turn===4||turn===5)?'trumpet':scene.feel==='cross'?'oud':scene.feel==='reel'?'clarinet':'fiddle'
  const shift=motif===1?-1:motif===2?1:0
  const change=reverse?-1:1
  // Keep moving through the closest chord tones when quantization
  // would collapse a turning figure onto a single repeated pitch.
  const line=[]
  for(const [j,p] of guide.entries()){
    const goal=7+change*(p-7)+shift
    const strong=j===0||pos[j]===6||pos[j]===12||(pos[j+1]??16)-pos[j]>=5
    const prev=line.at(-1)
    const cost=d=>{
      const motion=j?Math.abs(tone(d)-tone(prev)):0
      return (d-goal)**2+Math.max(0,motion-5)**2+
        (prev===d ? 5:0)+(j && Math.sign(d-prev)!==Math.sign(change*(p-guide[j-1])) ? 1:0)
    }
    const options=strong?degrees.filter(d=>onChord(d,low)):degrees
    line.push(options.reduce((a,b)=>cost(a)<=cost(b)?a:b))
  }
  if(!rest)pos.forEach((p,j)=>{
    const length=(pos[j+1]??16)-p
    const accent=p===0||p===6||p===12
    const midi=tone(line[j])-(lower||lead==='clarinet'||lead==='oud'?12:0)
    put(0,lead,midi,p,length*(lower?1.01:accent ? .98:.86),
      (lower ? .279:lead==='trumpet' ? .175:.298)*(accent?1:.82),lower?-.11:.15)
  })
  const bass=low<-2?low-7:low-14
  const root=tone(bass)
  put(2,'contrabass',root,0,turn===7?9.8:15.95,.29,-.12)
  const strikes=scene.feel==='air' ? (rest?[0,6,12]:lower?[0,3,6,10,12]:[0,2,6,8,12,14]) : turn===7?[0,3,6,8,10,12,14]:turn%2?[0,2,4,6,9,12,14]:[0,2,4,6,8,10,12,14]
  const pattern=reverse?[0,4,0,2,4,0,7,4]:[0,0,4,0,7,4,2,4]
  for(const [j,p] of strikes.entries()){
    const strong=p===0||p===6||p===12
    put(1,'bow',tone(low-7+(lower ? pattern[j]%7:pattern[j])),p,strong?1.86:1.55,lower ? .12:strong ? .204:.137,-.24)
  }
  if(rest){
    // Break the exchange with a bar of moving bass under a held chord.
    put(1,'tremolo',tone(landing(7,low)),0,16.2,.156,.22)
    for(const p of [0,6,10])put(2,'cello',tone(low-(p===6?3:7)),p,4.6,.219,-.16)
  }else if(lower){
    if(scene.feel!=='air'||turn===0)put(1,'tremolo',tone(landing(8,low)),1,14.9,.096,.24)
    if(turn===3||turn===6)
      put(2,'strings',tone(landing(6,low)),8,7.6,.14,.27)
  }else{
    put(2,'trombone',tone(low)>67?tone(low-7):tone(low),turn%2?6:0,5.1,.217,.12)
    if(turn===4||turn===7)put(2,'tuba',root,6,5.8,.205,-.14)
  }
  const drums=turn===2?[0,6,12]:turn===7?[0,3,6,8,10,12,14]:
    turn%2?[0,4,6,9,12,14]:[0,3,6,10,12]
  for(const p of drums){
    const heavy=p===0||p===6||p===12
    put(3,'drum',heavy?36:30,p,heavy?5.5:2.8,(heavy ? .32:.177)*(.93+.14*heat),heavy?-.19:.22)
  }
  if(turn%2===0)put(3,'timpani',tone(low-7),turn===2?6:0,6,.18,.14)
  return {lead:rest?'tremolo':lead,role:rest?'suspension':lower?'counter':'strike',motif}
}

function harmony(s,n,color,beat) {
  const scene=palette(s)
  if(s.field?.custom && !color && n%4===3){
    const [,v,,t]=s.field.live
    return t>=15?4:v<=5?5:v>=15?0:3
  }
  if(s.override?.roots)return s.override.roots[n%8]
  if(color===2 && antiphonal(s.seed)&&extendedCall(s.seed,beat))return arcRoots[n%36]
  if(color===2 && antiphonal(s.seed))return ((s.seed&2)?narrowRoots:antiphonalRoots)[n%30]
  if(color===2 && rallyAt(s.seed,beat))return rallyRoot(s.seed,n)
  if(color===2 && scene.feel==='chorale' && beat===416 && (s.seed&65536))
    return tempestRoots[n%36]
  if(color===2 && scene.feel==='drone' && beat===416 && (s.seed&65536))
    return giantRoots[n%32]
  if(color===2 && scene.feel==='drone')
    return (beat===416?[0,0,1,0,5,5,0,0,1,1,3,3]:[0,0,1,0,5,3,0,0,1,5,3,0])[n%12]
  if(color===2 && scene.feel==='step' && beat===416 && (s.seed&65536))return behemothRoots[n%32]
  if(color===2 && scene.feel==='step')
    return [0,3,4,0,4,0,5,3,4,0][n%10]
  if(color===2 && dramatic(scene))
    return battleRoots[draw(s.seed,Math.floor(n/32),37)%2][n%32]
  if(color===2)return conflictRoot(s.seed,scene,n)
  if(!color && extraPlaces.includes(scene))return scene.progression[n%8]
  if(!color && scene===chamber)return pairedRoots[n%16]
  if(color===0 && scene.feel==='air')
    return [0,0,1,4,5,5,4,0][n%8]
  if(color===0 && scene.feel==='chorale')
    return [0,0,5,5,3,4,0,0,2,6,4,0][n%12]
  const home=palette(s).progression
  if(!color && n%32===30 && palette(s).feel==='reel')return home[0]
  const path=color===1?[5,1,4,6,2,1,3,4]:[0,1,2,3,4,5,6,7]
  const position=plannedBar(s.seed,n).harmonyBar
  const cycle=Math.floor(position/8),slot=position%8
  const shift=draw(s.seed,cycle,19)%3
  return home[path[shift===1&&slot===2?5:shift===2&&slot===5?1:slot]]
}
// Maximum overlap in milliseconds for connected lead notes.
const legato=new Map([['organ',145],['strings',130],['cello',115],['horn',96],
  ['mutedHorn',96],['clarinet',78],['bassoon',85],['recorder',72],['flute',72],['oboe',78]])
// Phrase-level trims for the incoming oboe, pipe and cello. The oboe also
// anticipates the end of the fiddle's cadence before taking the theme.
const responseGain={reel:[.64,.74,.79,.84],cross:[.70,.74,.80,.86],sway:[1.23,1.26,1.23,1.17]}
// Follow committed harmony so a transient cue cannot pump a playing phrase.
const balance={
  lilt:[.89,.82,1], air:[1.10,1,1.08], reel:[1.43,1,1.08],
  chorale:[1,.90,1], step:[.87,.81,1.43], sway:[1,1.1,1]
}
// Set the relative levels before phrase dynamics and quiet fades. Keep the
// same balance on a late join without relying on the previous audio mix.
// Very soft backing parts already have room. Ease down the louder entries.
const voiceBalance={
  spinet:[.045,.55], fiddle:[.09,.73], pizz:[.085,.71], bow:[.10,.80],
  tremolo:[.09,.58], strings:[.075,.71], cello:[.125,.84]
}
function balancedGain(voice,gain){
  const profile=voiceBalance[voice]
  if(!profile)return gain
  const [soft,weight]=profile
  if(gain<=soft)return gain
  // A monotone curve retains accent order even at the strongest dynamics.
  return gain*(weight+(1-weight)*(soft/gain)**2)
}
// Keep the location's lead and phrase plan. Revoice the support and edit
// articulation before applying the shared Quiet envelope.
function colorParts(field,notes,n,start,unit,low,tone,put){
  const [energy,valence,danger,tension]=field.live
  const e=(energy-1)/19, v=(valence-1)/19, d=(danger-1)/19, t=(tension-1)/19
  const a=field.active, root=tone(low-7), fifth=tone(low-3)
  const phase=n%4
  const replace=a===2||a===3||a===4||a===6
  for(let j=notes.length-1;j>=0;j--){
    const x=notes[j], p=Math.round((x.at-start)/unit)
    if(x.part===0){
      x.ms=Math.max(55,Math.round(x.ms*(1-.15*e-.08*t)))
      x.gain*=.94+.09*v
    }else{
      if((replace&&x.part===3)||(e<.35&&p%4&&x.part!==2)||(e<.18&&x.part===3)){
        notes.splice(j,1)
        continue
      }
      x.gain*=x.part===3 ? .43+.57*e:x.part===2 ? .68+.39*d:(replace ? .54:.74)+.14*e
    }
  }
  const taps=(voice,slots,gain,len)=>slots.forEach((p,i)=>
    put(1,voice,i%2?fifth:root,p,len,gain*(i%2 ? .81:1),-.21))
  if(a===2){
    taps('pizz',phase%2?[3,7,11]:[2,6,10,14],.21,2.5)
    if(e>.48)taps('lute',[0,6,12],.13,3.8)
  }else if(a===3){
    taps('pizz',phase%2?[1,8]:[0,6,13],.16,1.7)
    put(2,'bassoon',root,4,9,.115,.11)
  }else if(a===4){
    taps('bow',phase%2?[0,2,4,7,8,10,12,15]:[0,3,4,6,8,11,12,14],.236,1.7)
    for(const p of [0,6,10,14])put(3,'stickDrum',48,p,2.2,.091+.056*e,.14)
  }else if(a===6){
    put(1,'organ',root,0,15.8,.204,-.19)
    put(1,'horn',fifth,phase%2?4:0,8,.185,.22)
  }else if(a===1&&energy>=12){
    taps('pizz',energy>16?[0,2,4,7,8,10,12,14]:[0,4,8,12],.13+.045*e,1.74)
  }
  if(danger>=7){
    // A dark pedal and longer low attacks can coexist with a bright tune.
    const bass=root>=42?root-12:root
    put(2,danger>=15?'tuba':'contrabass',bass,0,phase===3?10:15.5,.087+.158*d,-.07)
    if(danger>=14&&energy>=8)
      put(3,'deepDrum',48,phase%2?10:6,5,.11+.104*d,.08)
  }
  if(tension>=6){
    const enter=tension>=15?0:6
    put(1,'tremolo',tone(low+4),enter,15.8-enter,.045+.096*t,.21)
    if(tension>=12&&phase%2){
      // Delay the return to the fifth with a neighbouring scale degree.
      put(1,'cello',tone(low-2),10,2+t*2,.094+.063*t,-.1)
      put(1,'cello',fifth,12+t*2,4-t*2,.122,-.1)
    }
  }
}

// The same four lanes carry the location tune, accompaniment, bass and pulse.
// Each phrase answers the previous one and leaves space at the turnaround.
function localPhrase(scene,seed,n,root,tone,put,heat){
  const bar=n%8, turn=bar%4===3, reply=bar>=4
  const variation=(Math.floor(n/8)+draw(seed,Math.floor(n/32),89))%3
  const lead=reply!==!!(variation===1)?scene.answer:scene.lead
  const play=(positions,degrees,length,gain,octave=0)=>{
    positions.forEach((p,i)=>{
      const end=positions[i+1]??16
      const d=degrees[i]??0
      put(0,lead,tone(root+d)+octave,p,(end-p)*length,gain*(i? .89:1),.055)
    })
  }
  if(scene===tavern){
    // A compound dance with a low stomp, an offbeat lute and short answering calls.
    const patterns=[[0,2,3,5,6,9,11],[0,3,4,6,8,9],[0,1,2,3,6,8,9,11],[0,3,5,6,9]]
    const lines=[[2,3,4,2,7,4,3],[4,2,1,0,2,4],[0,1,2,4,7,6,4,2],[4,2,1,0,0]]
    const k=turn?3:(n+variation+(reply?1:0))%3
    const skip=turn&&bar===7?1:0
    const line=lines[k].slice()
    if(reply&&!turn)line.splice(0,3,7,6,4)
    if(variation===2&&!turn)line.splice(-2,2,2,0)
    play(thirds(patterns[k].slice(0,patterns[k].length-skip)),line,.84,lead==='pipe' ? .208:.247)
    for(const p of [0,8]){
      put(2,'pizz',tone(root+(p&&!turn?-3:-7)),p,4.9,.235,-.13)
      put(3,p?'rim':'drum',p?49:42,p,2.4,(p ? .087:.136)+.035*heat,.14)
    }
    for(const p of thirds(turn?[2,5,8]:[2,5,8,11])){
      put(1,'lute',tone(root),p,1.73,.156,-.26)
      put(1,'lute',tone(root+4),p+.17,1.45,.10,-.22)
    }
  }else if(scene===market){
    const k=(n+variation)%3
    play(turn?[0,3,8]:[[0,3,6,8,13],[2,4,7,10,12],[0,2,5,9,12,14]][k],
      turn?[4,2,0]:[[2,4,3,2,4],[0,2,4,7,4],[4,3,2,0,4,2]][k],.75,.24)
    for(const p of [0,6,10])put(2,'pizz',tone(root+(p===6?-3:-7)),p,3.4,.26,.08)
    for(const p of (reply?[2,5,8,13]:[3,7,11,14]))put(1,'spinet',tone(root+(p%2?4:2)),p,2,.123,-.22)
    if(!turn)put(3,'rim',49,12,2,.074,.16)
  }else if(scene===wilderness){
    play(turn?[0,6]:n%2?[2,8,12]:[0,7,10],turn?[4,0]:variation===2?[4,7,4]:reply?[7,4,2]:[0,4,2],.96,.238,lead==='horn'?-12:0)
    put(2,'cello',tone(root-7),0,15,.179,-.08)
    for(const [i,p] of (turn?[0,9]:[0,5,9,14]).entries())put(1,'harp',tone(root+[0,4,7,4][i]),p,4.5,.153,-.24)
  }else{
    play(turn?[5]:n%2?[2,9]:[0,11],turn?[0]:variation===2?[4,2]:reply?[2,0]:[0,4],.85,.224,-12)
    put(2,'contrabass',tone(root-14),0,15.7,.19,-.09)
    if(!turn)put(1,'tremolo',tone(root+4),4,11,.102,.19)
    if(!reply||turn)put(3,'deepDrum',43,turn?12:0,5,.127+.07*heat,-.08)
  }
  return lead
}
export function composeBar(s,n,personal) {
  s=themed(s,n)
  const {start,beat,color}=anchor(s,n)
  const depth=Math.max(s.hush?quietDepth(s.hush,start):Number(!!s.quiet),quietDepth(personal,start))
  const seed=s.seed, scene=palette(s)
  const [changed,eventStyle,power]=latest(s.marks,start)
  const style=s.override?.style??eventStyle
  const heat=s.field?.off?0:power*Math.max(0,Math.min(1,(changed+12000-start)/8000))
  // Releasing Quiet is table activity. Older scores only carry the release arc.
  // Remember it across a second fade, without inserting a roll or restarting the tune.
  const wake=s.wake??(!s.quiet?s.hush?.[0]:0)
  const accent=s.swells?.findLast(([at])=>at<=start)?.[0]??0
  const activity=Math.max(changed,wake<=start?wake:0,accent)
  const resting=style===0 && start-activity>=600000
  const idle=depth>=.91 || resting
  const root=harmony(s,n,color,beat)
  const key=[-2,0,2,5][(seed>>>5)%4]
  const mode=s.override?.mode??scene.mode
  const tone=d=>pitch(d,key,modes[mode])
  const notes=[]
  // Extra attacks, doubled leads and the bass enter together. Reserve headroom
  // for that density while keeping the main line in front of the pulse.
  const mix=style===2 && depth<.55 ? (depth<.35 ? .72:.86):1
  const level=scene===chamber && !color && style!==2 ? 1.45 : (balance[scene.feel]?.[color]??1)
  const trim=1+(level-1)*Math.max(0,1-depth*2)
  const unit=beat/4
  const dice=k=>draw(seed,n,k)
  function put(part,voice,midi,pos,len,gain,pan) {
    // Invert isolated accompaniment notes, leaving the melody intact.
    if(part===1 && voice==='lute' && midi>68)midi-=12
    if(part===1 && (voice==='strumstick'&&midi<45 || voice==='oud'&&midi<50))midi+=12
    const salt=part*401+pos*12+midi
    // Swing an entire strum together, including the fractional offsets.
    const swing=scene!==tavern&&style===0&&scene.feel==='reel'&&Math.floor(pos)%4===2 ? .30*unit:0
    const lag=pos===0?0:Math.round(swing)+dice(salt)%12
    const at=start+Math.round(unit*pos)+lag
    const ms=Math.max(55,Math.round(len*unit)-lag)
    // Preserve the tune. Leave out a backing note that would sustain
    // a semitone clash across octaves against a passing note.
    if(reel && !style && !color && part===1 && voice==='lute' &&
      notes.some(x=>x.part===0 && [1,11].includes(Math.abs(midi-x.midi)%12) &&
        Math.min(x.at+x.ms,at+ms)-Math.max(x.at,at)>100))return
    notes.push({part,voice,midi,at,ms,
      gain:balancedGain(voice,gain)*trim*(part===0?Math.sqrt(mix):mix)*(.91+dice(salt+1)%17/100)*(.93+.07*Math.sin(Math.PI*within/3)),pan})
  }
  const phrase=Math.floor(n/4), within=n%4
  const plan=plannedBar(seed,n)
  const {motif,pulse}=plan
  const closing=within===3
  const suspended=scene.feel==='drone' && !color
  const reel=scene.feel==='reel'
  const sway=scene.feel==='sway'
  const winds=scene.feel==='march' && (seed&512)!==0 && !style && !color
  const waiting=(reel || sway) && style===1
  const cadence=reel && !style && !color && n%32>=30
  const full=plan.entrances[color]
  // Preserve the contour's arrival points while dropping passing notes.
  const hits=depth>=.88 ? (n%2||beat<480?[0]:[0,8]) :
    depth>=.55 ? [0,8] : depth>=.22 ? full.filter((_,i)=>i%2===0) : full
  const register=root>3?root-7:root
  // Select a form only after the committed harmonic boundary. When quiet,
  // all forms converge on the shared reduced melody.
  if(depth<.35 && !idle){
    if(!color&&!style&&extraPlaces.includes(scene)){
      const lead=localPhrase(scene,seed,n,register,tone,put,heat)
      return finish(lead,plan.role,motif)
    }
    let section
    // Triplet subdivisions signal the change over the committed bars.
    if(style===2 && color!==2 && ['chorale','drone','air'].includes(scene.feel)){
      // Ease the added parts in from the public transition, independent
      // of later rolls. This envelope fits inside retained mark history.
      const lastCalm=s.marks.findLastIndex(([t,c])=>t<=start && c!==2)
      const onset=lastCalm<0 ? -Infinity : (s.marks[lastCalm+1]?.[0]??start)
      const shape=n%2?[0,2,4,2,4,0]:[0,4,0,2,4,2]
      for(let j=0;j<12;j++){
        if(j%3===1 && (scene.feel==='air'||n%2===0))continue
        const p=j*4/3
        const amount=Math.min(1,(start+p*unit-onset)/4800)
        put(1,'bow',tone(register-7+shape[j%6]),p,1.19,(j%3 ? .138:.217)*(.31+.69*amount),-.24)
        if(j%3===0 && amount>.2)put(3,'drum',j%6?30:36,p,4,(.196+.06*heat)*amount,-.1)
      }
      if(!color && scene.feel==='air'){
        // Retain the planned role and harmony while retiring the harp
        // at the first free bar. Only one low reply carries the handoff.
        const held=canopyPlan(seed,n)
        put(2,'contrabass',tone(register<-2?register-7:register-14),0,16,.217,-.18)
        const degrees=n%2?[7,6]:[5,7,9]
        const calls=n%2?[0,7]:[0,6,10]
        calls.forEach((p,j)=>put(0,'bassoon',tone(landing(degrees[j],root))-12,p,
          ((calls[j+1]??15)-p)*.98,.217,.15))
        return finish('bassoon',held.role,held.motif)
      }
      if(!color && scene.feel==='chorale'){
        const held=arches(seed,n,root,tone,put,heat)
        return finish(held.lead,held.role,held.motif)
      }
      put(2,'cello',tone(register-7),0,15.9,.22,.19)
      const d=landing(plan.line[0],root)
      const next=onChord(d+2,root)?d+2:d-2
      const calls=n%2?[0,4,8,12]:[0,4,8,10,12]
      const voice=scene.feel==='air'?'strings':'trombone'
      calls.forEach((p,j)=>put(0,voice,tone(j%2?next:d)-(voice==='strings'?0:12),
        p,((calls[j+1]??16)-p)*.82,.25,.06))
      return finish(voice,plan.role,motif)
    }
    if(style===2 && color!==2 && scene.feel==='step')
      section=challenge(plan,n,register,tone,put,heat)
    else if(color===2 && style===2 && dramatic(scene)){
      const fastMinor=(seed&65536)?tempest:impact
      const fastDrone=(seed&65536)?colossus:siege
      const battle=antiphonal(seed)?antiphon:rallyAt(seed,beat)?rally:scene.feel==='drone'?(beat===416?fastDrone:undertow):
        scene.feel==='step'?(beat===416 && (seed&65536)?behemoth:pursuit):beat===416?fastMinor:collision
      section=battle(seed,n,register,tone,put,heat,beat)
    }
    else if(color===2 && style===2)
      section=clash(seed,n,register,tone,put,heat,scene)
    else if(!color && scene===chamber)
      section=dialogue(seed,n,root,tone,put,style===1)
    else if(!color && scene.feel==='air')
      section=canopy(seed,n,root,tone,put,heat)
    else if(!color && scene.feel==='chorale')
      section=arches(seed,n,root,tone,put,heat)
    if(section){
      // React between a public cue and the harmonic downbeat without
      // replacing the line or changing the phrase under a ringing note.
      if(!color && style && scene.feel!=='step'){
        const urgency=style===2?[0,3,6,10,14]:[0,6,11]
        urgency.forEach((p,j)=>put(3,style===2?'drum':'pizz',
          style===2?(j%2?30:36):tone(register-7),p,style===2?5:3.6,
          style===2 ? .227:.122,.1))
      }
      return finish(section.lead,section.role,section.motif)
    }
  }
  // Two statements before an answering phrase.
  const solo=['harp','oud','spinet'].includes(scene.lead)?scene.answer:scene.lead
  const approach=scene.feel==='march' && style===2 && color!==2 && depth<.35
  const principal=depth>=.63?solo:approach?scene.lead:style===2?scene.fight:style===1?scene.tense:
    plan.role==='variation' ? (winds?'clarinet':scene.answer):scene.lead
  // A mute is an ensemble choice for this register, never a per-note patch.
  const lead=principal==='horn' && key>=2?'mutedHorn':principal
  const lower=['horn','mutedHorn','cello','organ','bassoon','clarinet','trombone'].includes(lead)
  const line=melody(s,n,color,root,tone,hits)
  const answerGain=style===0 && color===0 && plan.role==='variation' && depth<.35
    ? (responseGain[scene.feel]?.[within]??1):1
  // Keep the dance pitches available to return to after an interruption.
  // Let the answering note arrive early or late and hold a repeated pitch.
  const entries=hits.map((pos,i)=>({pos,d:line[i]}))
  let phrased=entries
  if(waiting){
    if(reel && depth<.35){
      const first=entries[0]
      const targets={
        statement:[8,6,10,8], answer:[4,10,8,12], variation:[8,12,6,8],
        development:[6,10,4,12], bridge:[10,6,12,8], build:[8,6,4,6],
        reprise:[8,6,10,12], recall:[8,6,10,8], close:[6,10,8,12]
      }
      const target=targets[plan.role][within]
      const choices=entries.filter(x=>x.d!==first.d && onChord(x.d,root) && x.pos>=4 && x.pos<=12)
      const response=choices.sort((a,b)=>Math.abs(a.pos-target)-Math.abs(b.pos-target))[0]
      const delay=(!closing && within===1 && ['answer','bridge','variation'].includes(plan.role))?2:0
      phrased=[{pos:delay,d:first.d}]
      if(response && !plan.rest)phrased.push({pos:target,d:response.d})
    }else{
      phrased=entries.filter(({pos,d},i)=>i===0 || (pos>=8 && hits[i-1]<8 && onChord(d,root)))
    }
  }
  phrased.forEach(({pos:p,d},j)=>{
    const gap=(phrased[j+1]?.pos??16)-p
    const breath=suspended && j===phrased.length-1
    const span=gap*(depth>=.55 ? .96 : cadence ? 1.02 : breath ? (closing ? .68:.74) :
      closing&&j===phrased.length-1 ? .78 : reel&&style===0 ? (p%4 ? .83:.98) : 1.07)
    put(0,lead,tone(d)-(lower?12:0),p,span,(style===2 ? .274:.256)*answerGain*plan.strength*(p%8 ? .86:1),.12)
    if(!approach && depth<.18 && style===2 && p%8===0)put(0,lower?'strings':'horn',tone(d)-(lower?0:24),p,span,.14,-.12)
  })
  if(!idle) {
    const low=root>=4?root-7:root
    if(depth>=.35) {
      put(1,scene.low,tone(low-7),0,15.8,.20,-.25)
      if(depth<.63)put(1,'strings',tone(low-3),0,15.8,.13,.2)
    } else if(approach){
      const strokes=[...new Set([...pulse,0,2,4,6,8,10,12,14])].sort((a,b)=>a-b)
      const figure=n%2?[0,4,0,2,4,2,7,4]:[0,0,4,2,0,4,7,4]
      strokes.forEach((p,i)=>{
        const accent=pulse.includes(p)
        const gap=(strokes[i+1]??16)-p
        put(1,'bow',tone(low-7+figure[i%8]),p,gap*.92,accent ? .24:.16,-.28)
      })
      put(2,'cello',tone(low-7),0,15.9,.22,.2)
    } else if(style===2) {
      const figure=plan.bassFigure
      const voice=scene.feel==='cross'?'oud':scene.feel==='chorale'?'cello':'bow'
      plan.drive.forEach((p,j)=>{
        const accent=pulse.includes(p)
        const degree=p===0?0:accent?4:figure[j%figure.length]%7
        // Keep the plucked figure in its recorded octave above the bass.
        put(1,voice,tone(low+(voice==='oud'?0:-7)+degree),p,accent?1.85:1.45,accent ? .265:.158,-.26)
      })
    } else if(sway){
      // Two waves of six eighth notes per bar, with the second displaced
      // on alternate bars. Let the bow sustain across the plucked pickup.
      const bass=low<-2?low-7:low-14
      const threes=waiting ? [0,5,8] : plan.rest ? [0,2,4] :
        n%2?[0,2,4,6,9,11]:[0,2,3,5,7,9]
      const rocking=n%2?[0,4,7,4,9,4]:[0,4,7,9,7,4]
      const bow=lead==='cello'?'strings':'cello'
      put(2,bow,tone(bass),0,plan.rest?16:10.7,.165,-.23)
      if(!plan.rest)put(2,bow,tone(bass+4),32/3,5.55,.127,-.23)
      for(const [j,p] of threes.entries()){
        const degree=rocking[j]
        put(1,'pizz',tone(low-7+degree),p*4/3,3.6,j===0 ? .146:.105,.21)
      }
      if(!waiting && (closing || plan.role==='reprise' || heat>.1)){
        const degree=landing(6,root)
        put(1,'strings',tone(degree-7),closing?0:4,closing?15.9:11.8,.102,-.08)
      }
    } else if(reel){
      if(waiting){
        // Let the backing breathe at phrase ends and thin out under the reply.
        const sparse=plan.role==='variation'||plan.role==='bridge'
        const build=plan.role==='build'||heat>.3
        const entry=within===1?4:0
        if(!sparse||within%2===0)
          put(1,'cello',tone(low-7),entry,(closing?10:15.8)-entry,.137,-.26)
        if(!sparse && (within===0||within===2||build))
          put(2,'strings',tone(low-3),within===0?5:2,within===0?9:13,.079,.25)
        if(!closing || build){
          const taps=sparse ? (within===1?[0,6,11]:[3,10]) : build?[0,6,12]:[8]
          taps.forEach((p,j)=>put(3,'pizz',tone(low+(j%2?-3:-7)),p,3.8,j ? .096:.127,-.18))
        }
        if(closing && phrase%2===1)
          put(1,'fiddle',tone(landing(7,root)),10,5.8,.056,.18)
      } else if(cadence){
        const p=closing?0:8
        put(2,'pizz',tone(-7),0,6,.207,-.12)
        for(const [i,d] of [-7,-3,0].entries())put(1,'lute',tone(d),p+i/8,7,.13,-.31)
      } else {
        // The plucked bass anticipates every other downbeat. Let the
        // strings supply the pulse, leaving space for the lead to answer.
        if(!style && !color && n%32===7)
          put(1,'oboe',tone(landing(7,root)),10,5.95,.114,.12)
        const bassSlots=plan.rest?[0]:n%2?[0,7,13]:[0,9]
        bassSlots.forEach((p,i)=>put(2,'pizz',tone(low+(i===1?-3:-7)),p,4.5,i===0 ? .19:.137,-.12))
        const strokes=plan.rest?[3]:n%2?[3,10]:[3,6,12]
        for(const p of strokes){
          const chord=p===6?[low-3,low]:[low-5,low-3,low]
          chord.forEach((degree,i)=>put(1,'lute',tone(degree),p+i/8,2.9-i/8,
            (p===6 ? .085:.117)-i*.012,-.31))
        }
      }
    } else if(scene.feel==='drone'){
      // Leave space between the upper replies. The pulse accelerates with
      // public urgency while the original harmonic clock remains intact.
      const pedal=(n%8<4 && style===0 && onChord(0,root))?0:low
      put(1,'contrabass',tone(pedal-14),0,16.45,.22,-.15)
      const dyad=landing(n%8===5?2:4,root)
      put(1,'strings',tone(dyad-7),n%2?3:0,n%2?12.9:16.2,.115,.24)
      if(within===1 || (closing && phrase%2===0)){
        const echo=landing(within===1?9:7,root)
        put(2,'flute',tone(echo),closing?6:9,closing?8.9:6.6,.082,.39)
      }
      if(!plan.rest || style===1 || heat>.1){
        const taps=style===1 && heat>.45 ? [...pulse,7,14] : closing?[0,3]:pulse
        for(const p of taps)put(3,'pizz',tone(p%2?dyad-7:pedal-7),p,3.4,p===0 ? .17:.105,-.32)
        if(style===1 && within===0)put(2,'timpani',tone(pedal-14)+12,0,7.5,.17,-.16)
      }
    } else if(style===1||scene.feel==='air'||scene.feel==='chorale') {
      const sustain=scene.feel==='chorale'?'organ':'strings'
      put(1,sustain,tone(low-7),0,15.95,.165,-.32)
      put(1,sustain,tone(low-3),n%2?4:0,n%2?11.95:15.9,.115,.24)
      if(!style&&scene.feel==='chorale'&&n%8>=4)
        put(1,'trombone',tone(low-7),4,11.5,.095,-.1)
      if(!style && scene.feel==='air') {
        pulse.forEach((p,j)=>put(1,'harp',tone(low-7+[0,4,9][j]),p,5,.128,-.18))
      }
    } else if(winds){
      // A low wind stride leaves the top line to one player at a time.
      // Keep the existing public metre, roots, phrase and melodic contour.
      const floor=low<-2 ? low-7 : low-14
      put(2,'tuba',tone(floor),0,closing?13:6.7,.18,-.22)
      if(!closing)put(2,'tuba',tone(floor+4),8,5.6,.139,-.22)
      if(!plan.rest){
        put(1,'bassoon',tone(low-7),3,3.5,.166,.28)
        put(1,'bassoon',tone(low-3),closing?8:12,closing?6:3.8,.143,.28)
      }
      if(!within || plan.role==='build')put(3,'timpani',tone(low-7),0,7,.16,-.09)
      if(!closing)put(3,'drum',48,8,3,.13,.14)
    } else if(scene.feel==='march'){
      const stride=plan.rest?[0,8]:pulse
      stride.forEach((p,i)=>put(1,p%8?'bow':'cello',tone(low-7+[0,4,0,2,4][i]),p,
        p%8?1.95:3.3,p%8 ? .15:.204,-.28))
      put(3,'timpani',tone(low-7),0,6,.18,-.14)
      if(!closing)put(3,'drum',48,8,2.3,.145,.14)
    } else {
      const fig=plan.bassFigure
      const slots=pulse
      const back=scene.feel==='lilt' && n%16>=8?'strumstick':lead===scene.back?(lead==='oud'?'lute':'harp'):scene.back
      // Keep the accompaniment below the reed and free the top octave
      // for the keyboard only when it takes the tune.
      if(back==='spinet'){
        slots.forEach((p,j)=>put(1,back,tone(low+fig[j]%7),p,4,j===0 ? .167:.114,-.32))
      } else slots.forEach((p,j)=>put(1,back,tone(low-7+fig[j]),p,5,j===0 ? .26:.18,-.32))
      if(scene.feel==='step'&&n%4!==3){
        if(plan.role==='variation' && within===1)put(3,'psaltery',tone(landing(6,root)),10,4,.09,.27)
        for(const p of [2,8,14])put(1,'pizz',tone(low-7+(p===8?4:0)),p,3,.126,.23)
      }
      if(scene.feel==='cross'){
        for(const p of [0,3,6,11,14])
          put(3,p%8?'rim':'drum',p%8?53:48,p,3,p%8 ? .095:.18,.25)
      }
    }
    if(!style && scene.feel==='lilt' && n%16>=8 && !closing){
      put(2,'clarinet',tone(landing(5,root)-7),6,8.5,.112,.27)
    } else if(!winds && !style && scene.feel==='march' && (n%16>=8 || heat>.1)) {
      put(2,'strings',tone(landing(6,root)-7),0,15.95,.114,.27)
    } else if(!winds && !approach && (((!reel && !sway && scene.feel!=='drone')||style===2) && (style || heat>.1 || (n%16>=8 && n%16<=13)))) {
      const bass=low-14+(low<-2?7:0)
      put(2,style===2?'strings':scene.low,tone(bass),0,style===2?7.6:12,style===2 ? .223:.3,-.06)
      if(style===2||heat>.55)put(2,'bow',tone(bass+(n%2?4:0)),8,7,style===2 ? .185:.27,.04)
    }
    if(approach){
      for(const p of [0,8])put(3,'drum',36,p,6.8,.232,-.12)
    } else if(style===2) {
      for(const p of plan.drums){
        const strong=p%8===0
        put(3,strong?'drum':'rim',strong?48:53,p,strong?3:1.9,
          (strong ? .41:.158)*(.87+.2*heat),strong?-.12:.3)
      }
      if(!within || plan.rest)put(3,'timpani',tone(low-7),0,6,.21,.09)
    } else if(style===1 && scene.feel!=='drone' && !reel && !sway) {
      for(const p of pulse.slice(0,3))put(3,'rim',44,p,3,.12,.32)
    }
  }
  return finish(lead,plan.role,motif)
  function finish(lead,role,theme){
    if((s.field?.edited||s.field?.cue) && !idle)colorParts(s.field,notes,n,start,unit,register,tone,put)
    // Use a single gesture per cue. The musical vector selects its timbre.
    if(!s.field?.off)for(const [at,e,v,d] of s.swells??[]){
      if(at<start||at>=start+16*unit)continue
      const lift=v>0, held=e<0
      const voice=held?'tremolo':lift?(d<0?'harp':'horn'):d>0?'deepDrum':'timpani'
      const midi=voice==='deepDrum'?43:tone(register+(held?4:lift?0:-7))
      for(let j=notes.length-1;j>=0;j--)if(notes[j].part===3&&Math.abs(notes[j].at-at)<170)notes.splice(j,1)
      notes.push({part:3,voice,midi,at,ms:held?1280:790,gain:held ? .133:.219,pan:.08,accent:true})
      if(lift&&at+2*unit<start+16*unit)notes.push({part:3,voice,midi:tone(register+4),
        at:at+Math.round(2*unit),ms:620,gain:.155,pan:.14,accent:true})
    }
    // The same percussion lane carries event accents. Never stack a fifth part.
    for(const [t,auto,p] of s.marks) if(!s.field?.off && p && t>start-170 && t<start+16*unit) {
      if(s.swells?.some(r=>Math.abs(r[0]-t)<170))continue
      const c=s.override?.style??auto
      for(let j=notes.length-1;j>=0;j--)if(notes[j].part===3&&Math.abs(notes[j].at-t)<170)notes.splice(j,1)
      // A cue just before the downbeat already supplied its accent.
      if(t<start)continue
      // Roll accents stay below the melody, even during a burst.
      const voice=c===2?'drum':scene===chamber?'pizz':accents[scene.feel]||'harp'
      // A pickup announces the returning band on the public cue. It never
      // anticipates an event or erases audio before it.
      if(reel && c===0 && style===1 && depth<.31 && t+3*unit<=start+16*unit){
        for(const [i,d] of [register-7,register-3].entries())
          notes.push({part:1,voice:'lute',midi:tone(d),at:t+i*2*unit,ms:Math.round(unit*2),
            gain:.129,pan:-.31})
      }
      const midi=voice==='drum'?(dramatic(scene)?36:46):voice==='rim'?49:tone(register+(accentDegree[voice]??4))
      notes.push({part:3,voice,midi,at:t,ms:c===2?1100:650,
        gain:(c===2 ? .34:.135)*p,pan:.17,accent:true})
    }
    for(let i=notes.length-1;i>=0;i--) {
      const x=notes[i]
      const q=Math.max(s.hush?quietDepth(s.hush,x.at):Number(!!s.quiet),quietDepth(personal,x.at))
      const weight=x.part===0?1-.35*q:x.part===1?1-q/.91:x.part===2?1-q/.57:1-q/.31
      if(weight<=.04) notes.splice(i,1)
      else if(q>0)x.gain*=weight
    }
    notes.sort((a,b)=>a.at-b.at)
    // Join only adjacent, different pitches of a single sustained voice.
    // Skip rests, repeated attacks, plucks, short calls and the combat layer.
    // Work inside the bar so a join never depends on the preceding client state.
    if(style===0 && color===0 && depth<.35 && legato.has(lead)){
      let prev
      for(const note of notes){
        if(note.part!==0 || note.voice!==lead)continue
        if(prev && note.midi!==prev.midi && prev.ms>=330 && note.ms>=330){
          const gap=note.at-prev.at-prev.ms
          if(gap>=-100 && gap<=35)
            prev.ms=note.at-prev.at+Math.min(legato.get(lead),Math.floor(note.ms*.24))
        }
        prev=note
      }
    }
    return {n,start,beat,color,style,root,motif:theme,role,notes,lead,depth,resting,
      mode,chord:chordName(tone,root),
      parts:new Set(notes.map(x=>x.part)).size}
  }
}

export function musicInfo(s,now,personal) {
  const a=composeBar(s,barAt(s,now),personal)
  const depth=Math.max(s.hush?quietDepth(s.hush,now):Number(!!s.quiet),quietDepth(personal,now))
  const mark=latest(s.marks,now)
  s=themed(s,a.n,mark[1],s.autoFast,mark[3])
  const [changed,auto,p]=latest(s.marks,now)
  const c=s.override?.style??auto
  const heat=!s.field?.off&&p>0&&now<changed+10000
  const env=palette(s)
  const field=moodState(s,now)
  return {...a,base:field.base,live:field.live,env:env.name,mood:s.override?.name&&s.override.name!=='Auto'?s.override.name:env.mood,tone:field.cue?['','Unease','Danger'][field.cue]:'',
    title:s.field?.active>1?activities[s.field.active]:['Exploration','Suspense','Combat'][c],calm:depth,
    intensity:field.live[0],valence:field.live[1],danger:field.live[2],tension:field.live[3],bpm:Math.round(60000/a.beat),heat}
}
