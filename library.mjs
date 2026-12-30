// Music packs contain data only. Audio filenames are derived from numeric IDs.
export function parsePack(p){
 const check=(ok,what)=>{if(!ok)throw Error('Invalid library.json · '+what)}
 const label=x=>typeof x==='string'&&x.trim()&&x.length<=200
 const axes=x=>Array.isArray(x)&&x.length===4&&x.every(n=>Number.isInteger(n)&&n>=1&&n<=20)
 check(p?.schema===1&&label(p.title)&&label(p.id)&&label(p.version),'header')
 check(Array.isArray(p.tracks)&&p.tracks.length>=2,'two or more tracks required')
 const refs=x=>Array.isArray(x)&&x.every(n=>Number.isInteger(n)&&n>0&&n<=p.tracks.length)
 const blank=n=>Array.from({length:n},()=>[])
 p.places??=[];p.local??=blank(14);p.activities??=blank(7);p.accent??=blank(14);p.bands??={}
 check(Array.isArray(p.places)&&p.places.every(r=>Array.isArray(r)&&label(r[0])&&Number.isInteger(r[1])&&r[1]>0&&r[1]<14&&axes(r[2])&&label(r[3])&&refs(r[4])),'locations')
 for(const [list,n] of [[p.local,14],[p.activities,7],[p.accent,14]])check(Array.isArray(list)&&list.length===n&&list.every(refs),'selection rules')
 check(Object.values(p.bands).every(refs)&&refs(p.darkFinale??[]),'encounter tiers')
 p.tracks.forEach((t,k)=>{
  const name='track '+(k+1)
  check(t?.id===k+1&&label(t.title)&&axes(t.axes)&&Number.isFinite(t.duration),name)
  t.first??=0;t.last??=t.duration;t.gain??=0;t.tags??=[];t.scenes??=[]
  check(Number.isFinite(t.first)&&t.first>=0&&Number.isFinite(t.last)&&t.last<=t.duration&&t.last-t.first>=45&&Number.isFinite(t.gain)&&Math.abs(t.gain)<=30,name+' timing or gain')
  for(const a of [t.tags,t.scenes])check(Array.isArray(a)&&a.every(label),name+' tags')
  if(p.analysis){
   const m=p.analysis.library?.[t.id],l=p.analysis.levels?.[t.id]
   check(m?.size>0&&m.chunk>=44100&&Array.isArray(m.stats)&&Array.isArray(l?.c)&&Array.isArray(l.e)&&Array.isArray(t.exits)&&t.sections?.length,name+' analysis')
   const count=Math.ceil(m.size/m.chunk)
   check(count<=10000,name+' chunk count')
   for(let i=0;i<count;i++){
    const v=p.analysis.chunks?.[t.id+'-'+i]
    check(Number.isFinite(v?.[0])&&Array.isArray(v[1])&&v[1].length===6,name+' stem index')
   }
  }
 })
 return p
}
export async function loadPack(folder,signal){
 const path=decodeURIComponent(folder.trim().replace(/\/+$/,''))
 if(!path||/[\\:#?%\x00-\x1f]/.test(path)||path.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('Choose a folder inside Foundry User Data.')
 const base=new URL(foundry.utils.getRoute(path.split('/').map(encodeURIComponent).join('/')+'/'),location.origin)
 if(base.origin!==location.origin)throw Error('Choose a local Foundry folder.')
 if(!base.pathname.endsWith('/'))base.pathname+='/'
 const response=await fetch(new URL('library.json',base),{mode:'same-origin',redirect:'error',cache:'no-store',signal})
 if(!response.ok)throw Error('Cannot open library.json. Choose the pack folder containing that file.')
 const pack=parsePack(await response.json())
 return {pack,base,stamp:JSON.stringify([path,pack.id,pack.version])}
}
