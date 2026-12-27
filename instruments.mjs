import {cuts,sampleFile} from './bank.mjs'

// One anonymous public sprite, decoded once at its native rate. The offline
// builder replaces the URL expression with the same bytes in the document.
const bankUrl=()=>new URL('./audio/'+sampleFile,import.meta.url)
let loading, samples
export function sampleState(){return samples?'Samples':loading?'Loading':'Synthesis'}
export function prepareSamples(){
  if(loading)return loading
  if(samples || typeof OfflineAudioContext==='undefined')return Promise.resolve(samples)
  loading=(async()=>{
    const url=bankUrl()
    let data
    if(typeof url==='string')data=Uint8Array.from(atob(url),c=>c.charCodeAt(0)).buffer
    else {
      const request=await fetch(url,{mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(60000)})
      if(!request.ok)throw Error('Sample bank unavailable')
      data=await request.arrayBuffer()
    }
    const decoder=new OfflineAudioContext(1,1,24000)
    const audio=await decoder.decodeAudioData(data)
    const table=new Map(),buffers=new Map()
    for(const [voice,root,at,size,i,j,gain] of cuts){
      if(at+size>audio.length || i<0 || j>size || (j&&i>=j))throw Error('Bad sample slice')
      // Roles that share a recording also share its decoded buffer.
      let buffer=buffers.get(at)
      if(!buffer){
        buffer=decoder.createBuffer(1,size,24000)
        buffer.copyToChannel(audio.getChannelData(0).subarray(at,at+size),0)
        buffers.set(at,buffer)
      }
      if(!table.has(voice))table.set(voice,[])
      table.get(voice).push({buffer,root,from:i/24000,to:j/24000,gain})
    }
    samples=table
    return samples
  })().catch(()=>null).finally(()=>{loading=null})
  return loading
}
const strokes={bow:430,clarinet:315,trumpet:310,horn:320}
export function recorded(x){
  return chooseRecording(x,samples?.get(x.voice))
}
export function chooseRecording(x,voices){
  if(!voices?.length)return null
  const limit=strokes[x.voice]
  if(limit){
    // A clean attack in the same register beats stretching a distant short take.
    const short=x.ms<=limit && voices.some(v=>!v.to && Math.abs(v.root-x.midi)<=3.5)
    const group=voices.filter(v=>!v.to===short)
    if(group.length)voices=group
  }
  const distance=Math.min(...voices.map(v=>Math.abs(v.root-x.midi)))
  const options=voices.filter(v=>Math.abs(v.root-x.midi)<distance+.8)
  // Local clock jitter must never select a different attack.
  const v=options[(Math.trunc(x.at/17)+x.midi)%options.length]
  return {...v,speed:2**((x.midi-v.root)/12)}
}
