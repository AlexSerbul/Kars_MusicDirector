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
  let busy=false
  function update(){
    const p=player.status(), d=conductor.check(), gm=canControl()
    const s=current(p.state,clock()), running=!s.paused
    const music=p.music
    const profile=profiles.get(s.file)
    const [track,mood,tone,energy,tension]=profile || [running?'Table music':'Standing by','—','',0,0]
    const quiet=gm?p.quiet:player.localQuiet()
    const up=p.layer>.46
    put('track',music?.title??track)
    put('state',!p.enabled && !running?'Stopped':p.label)
    put('mood',music?.mood??(running ? mood : 'Idle'))
    put('tone',music?.tone??(running ? tone : ''))
    put('energy',music?music.intensity+' / 5':energy?Math.min(5,energy+(up?1:0))+' / 5':'—')
    put('tension',music?music.tension+' / 5':tension?tension+' / 5':'—')
    put('rhythm',music?music.bpm+' BPM · '+music.chord:profile?(up?'Accented':'Resting')+' · '+Math.round(p.layer*100)+'%':'—')
    put('input',gm ? d.active ? (d.extended?'Rolls + combat':'Public rolls') :
      d.available?'PF2ePlus ready':'Standalone' : 'Table mix')
    q('private').parentElement.hidden=!gm || !d.blind
    put('private',gm && d.blind ? d.privateInput?'Recent':d.active?'Listening':'Idle':'')
    q('scene').parentElement.hidden=!music
    q('lead').parentElement.hidden=!music
    q('rhythm').previousElementSibling.textContent=music?'Tempo & chord':'Rhythm layer'
    q('cache').previousElementSibling.textContent=music?'Instruments':'Combat audio'
    put('scene',music?.env??'')
    put('lead',music?music.lead[0].toUpperCase()+music.lead.slice(1)+' · motif '+(music.motif+1):'')
    put('cache',p.warm)
    put('sync',p.skew===null || session.connection()!=='Table clock'?session.connection():Math.round(p.skew*1000)+' ms drift')
    put('clock',music?'Bar '+(music.n+1)+' · '+timestampHud(p.seconds):p.duration?timestampHud(p.seconds)+' / '+timestampHud(p.duration):'–:––')
    q('bar').style.width=(music?Math.max(0,Math.min(100,(clock()-music.start)/music.beat*25)):p.duration?100*p.seconds/p.duration:0)+'%'
    put('next',music?music.parts+(music.parts===1?' part':' parts')+(p.quiet?' · Quiet':''):s.next ? profiles.get(s.next)[0]+' in '+p.remaining+'s' :
      p.quiet?'Table quiet':profile?'2 layers':'')
    const stop=p.enabled && (gm?running:true)
    put('run',stop?'Stop':'Start')
    q('run').disabled=busy
    q('quiet').disabled=busy || (gm && (!running || s.v===1))
    q('quiet').setAttribute('aria-pressed',String(quiet))
    put('hint',d.message || (gm?
      (p.enabled?'Table controls · Quiet eases toward a solo over 12 seconds.':'Start enables audio for this browser and the table.') :
      'Local controls · Quiet eases toward a solo over 12 seconds.'))
  }
  const act=fn=>async()=>{
    if (busy) return
    busy=true
    put('error','')
    update()
    try { await fn() }
    catch { put('error','Could not change playback. Check the connection and try again.') }
    finally {busy=false;update()}
  }
  q('run').onclick=act(async()=>{
    const p=player.status(), gm=canControl()
    const running=!p.state.paused
    if(p.enabled && gm && running) return session.publish('stop')
    if(p.enabled && !gm) return player.disable()
    if (p.muted) {player.preferences(p.volume,false);session.save(p.volume,false)}
    await player.enable()
    player.retry(false)
    if(gm && canControl() && (!running || !conductor.check().active))
      await conductor.start(running && [2,3].includes(p.state.v))
  })
  q('quiet').onclick=act(()=>canControl() ? session.publish('quiet') : player.setQuiet(!player.localQuiet()))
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
