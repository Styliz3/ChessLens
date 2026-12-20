'use strict';
(()=>{
const el=id=>document.getElementById(id);
const platform=el('platform'),key=el('key'),go=el('go'),info=el('status'),save=el('save'),bar=el('progress');
const base='vault/1059/',enc=new TextEncoder();
const help={android:'113 MB · Android 10+ · ARM64. Installs separately. Export your settings first.',pc:'Engine fix 1 · Extract the ZIP. In Chrome or Edge, choose Load unpacked and select “ChessLens Pro - LOAD THIS FOLDER”. If you’re already inside it, click Select Folder even if it looks empty. Leave Source.zip closed.',ios:'Engine fix 1 · Unzip in Files and move ChessLens-Pro.user.js into your Userscripts folder.'};
let blobURL;
function clear(){if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null;save.hidden=true;save.removeAttribute('href');info.textContent='';bar.hidden=true}
platform.onchange=()=>{clear();el('help').textContent=help[platform.value]};platform.onchange();
async function read(path,json=false){
 const response=await fetch(base+path,{credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Missing file');
 return json?response.json():new Uint8Array(await response.arrayBuffer())
}
async function unwrap(value,table){
 const digest=tag=>crypto.subtle.digest('SHA-256',enc.encode('ChessLens/1.0.5.9/'+tag+'/'+value));
 const id=Array.from(new Uint8Array(await digest('id')),b=>b.toString(16).padStart(2,'0')).join('');
 if(!Object.hasOwn(table,id))return null;
 const buf=Uint8Array.from(atob(table[id]),c=>c.charCodeAt(0));
 const wrapping=await crypto.subtle.importKey('raw',await digest('wrap'),'AES-GCM',false,['unwrapKey']);
 return crypto.subtle.unwrapKey('raw',buf.subarray(12),wrapping,{name:'AES-GCM',iv:buf.subarray(0,12),additionalData:enc.encode(id)},'AES-GCM',false,['decrypt'])
}
// Repackage the authenticated PC ZIP locally. Preserve compressed file data.
// ChessLens engine recovery, revision 1. GPL-3.0-only
function repairLens(s){
 if(s.includes('function lensRetry('))return s;
 const a=s.indexOf('function analyze(){'),b=s.indexOf(' w.onmessage=({data:s})=>{',a);
 if(a<0||b<0)throw Error('Unsupported Lens build');
 const hint=`function lensFallback(id){
 if(!current(id)||find()!==board){clear();return}
 if(auto.checked)return stopAuto('Engine unavailable. Auto Play paused. Tap Rescan to retry.');
 if(typeof localHint==='function')return localHint(id);
 const moves=game.moves({verbose:true}),price={p:100,n:320,b:330,r:500,q:900,k:0};
 const gain=m=>(price[m.captured]||0)+(m.promotion?price[m.promotion]-100:0);
 let best,score=-Infinity;
 for(const m of moves){
  const next=new Chess(m.after),reply=next._moves({legal:true});
  const v=reply.length?gain(m)-reply.reduce((x,r)=>Math.max(x,gain(r)),0)+(next.inCheck()?10:0):next.inCheck()?100000:0;
  if(v>score){score=v;best=m}
 }
 if(!best||!current(id))return stopAuto('Board changed. Tap Rescan.');
 results=[best];draw();$('lines').textContent=best.san;
 status('Basic hint · Stockfish did not start. Tap Rescan to retry.','#efbb70')
}
function analyze(){lensRetry(false)}
function lensRetry(retry){
 const requested=(cfg.gambit||cfg.whiteBook||cfg.blackBook)&&Number(game.fen().split(' ')[5])<=10?6:3,id=generation,lines=new Map(),elo=cfg.elo;
 started=true;status(retry?'Restarting engine…':'Analyzing…');
 let w=null,failed=false;
 function fail(){
  if(failed||generation!==id||results.length||worker&&worker!==w)return;
  failed=true;clearTimeout(deadline);
  if(w){w.onmessage=w.onerror=w.onmessageerror=null;try{w.terminate()}catch{}}
  worker=null;
  if(!current(id)||find()!==board){clear();return}
  if(!retry&&typeof WebAssembly!=='undefined'){
   if(!desktop&&workerURL){URL.revokeObjectURL(workerURL);workerURL=null}
   if(reviewWorker){reviewWorker.terminate();reviewWorker=null}
   status('Retrying engine…');
   deadline=setTimeout(()=>{if(id!==generation)return;if(!current(id)||find()!==board){clear();return}lensRetry(true)},250);
   return
  }
  lensFallback(id)
 }
 try{worker=w=newWorker()}catch{return fail()}
 const send=s=>{if(worker===w)try{w.postMessage(s)}catch{fail()}};
 deadline=setTimeout(fail,retry?20000:12000);w.onerror=w.onmessageerror=fail;
`;
 s=s.slice(0,a)+hint+s.slice(b);
 return s.replace("else if(s==='readyok'){send('position fen '+game.fen());","else if(s==='readyok'){clearTimeout(deadline);deadline=setTimeout(fail,Number(cfg.ms)+6000);send('position fen '+game.fen());")
 .replace('Basic hint · Analysis unavailable. Rescan to retry.','Basic hint · Stockfish did not start. Tap Rescan to retry.')
 .replace("if(!results.length)return stopAuto('No legal line found. Tap Rescan.');","if(!results.length)return fail();")
 .replace('resultShown()&&beginCycle()', "typeof resultShown==='function'&&typeof beginCycle==='function'&&resultShown()&&beginCycle()")
 .replace("frame.onload=()=>frame.contentWindow?.postMessage('engine',new URL(frame.src).origin,[pipe.port2]);","frame.onload=()=>{try{frame.contentWindow.postMessage('engine','chrome-extension://'+chrome.runtime.id,[pipe.port2])}catch{proxy.onerror?.()}};")
 .replace("const proxy={terminate()", "port.onmessageerror=()=>proxy.onerror?.();const proxy={terminate()");
}
function repairWorker(s){
 const a=s.indexOf('.instantiateWasm=function(e,r){var n=s();'),b=s.indexOf('}e()(i).then(d).catch',a);
 if(a<0||b<0)throw Error('Unsupported Stockfish loader');
 return s.slice(0,a)+`.instantiateWasm=function(e,r){
 fetch(new URL('stockfish-19-lite-single.wasm',self.location.href)).then(async response=>{
 if(!response.ok)throw Error('Missing engine file');
 if(typeof WebAssembly.instantiateStreaming==='function'&&response.headers.get('Content-Type')?.split(';')[0]==='application/wasm'){
 try{return await WebAssembly.instantiateStreaming(response.clone(),e)}catch{}
 }
 return WebAssembly.instantiate(await response.arrayBuffer(),e)
 }).then(m=>r(m.instance,m.module)).catch(()=>postMessage('failed'));return {}
 }`+s.slice(b)
}
function repairBridge(s){
 return s.replace("const p=e.ports[0],w=new Worker('stockfish-19-lite-single.js');","const p=e.ports[0];let w;try{w=new Worker('stockfish-19-lite-single.js')}catch{p.postMessage('failed');return}")
 .replace('w.onerror=()=>','w.onmessageerror=w.onerror=()=>')
}

async function fixedArchive(blob,expected,device){
 const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(expected&&hash!==expected)throw Error('Integrity');
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 const end=bytes.length-22,decoder=new TextDecoder(),entries=[];
 if(u32(end)!==0x06054b50)throw Error('ZIP');
 let pos=u32(end+16);
 for(let i=0;i<u16(end+10);i++){
  const local=u32(pos+42),len=u16(pos+28);
  if(u32(pos)!==0x02014b50||u32(local)!==0x04034b50||u16(pos+8)&1)throw Error('ZIP');
  const name=decoder.decode(bytes.subarray(pos+46,pos+46+len));
  const start=local+30+u16(local+26)+u16(local+28);
  if(!name.endsWith('/')){
   if(name.startsWith('/')||name.includes('\\')||name.split('/').includes('..'))throw Error('Path');
   entries.push({name,method:u16(pos+10),crc:u32(pos+16),size:u32(pos+24),data:bytes.subarray(start,start+u32(pos+20))})
  }
  pos+=46+len+u16(pos+30)+u16(pos+32)
 }
 function stored(name,data){
  let crc=-1;
  for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  return {name,data,size:data.length,method:0,crc:~crc}
 }
 async function change(name,fn,binary=false){
  const entry=entries.find(x=>x.name===name);
  if(!entry)throw Error('Missing '+name);
  const bytes=entry.method===0?entry.data:new Uint8Array(await new Response(new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  if(bytes.length!==entry.size)throw Error('Invalid size');
  const data=binary?await fn(bytes):enc.encode(fn(decoder.decode(bytes)));
  Object.assign(entry,stored(name,data))
 }
 if(device==='source'){
  await change('src/core.js',repairLens);
  return archive(entries,'')
 }
 if(device==='ios'){
  await change('ChessLens-Pro.user.js',repairLens);
  await change('Source.zip',async bytes=>new Uint8Array(await (await fixedArchive(new Blob([bytes]),null,'source')).arrayBuffer()),true);
  return archive(entries,'')
 }
 await change('lens.js',repairLens);
 await change('engine.js',repairBridge);
 await change('stockfish-19-lite-single.js',repairWorker);
 await change('manifest.json',s=>{const m=JSON.parse(s);m.version_name=m.version+' · Engine fix 1';return JSON.stringify(m,null,2)});
 for(const name of ['manifest.json','lens.js','rules.js','engine.js','popup.html']){
  if(!entries.some(e=>e.name===name&&e.size>0))throw Error('Missing extension file')
 }
 function archive(files,prefix){
  const blocks=[],directory=[];let offset=0,dirSize=0;
  for(const f of files){
   const path=enc.encode(prefix+f.name),h=new DataView(new ArrayBuffer(30)),d=new DataView(new ArrayBuffer(46));
   h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,2048,true);
   h.setUint16(8,f.method,true);h.setUint16(12,33,true);h.setUint32(14,f.crc,true);
   h.setUint32(18,f.data.length,true);h.setUint32(22,f.size,true);h.setUint16(26,path.length,true);
   d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);
   new Uint8Array(d.buffer,6,26).set(new Uint8Array(h.buffer,4,26));d.setUint32(42,offset,true);
   blocks.push(h,path,f.data);directory.push(d,path);offset+=30+path.length+f.data.length;dirSize+=46+path.length
  }
  const tail=new DataView(new ArrayBuffer(22));tail.setUint32(0,0x06054b50,true);
  tail.setUint16(8,files.length,true);tail.setUint16(10,files.length,true);tail.setUint32(12,dirSize,true);tail.setUint32(16,offset,true);
  return new Blob([...blocks,...directory,tail],{type:'application/zip'})
 }
 const runtime=entries.filter(e=>!e.name.startsWith('source/')),source=entries.filter(e=>e.name.startsWith('source/'));
 if(source.length){
  const data=new Uint8Array(await archive(source,'').arrayBuffer());
  let crc=-1;
  for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  runtime.push({name:'Source.zip',data,method:0,size:data.length,crc:~crc})
 }
 return archive(runtime,'ChessLens Pro - LOAD THIS FOLDER/')
}
async function run(){
 if(go.disabled)return;
 clear();const device=platform.value,value=key.value.trim().toUpperCase();
 if(!/^CLP-[A-F0-9]{40}$/.test(value)){info.textContent='Check your CLP- key and try again.';return}
 go.disabled=key.disabled=platform.disabled=true;key.value='';
 try{
  info.textContent='Checking licence on this device…';
  const [table,files]=await Promise.all([read('unlock.json',true),read('files.json',true)]);
  const secret=await unwrap(value,table);
  if(!secret){info.textContent='This key can’t unlock this release. Check the key or open a support ticket.';return}
  const file=files[device],chunks=[];let done=0;bar.value=0;bar.hidden=false;
  for(let i=0;i<file.parts.length;i++){
   info.textContent='Unlocking '+file.name+' · '+Math.floor(100*done/file.size)+'%';
   const buf=await read(file.parts[i]);
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.subarray(0,12),additionalData:enc.encode(file.name+'/'+i)},secret,buf.subarray(12));
   chunks.push(new Blob([bytes]));done+=bytes.byteLength;bar.value=100*done/file.size
  }
  if(done!==file.size)throw Error('Incomplete file');
  let fileBlob=new Blob(chunks,{type:device==='android'?'application/vnd.android.package-archive':'application/zip'});
  if(device==='pc'||device==='ios'){
   try{fileBlob=await fixedArchive(fileBlob,file.sha,device)}
   catch(error){
    if(error.message==='Integrity'||error.message==='Missing extension file')throw error;
    if(device==='ios'){
     blobURL=URL.createObjectURL(fileBlob);save.href=blobURL;save.download=file.name;
     save.textContent='Download original '+file.name;save.hidden=false;
     info.textContent='Engine fix could not be packaged in this browser. Try a current browser for Fix 1 or save the original version below.';return
    }
    throw error
   }
  }
  blobURL=URL.createObjectURL(fileBlob);save.href=blobURL;save.download=device==='pc'?file.name.replace('.zip','-Folder-Fix1.zip'):device==='ios'?file.name.replace('.zip','-Fix1.zip'):file.name;
  save.textContent='Download '+save.download;save.hidden=false;info.textContent='Ready. Tap the link below to save your file.';
 }catch{info.textContent=device!=='android'&&typeof DecompressionStream==='undefined'?'This browser cannot unpack the update. Try a current Safari or Chrome.':'Couldn’t unlock the complete file. Check your connection and retry in Safari or Chrome.'}
 finally{go.disabled=key.disabled=platform.disabled=false;bar.hidden=true}
}
go.onclick=run;key.onkeydown=e=>{if(e.key==='Enter')run()};window.onpagehide=()=>{key.value='';clear()};
})();

