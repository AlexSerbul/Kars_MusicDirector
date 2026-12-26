// v3 public score. Integer milliseconds, four beats per bar. Only the GM
// chooses a seed. Any listener can address a bar without replaying history.
const scenes=[
  {name:'Riverside',mood:'Warmth',beat:680,lead:['pipe','harp','pipe','strings']},
  {name:'Moonwood',mood:'Wonder',beat:760,lead:['harp','pipe','chime','strings']},
  {name:'High pass',mood:'Resolve',beat:640,lead:['horn','strings','pipe','horn']}
]
const palette=s=>scenes[s.seed%scenes.length]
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
export function musicValid(s) {
  if(s?.v!==3 || Object.keys(s).length!==6+Number(s.quiet===true)+Number(s.hush!==undefined)+2*Number(s.paused===true) || !whole(s.seq) ||
    !whole(s.at) || !whole(s.seed,0xffffffff)) return false
  if(s.paused===true && !whole(s.stopAt))return false
  if(s.hush!==undefined && (!Array.isArray(s.hush)||s.hush.length!==3||!whole(s.hush[0])||
    !Number.isFinite(s.hush[1])||s.hush[1]<0||s.hush[1]>1||s.hush[2]!==Number(!!s.quiet)))return false
  return ordered(s.grid,16,([bar,t,color,beat,...extra],i)=>{
    if(extra.length || !whole(t) || !whole(color,2)||![480,520,580,640,680,760].includes(beat)) return false
    if(!i) return t>=s.at && (bar ? t>s.at : t===s.at)
    const [prev,start,,ms]=s.grid[i-1]
    return t===start+(bar-prev)*4*ms
  }) && ordered(s.marks,32,([t,color,p,...extra])=>!extra.length && t>=s.at &&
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
export function beginMusic(old,now,seed=Math.floor(Math.random()*4294967296)) {
  if(old.v===3 && old.paused && old.stopAt>now) {
    const {paused,stopAt,...continueScore}=old
    return {...continueScore,seq:old.seq+1}
  }
  const at=Math.round(now+1000)
  return {v:3,seq:old.seq+1,at,seed,grid:[[0,at,0,palette({seed}).beat]],marks:[[at,0,0]]}
}
function trimRows(rows,column,before) {
  const i=rows.findLastIndex(x=>x[column]<=before)
  return rows.slice(Math.max(0,i))
}
export function shapeMusic(s,now,color,power,fast=false) {
  if(!musicValid(s)||!whole(color,2)||!Number.isFinite(power)||power<0||power>1) throw Error('Invalid score')
  // New rhythm and instrumentation can react quickly. Melody, harmony and
  // tempo may only change at a downbeat beyond the committed ten seconds.
  const previous=s.marks.at(-1)[1]
  const at=Math.max(s.at,Math.round(now+(color!==previous ? 500 : 1500)))
  const marks=trimRows(s.marks.filter(row=>row[0]<at),0,now-9000).slice(-31)
  marks.push([at,color,power])
  const bar=anchor(s,barAt(s,now+10000))
  const cut=bar.n+(bar.start<now+10000?1:0)
  const grid=trimRows(s.grid.filter(r=>r[0]<cut),1,now-9000)
  const [i,t,c,b]=grid.at(-1)
  const beat=color===2 ? (fast?480:520) : color===1 ? 580 : palette(s).beat
  if(c!==color || b!==beat) grid.push([cut,t+(cut-i)*4*b,color,beat])
  return {...s,seq:s.seq+1,grid,marks}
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
const steps=[0,2,4,5,7,9,11]
const pitch=(d,key)=>60+key+12*Math.floor(d/7)+steps[mod7(d)]
// All roots and shapes are scale degrees. Related modes share the same
// seven notes, so even an interrupted cadence admits the new accompaniment.
const paths=[
  [[0,4,5,3,1,0,4,0],[0,2,3,4,5,1,4,0],[5,3,0,4,1,3,4,0]],
  [[3,0,1,5,3,2,0,3],[3,4,0,2,5,1,0,3],[0,3,2,5,1,4,0,3]],
  [[1,0,3,1,5,4,0,1],[1,5,3,0,4,3,0,1],[5,0,1,3,1,4,0,1]],
  [[5,2,3,1,5,3,2,5],[1,5,2,3,1,0,2,5],[5,3,1,2,5,1,3,2]],
  [[1,3,0,1,5,3,4,1],[5,3,0,4,1,3,2,5],[1,0,5,3,1,4,0,1]]
]
const shapes=[
  [0,2,4,5,4,2],[4,3,2,0,-1,0],[2,4,7,6,4,5],[0,-1,0,4,2,1],
  [4,7,6,4,2,4],[2,1,0,-1,0,2],[0,4,2,1,2,4],[2,0,4,5,7,6]
]
// Entry positions in sixteenths. The second half of each four-bar phrase
// answers the first. The strongest beats resolve into the local triad.
const rhythms=[
  [[0,6,8,12],[0,4,7,8,14],[0,8,12],[2,4,10,12,14],[0,3,6,8,12],[0,10]],
  [[0,7,12],[0,10],[2,6,8,14],[0,6,11,14],[0,8],[0,3,12]],
  [[0,3,6,8,10,12],[0,4,6,8,14],[0,2,6,8,11,14],[0,6,8,10,12],[0,3,4,8,12,14],[0,4,8,11,14]]
]
const broken=[[0,4,7,9,7,4],[0,7,4,9,4,7],[0,2,4,7,9,11],[0,4,9,7,4,2],[0,7,9,4,7,11]]
const drums=[[0,3,6,8,12,14],[0,4,7,10,12,15],[0,2,6,8,11,14],[0,5,8,10,12,13,15]]
const chords=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B']
function harmony(s,n,color) {
  const family=color?color+2:s.seed%3
  const cycle=Math.floor(n/8)
  const variant=(draw(s.seed,Math.floor(cycle/3),19)+cycle)%3
  return paths[family][variant][n%8]
}
const nearest=(d,root)=>[0,2,4,7,9,11,14,16,18,-3,-5,-7].map(v=>root+v)
  .reduce((a,b)=>Math.abs(b-d)<Math.abs(a-d)?b:a)
export function composeBar(s,n,personal) {
  const {start,beat,color}=anchor(s,n)
  const depth=Math.max(s.hush?quietDepth(s.hush,start):Number(!!s.quiet),quietDepth(personal,start))
  const seed=s.seed, scene=palette(s)
  const [changed,style,power]=latest(s.marks,start)
  const heat=power*Math.max(0,Math.min(1,(changed+12000-start)/8000))
  const idle=depth>=.91 || (style===0 && start-changed>=600000)
  const root=harmony(s,n,color)
  const key=[-2,0,2,5][(seed>>>5)%4]
  const tone=d=>pitch(d,key)
  const notes=[]
  const unit=beat/4
  const dice=k=>draw(seed,n,k)
  function put(part,voice,midi,pos,len,gain,pan) {
    const salt=part*401+pos*12+midi
    const lag=pos===0?0:dice(salt)%12
    notes.push({part,voice,midi,at:start+unit*pos+lag,ms:Math.max(55,Math.round(len*unit)-lag),
      gain:gain*(.91+dice(salt+1)%17/100),pan})
  }
  const phrase=Math.floor(n/4), within=n%4
  const motif=(draw(seed,Math.floor(phrase/4),47)+(phrase%4===2?3:0))%shapes.length
  const turn=(motif+(within%2===1?1:0))%shapes.length
  const shape=shapes[turn]
  const response=within>=2
  const pattern=pick(rhythms[color],draw(seed,phrase,within%2+1)+(response?2:0))
  const closing=within===3
  const full=closing ? (n%8===7?[0,6]:[0,4,8,11]) : pattern
  // Preserve the contour's arrival points while dropping passing notes.
  const hits=depth>=.88 ? (n%2?[0]:[0,8]) :
    depth>=.55 ? [0,8] : depth>=.22 ? full.filter((_,i)=>i%2===0) : full
  const register=root>3?root-7:root
  const lead=depth>=.63?(scene.name==='Moonwood'?'pipe':'strings'):style===2?pick(['horn','strings','horn'],phrase+seed%7):
    style===1?pick(['chime','strings','pipe'],phrase+seed%5):pick(scene.lead,phrase+seed%4)
  const cadence=register+7
  const lift=phrase%4===3?-2:0
  // Shape the line inside a singable range. Variations use diatonic
  // neighbours between chord tones, with room to breathe at cadences.
  const home=nearest(7+lift,register)
  let lastNote
  hits.forEach((p,j)=>{
    const index=(Math.max(0,full.findLastIndex(slot=>slot<=p))+(response?1:0))%shape.length
    let d=home+shape[index]-shape[0]
    if(lastNote!==undefined && Math.abs(d-lastNote)>3)d=lastNote+Math.sign(d-lastNote)*3
    d=Math.max(3,Math.min(12,d))
    if(j===0||p%4===0||j===hits.length-1)d=nearest(d,register)
    if(closing&&j===hits.length-1)d=cadence
    if(d===lastNote && !closing)d=nearest(d+(d>8 || shape[index]<shape[0]?-2:2),register)
    lastNote=d
    const gap=(hits[j+1]??16)-p
    const span=gap*(depth>=.55 ? .96 : closing&&j===hits.length-1 ? .76:1.02)
    put(0,lead,tone(d)-(lead==='horn'?12:0),p,span,(style===2 ? .34:.245)*(p%8 ? .86:1),.12)
    if(depth<.18 && style===2 && p%8===0)put(0,'horn',tone(d)-12-(lead==='horn'?12:0),p,span,.16,-.12)
  })
  if(!idle) {
    const low=root>=4?root-7:root
    if(depth>=.35) {
      put(1,'strings',tone(low-7),0,15.8,.21,-.25)
      if(depth<.63)put(1,'strings',tone(low-3),0,15.8,.13,.2)
    } else if(style===2) {
      const steps=pick([[0,3,6,8,10,12,14],[0,2,4,7,8,11,12,14],[0,4,6,8,12,15],
        [0,2,4,6,8,10,12,14],[0,4,6,12,14]],dice(7))
      const figure=pick([[0,0,4,0,2,4,0,4],[0,4,0,4,7,4,2,4],[0,2,4,0,0,4,0,2]],dice(17))
      steps.forEach((p,j)=>put(1,'bow',tone(low-7+figure[j]),p,p%4?1.7:2.2,p%4 ? .21:.30,-.26))
    } else if(style===1||n%8===7||(!heat&&n%8===3)) {
      for(const k of [0,4]) put(1,'strings',tone(low-7+k),0,15.7,.18,-.31+k*.13)
    } else {
      const fig=pick(broken,dice(11))
      const slots=pick([[0,3,6,8,12,14],[0,4,6,10,12],[0,2,5,8,11,14],[0,4,8,10,14]],dice(12))
      slots.forEach((p,j)=>put(1,lead==='harp'?'lute':'harp',tone(low-7+fig[j]),p,6,j===0 ? .34:.22,-.32))
    }
    if(style || heat>.1 || (n%16>=8 && n%16<=13)) {
      const bass=low-14+(low<-2?7:0)
      put(2,style===2?'strings':'bow',tone(bass),0,style===2?7.6:12,.3,-.06)
      if(style===2||heat>.55)put(2,'bow',tone(bass+(n%2?4:0)),8,7,.27,.04)
    }
    if(style===2) {
      const rhythm=pick(drums,dice(8))
      rhythm.forEach((p,j)=>put(3,p%8===0?'drum':j%2?'rim':'drum',p%8===0?48:53,p,p%8?3.2:5.8,
        (p%8===0 ? .57:.24)*(.82+.2*heat),j%2 ? .3:-.12))
    } else if(style===1) {
      for(const p of pick([[0,7],[0,3,10],[2,11],[0,12,14]],dice(26)))put(3,'rim',44,p,3,.12,.32)
    }
  }
  // The same percussion lane carries event accents. Never stack a fifth part.
  for(const [t,c,p] of s.marks) if(p && t>=start && t<start+16*unit) {
    for(let j=notes.length-1;j>=0;j--)if(notes[j].part===3&&Math.abs(notes[j].at-t)<170)notes.splice(j,1)
    notes.push({part:3,voice:c===2?'drum':'chime',midi:c===2?46:tone(root+7),at:t,
      ms:c===2?1100:1450,gain:(c===2 ? .57:.21)*p,pan:.17,accent:true})
  }
  for(let i=notes.length-1;i>=0;i--) {
    const x=notes[i]
    const q=Math.max(s.hush?quietDepth(s.hush,x.at):Number(!!s.quiet),quietDepth(personal,x.at))
    const weight=x.part===0?1-.35*q:x.part===1?1-q/.91:x.part===2?1-q/.57:1-q/.31
    if(weight<=.04) notes.splice(i,1)
    else if(q>0)x.gain*=weight
  }
  notes.sort((a,b)=>a.at-b.at)
  return {n,start,beat,color,style,root,motif,notes,lead,depth,
    chord:chords[tone(root)%12]+([1,2,5].includes(root)?'m':''),
    parts:new Set(notes.map(x=>x.part)).size}
}

export function musicInfo(s,now,personal) {
  const a=composeBar(s,barAt(s,now),personal)
  const depth=Math.max(s.hush?quietDepth(s.hush,now):Number(!!s.quiet),quietDepth(personal,now))
  const [changed,c,p]=latest(s.marks,now)
  const heat=p>0&&now<changed+10000
  const env=palette(s)
  return {...a,env:env.name,mood:env.mood,tone:['Calm','Unease','Danger'][c],
    title:['Exploration','Suspense','Combat'][c],calm:depth,
    intensity:1+Math.round((Math.min(5,[1,2,4][c]+Number(heat))-1)*(1-depth)),
    tension:[1,3,5][c],bpm:Math.round(60000/a.beat),heat}
}
