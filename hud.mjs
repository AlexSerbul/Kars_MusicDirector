import {locations,moodNames,moodState,activities} from './composer.mjs'
import {library} from './library.mjs'
import {current} from './score.mjs'

// Public, deliberately generic musical descriptions. No encounter metadata.
const profiles = new Map([
  [library.Town[0],['Downtime','Calm','Neutral',1,1]],
  [library.Suspense[0],['Suspense','Unease','Mystery',2,3]],
  [library.Battle[0],['Combat','Epic','Danger',4,5]]
])
const timestampHud=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0')
const row=(label,key)=>`<div><dt>${label}</dt><dd data-${key}></dd></div>`
export function hud(root,session) {
  const {player,canControl,conductor,clock}=session
  root.innerHTML=`<section class="md-card">
    <header class="playlist-header"><i class="fa-solid fa-music" aria-hidden="true"></i><strong>Music Director</strong><span data-state></span></header>
    <div class="md-now">
      <div class="md-title" data-track></div>
      <div class="md-pills"><span data-mood></span><span data-tone></span></div>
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
        <i class="md-cross"></i><i class="md-arrow" data-arrow></i><i class="md-dot" data-base></i><i class="md-dot" data-live></i>
      </div>
      <div class="md-axis"><span>Despair</span><span>1</span></div>
      <div class="md-axis md-xlabel"><span>1 · Still</span><span>Energy →</span><span>Frenzy · 20</span></div>
      <div class="md-key"><span>Auto</span><span>Playing</span><span data-event></span></div>
      <div class="md-offset"><span data-bias></span><button type="button" data-center title="Return to automatic energy and tone">Center</button></div>
      ${['danger','tension'].map(k=>`<label class="md-fader">
        <span>${k==='danger'?'Danger':'Tension'}</span><strong data-${k}></strong>
        <span class="md-range"><input type="range" min="-19" max="19" step="1" data-${k}-slider><b data-${k}-offset></b></span>
      </label>`).join('')}
      <div class="md-auto">
        <button type="button" data-react aria-pressed="true">Event response</button>
        <span data-choice aria-live="polite"></span>
      </div>
    </div>
    <details>
      <summary>Arrangement details</summary>
      <dl>
        ${row('Setting','scene')}${row('Lead','lead')}
        ${row('Rhythm layer','rhythm')}${row('Input','input')}${row('Blind activity','private')}
        ${row('Combat audio','cache')}${row('Sync','sync')}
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
  const note=q('choice')
  let drag=null, draft=null, sliding=false, origin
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
  function renderField(s,music,gm,running,d){
    const base=moodState(s,clock(),gm), actual=moodState(s,clock())
    const [cut,place,m,,,,,a=0]=base.row
    const pending=running&&music&&music.n<cut
    const legacy=running&&s.v!==3
    const locked=!gm||busy||legacy
    if(!gm){
      drag=draft=null
      sliding=false
    }
    const held=draft??base.offset, live=actual.live
    const automatic=actual.automatic
    const changing=draft&&!sliding
    const offset=changing?[held[0]-origin[0],held[1]-origin[1]]:base.offset
    const target=automatic.slice(0,2).map((v,i)=>clamp(v+offset[i]))
    const signed=v=>v>0?'+'+v:v<0?'−'+Math.abs(v):'0'
    put('bias','Offset   '+signed(offset[0])+' energy   '+signed(offset[1])+' tone')
    const arrow=q('arrow')
    const dx=(target[0]-automatic[0])*grid.clientWidth/20
    const dy=(automatic[1]-target[1])*grid.clientHeight/20
    mark(arrow,automatic)
    arrow.hidden=!dx&&!dy
    arrow.style.width=Math.hypot(dx,dy)+'px'
    arrow.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
    mark(q('base'),automatic)
    mark(q('live'),actual.position)
    grid.classList.toggle('md-linked',actual.position[0]===automatic[0]&&actual.position[1]===automatic[1])
    grid.classList.toggle('md-editable',!locked)
    grid.tabIndex=gm&&!legacy?0:-1
    grid.setAttribute('role',gm?'group':'img')
    grid.setAttribute('aria-label','Automatic energy '+automatic[0]+', tone '+automatic[1]+'. Playing '+live[0]+', '+live[1]+(gm?'. Arrow keys adjust the offset. Home clears it.':''))
    show('x',automatic[0],live[0])
    show('y',automatic[1],live[1])
    for(const [i,k] of ['danger','tension'].entries()){
      const field=faders[i], v=held[2+i], w=live[2+i]
      show(k,automatic[2+i],w)
      put(k+'-offset',signed(v))
      field.setAttribute('aria-valuetext',signed(v)+' offset, playing '+w)
      if(field.value!==String(v))field.value=v
      field.disabled=locked
    }
    put('event',actual.off?'Manual':actual.cue===2?'Combat':actual.cue===1?'Suspense':'At baseline')
    if(!gm){
      center.remove()
      reset.remove()
      react.remove()
      choices.remove()
    }else{
      if(!choices.parentElement)root.querySelector('.md-field').before(choices)
      if(!center.parentElement)root.querySelector('.md-offset').append(center)
      center.disabled=locked||!base.offset.slice(0,2).some(Boolean)
      if(!reset.parentElement)root.querySelector('.md-readout').append(reset)
      if(!react.parentElement)note.before(react)
      for(const [el,val] of [[location,place],[moodSelect,m],[activity,a]]){
        el.disabled=locked
        if(!busy&&el.value!==String(val))el.value=String(val)
      }
      reset.disabled=locked||!(m||base.offset.some(Boolean))
      react.disabled=locked
      react.setAttribute('aria-pressed',String(!base.off))
      react.textContent=base.off?'Events off':'Events on'
    }
    const hint=legacy?'Stop legacy playback first.':pending?'Changes on bar '+(cut+1):
      !gm?'Following the GM':base.off?'Manual only':!d.available?'Standalone':d.moments?'Rolls + combat + cues':d.extended?'Rolls + combat':'Public rolls'
    if(note.textContent!==hint)note.textContent=hint
  }

  for(const [field,labels] of [[location,locations],[moodSelect,moodNames],[activity,activities]]){
    labels.forEach((label,i)=>field.add(new Option(label,String(i))))
  }
  let busy=false, stopping=false, restart=false
  function update(){
    const p=player.status(), d=conductor.check(), gm=canControl()
    const s=current(p.state,clock()), running=!s.paused
    const music=p.music
    const profile=profiles.get(s.file)
    const [track,mood,tone]=profile || [running?'Table music':'Standing by','—','',0,0]
    const quiet=p.quiet
    const up=p.layer>.46
    put('track',music?.title??track)
    put('state',!p.enabled && !running?'Stopped':p.label)
    put('mood',music?.mood??(running ? mood : 'Idle'))
    put('tone',music?.tone??(running ? tone : ''))
    put('rhythm',music?music.bpm+' BPM · '+music.chord+' · '+music.mode:profile?(up?'Accented':'Resting')+' · '+Math.round(p.layer*100)+'%':'—')
    put('input',gm ? d.active ? (d.moments?'Rolls, combat and accents':d.extended?'Rolls + combat':'Public rolls') :
      d.available?'PF2ePlus ready':'Standalone' : 'Table mix')
    q('private').parentElement.hidden=!gm || !d.blind
    put('private',gm && d.blind ? d.privateInput?'Recent':d.active?'Listening':'Idle':'')
    q('scene').parentElement.hidden=!music
    q('lead').parentElement.hidden=!music
    q('rhythm').previousElementSibling.textContent=music?'Tempo & chord':'Rhythm layer'
    q('cache').previousElementSibling.textContent=music?'Instruments':'Combat audio'
    put('scene',music?.env??'')
    put('lead',music?(music.lead[0].toUpperCase()+music.lead.slice(1)).replace(/([a-z])([A-Z])/g,'$1 $2')+' · motif '+(music.motif+1):'')
    put('cache',p.warm)
    put('sync',p.skew===null || session.connection()!=='Table clock'?session.connection():Math.round(p.skew*1000)+' ms drift')
    put('clock',music?'Bar '+(music.n+1)+' · '+timestampHud(p.seconds):p.duration?timestampHud(p.seconds)+' / '+timestampHud(p.duration):'–:––')
    q('bar').style.width=(music?Math.max(0,Math.min(100,(clock()-music.start)/music.beat*25)):p.duration?100*p.seconds/p.duration:0)+'%'
    put('next',music?music.parts+(music.parts===1?' part':' parts')+(p.quiet?' · Quiet':''):s.next ? profiles.get(s.next)[0]+' in '+p.remaining+'s' :
      p.quiet?'Table quiet':profile?'2 layers':'')
    renderField(s,music,gm,running,d)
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
    put('hint',running&&!p.enabled?'Click anywhere in Foundry to unlock browser audio.':
      gm?(d.message || 'Table controls · Quiet eases toward a solo over 12 seconds.'):'Playback follows the active GM.')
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
  react.onclick=act(()=>session.choose('off',Number(react.getAttribute('aria-pressed')==='true')))
  const baseline=()=>moodState(player.status().state,clock(),true).offset.slice()
  const commit=(key,value)=>act(async()=>{
    try{await session.choose(key,value)}finally{draft=null}
  })()
  grid.onpointerdown=e=>{
    if(!canControl()||busy||sliding||e.button!==0||drag!==null||!grid.classList.contains('md-editable'))return
    origin=moodState(player.status().state,clock()).automatic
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
    void commit('vector',point(e).map((v,i)=>v-origin[i]))
  }
  grid.onlostpointercapture=grid.onpointercancel=e=>{
    if(e.pointerId!==drag)return
    drag=draft=null
    update()
  }
  grid.onkeydown=e=>{
    const move={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
    if(!(move||e.key==='Home')||!canControl()||busy||drag!==null)return
    e.preventDefault()
    e.stopPropagation()
    const {offset}=moodState(player.status().state,clock(),true)
    void commit('vector',move?offset.slice(0,2).map((v,i)=>Math.max(-19,Math.min(19,v+move[i]))):[0,0])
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

const mounted=new WeakMap()
export function mountPlaylist(element,session) {
  const list=element?.querySelector('.directory-list')
  if (!list || !session) return
  for (const e of element.querySelectorAll('.directory-header, .directory-list, .directory-footer'))
    e.classList.add('kmd-native')
  const host=list.parentElement
  const prev=mounted.get(host)
  if (prev?.root.isConnected && prev.root.nextElementSibling===list) return
  prev?.dispose()
  prev?.root.remove()
  const root=document.createElement('div')
  root.className='kmd-slot'
  list.before(root)
  mounted.set(host,{root,dispose:hud(root,session)})
}
