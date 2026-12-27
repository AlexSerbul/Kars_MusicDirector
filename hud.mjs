import {locations,moodNames,selectedThemes} from './composer.mjs'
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
    <header><strong>Music Director</strong><span data-state></span></header>
    <div class="md-now">
      <div class="md-caption">Current arrangement</div>
      <div class="md-title" data-track></div>
      <div class="md-pills"><span data-mood></span><span data-tone></span></div>
      <div class="md-rail"><div data-bar></div></div>
      <div class="md-between"><span data-clock></span><span data-next></span></div>
    </div>
    <div class="md-themes">
      <label>Location<select data-location></select></label>
      <label>Mood<select data-theme></select></label>
      <span data-choice aria-live="polite"></span>
    </div>
    <dl>
      ${row('Setting','scene')}${row('Lead','lead')}
      ${row('Intensity','energy')}${row('Tension','tension')}
      ${row('Rhythm layer','rhythm')}${row('Input','input')}${row('Blind activity','private')}
      ${row('Combat audio','cache')}${row('Sync','sync')}
    </dl>
    <div class="md-controls">
      <button type="button" data-run></button>
      <button type="button" data-quiet aria-pressed="false">Quiet</button>
    </div>
    <small data-hint></small><span data-error role="alert"></span>
  </section>`
  const q=k=>root.querySelector('[data-'+k+']')
  const put=(k,value)=>{const e=q(k);if(e.textContent!==value)e.textContent=value}
  const controls=root.querySelector('.md-controls')
  const run=q('run'), quietButton=q('quiet')
  const choices=root.querySelector('.md-themes'), location=q('location'), moodSelect=q('theme')
  const note=q('choice')
  for(const [field,labels] of [[location,locations],[moodSelect,moodNames]]){
    labels.forEach((label,i)=>field.add(new Option(label,String(i))))
  }
  let busy=false
  function update(){
    const p=player.status(), d=conductor.check(), gm=canControl()
    const s=current(p.state,clock()), running=!s.paused
    const music=p.music
    const profile=profiles.get(s.file)
    const [track,mood,tone,energy,tension]=profile || [running?'Table music':'Standing by','—','',0,0]
    const quiet=p.quiet
    const up=p.layer>.46
    put('track',music?.title??track)
    put('state',!p.enabled && !running?'Stopped':p.label)
    put('mood',music?.mood??(running ? mood : 'Idle'))
    put('tone',music?.tone??(running ? tone : ''))
    put('energy',music?music.intensity+' / 5':energy?Math.min(5,energy+(up?1:0))+' / 5':'—')
    put('tension',music?music.tension+' / 5':tension?tension+' / 5':'—')
    put('rhythm',music?music.bpm+' BPM · '+music.chord+' · '+music.mode:profile?(up?'Accented':'Resting')+' · '+Math.round(p.layer*100)+'%':'—')
    put('input',gm ? d.active ? (d.extended?'Rolls + combat':'Public rolls') :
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
    if(!gm && choices.parentElement)choices.remove()
    if(gm && !choices.parentElement)root.querySelector('dl').before(choices)
    if(gm){
      const [cut,place,m]=selectedThemes(s)
      const legacy=running&&s.v!==3
      location.disabled=moodSelect.disabled=busy||legacy
      if(!busy){
        if(location.value!==String(place))location.value=String(place)
        if(moodSelect.value!==String(m))moodSelect.value=String(m)
      }
      const hint=legacy?'Stop playback to select themes.':
        running&&music&&music.n<cut?'Changes on bar '+(cut+1):
        m?'Mood held · Select Auto to follow events.':'Auto follows the score and public events.'
      if(note.textContent!==hint)note.textContent=hint
    }
    if(gm && !controls.parentElement)root.querySelector('[data-hint]').before(controls)
    if(!gm && controls.parentElement)controls.remove()
    run.textContent=running?'Stop':'Start'
    run.disabled=!gm||busy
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
  run.onclick=act(async()=>{
    const p=player.status()
    if(!p.state.paused)return session.publish('stop')
    if(p.muted){player.preferences(p.volume,false);session.save(p.volume,false)}
    await player.enable()
    if(!canControl())return
    player.retry(false)
    await conductor.start()
  })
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
