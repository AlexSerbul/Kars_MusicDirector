import {parsePack,loadPack} from './library.mjs'

const permitted=g=>g.user?.isGM===true&&g.user.isActiveGM===true&&g.socket.connected===true
const check=g=>{if(!permitted(g))throw Error('Only the connected active GM can upload a library.')}
const size=n=>(n/1e6).toFixed(1)+' MB'
let busy=false

// The local picker is deliberately restricted to numbered music files referenced by this pack.
export async function prepare(files,layers){
 const byPath=new Map()
 for(const file of files){
  const path=file.webkitRelativePath.split('/').slice(1).join('/')
  if(byPath.has(path))throw Error('Duplicate file in this folder.')
  byPath.set(path,file)
 }
 const index=byPath.get('library.json')
 if(!index||index.size>32000000)throw Error('Choose the prepared folder that contains library.json, Tracks and optional Stems.')
 const pack=parsePack(JSON.parse(await index.text()))
 if(!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(pack.id)||!/^\d+(?:\.\d+){0,3}$/.test(pack.version))throw Error('Use a short library ID and numeric version.')
 if(!layers)delete pack.analysis
 const parts=[],add=(folder,name)=>{
  const f=byPath.get(folder+'/'+name)
  if(!f?.size||f.name!==name)throw Error('Missing or empty '+folder+'/'+name)
  parts.push({folder,file:f})
 }
 for(const t of pack.tracks)add('Tracks',t.id+'.mp3')
 if(pack.analysis)for(const [key,[,mask]] of Object.entries(pack.analysis.chunks)){
  if(!/^[1-9]\d*-\d+$/.test(key)||!Array.isArray(mask)||mask.length!==6)throw Error('Invalid stem file index.')
  mask.forEach((use,i)=>{if(use)add('Stems',key+'-'+i+'.flac')})
 }
 const manifest=new File([JSON.stringify(pack)],'library.json',{type:'application/json'})
 const dest='music-director/'+pack.id+'-'+pack.version+(pack.analysis?'-layers':'-tracks')
 return {dest,parts,manifest,pack,bytes:parts.reduce((a,b)=>a+b.file.size,manifest.size)}
}

export async function transfer(job,g,picker,signal,progress){
 const {dest,parts,manifest}=job
 const guard=()=>{check(g);signal.throwIfAborted()}
 guard()
 const known=new Map()
 for(const path of ['music-director',dest,...new Set(parts.map(x=>dest+'/'+x.folder))]){
  guard()
  const parent=path.split('/').slice(0,-1).join('/')
  const listing=await picker.browse('data',parent)
  guard()
  if(!listing.dirs.some(d=>d.replace(/\/$/,'')===path))await picker.createDirectory('data',path)
  const dir=await picker.browse('data',path)
  known.set(path,new Set(dir.files.map(f=>f.split('/').pop())))
 }
 let done=0,total=parts.length+1,fail
 async function put(path,file){
  guard()
  const target=path+'/'+file.name
  if(known.get(path).has(file.name)){
   const url=foundry.utils.getRoute(target)
   const res=await fetch(url,{method:file===manifest?'GET':'HEAD',cache:'no-store',signal,mode:'same-origin'})
   if(!res.ok||(file===manifest?(await res.text())!==(await file.text()):Number(res.headers.get('content-length'))!==file.size))
    throw Error('Existing file differs or cannot be verified. Check '+target+' or increase the library version.')
  }else{
   guard()
   const result=await picker.upload('data',path,file,{}, {notify:false})
   if(!result?.path||!result.path.endsWith('/'+file.name))throw Error('Upload failed for '+target+'. Check permissions and upload size limits.')
  }
  progress(++done,total)
 }
 let cursor=0
 async function worker(){
  while(!fail&&cursor<parts.length){
   const {folder,file}=parts[cursor++]
   try{await put(dest+'/'+folder,file)}catch(e){fail=e}
  }
 }
 await Promise.all([worker(),worker(),worker()])
 if(fail)throw fail
 guard()
 await put(dest,manifest)
 guard()
 const loaded=await loadPack(dest,signal)
 if(loaded.pack.id!==job.pack.id||loaded.pack.version!==job.pack.version)throw Error('Server returned a different library.')
 guard()
 return dest
}

export function registerUpload(id){
 class Upload extends foundry.applications.api.ApplicationV2{
  static DEFAULT_OPTIONS={id:'kmd-library-upload',window:{title:'Upload Music Folder'},position:{width:480}}
  async _renderHTML(){
   const ui=document.createElement('div')
   ui.style.cssText='padding:12px;display:grid;gap:10px'
   ui.innerHTML='<p>Select the prepared folder on this computer. Only indexed audio and library.json will be uploaded to Foundry User Data. Connected users can access these files.</p><input type="file" webkitdirectory multiple aria-label="Local music folder"><label><input type="checkbox" checked> Include separated instrument layers</label><div role="status">Choose a folder to see the size and destination.</div><progress style="width:100%" value="0" max="1"></progress><button type="button" disabled>Upload and select</button><button type="button" disabled>Cancel upload</button>'
   const [source,layers]=ui.querySelectorAll('input'),[start,cancel]=ui.querySelectorAll('button')
   const status=ui.querySelector('[role=status]'),bar=ui.querySelector('progress')
   let job,revision=0
   source.onchange=layers.onchange=async()=>{
    const rev=++revision
    start.disabled=true;bar.value=0
    try{
     check(game)
     const data=await prepare(source.files,layers.checked)
     if(rev!==revision)return
     job=data
     status.textContent=job.pack.title+' · '+job.pack.tracks.length+' tracks · '+size(job.bytes)+' → Data/'+job.dest+'. Completing the upload switches the table to this library.'
     start.disabled=false
    }catch(e){if(rev===revision)status.textContent=e.message}
   }
   cancel.onclick=()=>this.controller?.abort()
   start.onclick=async()=>{
    if(busy||!job)return
    busy=true;source.disabled=layers.disabled=start.disabled=true;cancel.disabled=false
    const controller=this.controller=new AbortController()
    try{
     const picker=CONFIG.ux.FilePicker
     status.textContent='Checking destination…'
     const path=await transfer(job,game,picker,controller.signal,(n,total)=>{
      bar.max=total;bar.value=n;status.textContent='Uploaded or verified '+n+' of '+total+' files'
     })
     check(game)
     await game.settings.set(id,'library',path)
     for(const el of document.getElementsByName(id+'.library'))el.value=path
     status.textContent='Library selected. Open Playlists → Music Director and press Start.'
    }catch(e){
     status.textContent=(controller.signal.aborted?'Canceled.':e.message)+' Reselect the same folder to resume.'
    }finally{
     busy=false;this.controller=null;source.disabled=layers.disabled=start.disabled=false;cancel.disabled=true
    }
   }
   return ui
  }
  _replaceHTML(result,content){content.replaceChildren(result)}
  async close(options){this.controller?.abort();return super.close(options)}
 }
 game.settings.registerMenu(id,'upload',{name:'Local music folder',label:'Upload Music Folder',hint:'Transfer a prepared folder from this computer to Foundry and select it for the table.',icon:'fas fa-folder-open',type:Upload,restricted:true})
}
